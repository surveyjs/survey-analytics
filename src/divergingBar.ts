import { ItemValue } from "survey-core";
import type { SelectBase } from "./selectBase";
import { IChartAdapter } from "./visualizerBase";
import { DocumentHelper } from "./utils/documentHelper";
import { localization } from "./localizationManager";

import "./divergingBar.scss";

export interface IDivergingBarOptions {
  // The second half of the scale by default
  positiveValues?: Array<any>;
  // The first half of the scale by default
  negativeValues?: Array<any>;
  // Answers to keep out of bars and percentages
  notApplicableValues?: Array<any>;
  showNetScore?: boolean;
  sortStatements?: "default" | "bestFirst" | "worstFirst";
}

export interface IScaleAnswer {
  // The position in the survey
  index: number;
  group: "negative" | "neutral" | "positive";
  // From 0 to 1. Outer answers are the strongest
  strength: number;
}

export interface IDivergingRow {
  // The position of the statement in the survey
  index: number;
  // Follow the order of the scale
  counts: Array<number>;
  percents: Array<number>;
  // Without "Not applicable" answers
  total: number;
  notApplicable: number;
  positive: number;
  net: number;
}

function includesValue(values: Array<any> | undefined, value: any): boolean {
  return (values || []).some(item => String(item) === String(value));
}

// Returns answers from the most negative to the most positive one
export function getScale(values: Array<any>, options: IDivergingBarOptions): Array<IScaleAnswer> {
  const { positiveValues, negativeValues, notApplicableValues } = options;
  const indexes = values.map((_, index) => index).filter(index => !includesValue(notApplicableValues, values[index]));
  const last = indexes.length - 1;
  // If only one group is specified, the other one is at the opposite end of the scale
  const isInGroup = (position: number, group: Array<any>, oppositeGroup: Array<any>, isInDefaultHalf: boolean) => {
    if(group) return includesValue(group, values[indexes[position]]);
    return oppositeGroup ? includesValue(oppositeGroup, values[indexes[last - position]]) : isInDefaultHalf;
  };
  const positive: Array<number> = [];
  const negative: Array<number> = [];
  const neutral: Array<number> = [];
  indexes.forEach((index, position) => {
    if(isInGroup(position, positiveValues, negativeValues, position > last / 2)) {
      positive.push(index);
    } else if(isInGroup(position, negativeValues, positiveValues, position < last / 2)) {
      negative.push(index);
    } else {
      neutral.push(index);
    }
  });

  const getAverage = (group: Array<number>) => group.reduce((sum, index) => sum + index, 0) / group.length;
  if(getAverage(positive) < getAverage(negative)) {
    [positive, negative, neutral].forEach(group => group.reverse());
  }
  return [
    ...negative.map((index, i): IScaleAnswer => ({ index, group: "negative", strength: (negative.length - i) / negative.length })),
    ...neutral.map((index): IScaleAnswer => ({ index, group: "neutral", strength: 1 })),
    ...positive.map((index, i): IScaleAnswer => ({ index, group: "positive", strength: (i + 1) / positive.length }))
  ];
}

// counts[statement][answer] follow the survey order, like values
export function getDivergingRows(counts: Array<Array<number>>, values: Array<any>, options: IDivergingBarOptions): Array<IDivergingRow> {
  const scale = getScale(values, options);
  const rows = counts.map((statementCounts, index): IDivergingRow => {
    const scaleCounts = scale.map(answer => statementCounts[answer.index] || 0);
    const total = scaleCounts.reduce((sum, count) => sum + count, 0);
    const getShare = (group: string) => {
      const count = scaleCounts.reduce((sum, value, i) => scale[i].group === group ? sum + value : sum, 0);
      return total > 0 ? Math.round(count / total * 100) : 0;
    };
    const positive = getShare("positive");
    return {
      index,
      counts: scaleCounts,
      percents: scaleCounts.map(count => total > 0 ? count / total * 100 : 0),
      total,
      notApplicable: statementCounts.reduce((sum, count, i) => includesValue(options.notApplicableValues, values[i]) ? sum + (count || 0) : sum, 0),
      positive,
      net: positive - getShare("negative")
    };
  });
  const { sortStatements } = options;
  if(sortStatements !== "bestFirst" && sortStatements !== "worstFirst") return rows;
  const direction = sortStatements === "bestFirst" ? -1 : 1;
  // Statements without answers are the last ones
  return rows.sort((a, b) => Number(a.total === 0) - Number(b.total === 0) || direction * (a.net - b.net) || a.index - b.index);
}

// Draws an HTML table, so the chart looks the same with all charting engines
export class DivergingBarAdapter implements IChartAdapter {
  constructor(private model: SelectBase) {}

  public getChartTypes(): string[] {
    return ["divergingbar"];
  }

  public async create(node: HTMLElement): Promise<any> {
    return this.update(node);
  }

  public async update(node: HTMLElement): Promise<any> {
    const { data } = await this.model.getCalculatedValues();
    // Keyboard users continue from the same part after they filter data
    const focusedKey = node.contains(document.activeElement) ? document.activeElement.getAttribute("data-key") : null;
    node.innerHTML = "";
    this.render(node, data);
    if(focusedKey !== null) {
      node.querySelector<HTMLElement>("[data-key=\"" + focusedKey + "\"]")?.focus();
    }
  }

  public destroy(node: HTMLElement): void {
    if(node) {
      node.innerHTML = "";
    }
  }

  private render(node: HTMLElement, data: Array<Array<number>>): void {
    const options: IDivergingBarOptions = this.model.divergingBarOptions;
    const { hasNone, noneItem } = this.model.question as any;
    // In the survey order, unlike getValues(). The None choice isn't a part of a scale.
    const choices = this.model.valuesSource().concat(hasNone && includesValue(options.notApplicableValues, noneItem.value) ? noneItem : []);
    const values = this.model.getValues();
    const positions = choices.map(({ value }) => values.indexOf(value));
    const choiceValues = choices.map(({ value }) => value);
    const texts = choiceValues.map(value => ItemValue.getTextOrHtmlByValue(choices, value));
    const statements = this.model.getSeriesLabels();
    const hasStatements = statements.length > 0;
    const counts = data.map(statementCounts => positions.map(position => statementCounts[position] || 0));
    const scale = getScale(choiceValues, options);
    const rows = getDivergingRows(counts, choiceValues, options);
    if(rows.every(({ total, notApplicable }) => total + notApplicable === 0)) {
      node.appendChild(DocumentHelper.createElement("p", "sa-no-result", { textContent: localization.getString("noResults") }));
      return;
    }

    // All bars have the same scale. Half of neutral answers are on each side of the center line.
    const getLeftSide = ({ percents }: IDivergingRow) => percents.reduce((sum, percent, i) =>
      scale[i].group === "negative" ? sum + percent : scale[i].group === "neutral" ? sum + percent / 2 : sum, 0);
    const maxLeft = Math.max(...rows.map(getLeftSide));
    const maxRight = Math.max(...rows.map(row => row.total > 0 ? 100 - getLeftSide(row) : 0));
    const getWidth = (percent: number) => percent / ((maxLeft + maxRight) || 1) * 100 + "%";

    const container = DocumentHelper.createElement("div", "sa-diverging-bar");
    container.style.setProperty("--sa-diverging-bar-center", getWidth(maxLeft));
    const legend = DocumentHelper.createElement("ul", "sa-diverging-bar__legend");
    scale.forEach(answer => {
      const item = DocumentHelper.createElement("li", "sa-diverging-bar__legend-item");
      item.appendChild(this.createColoredElement("span", "sa-diverging-bar__legend-marker", answer));
      item.append(texts[answer.index]);
      legend.appendChild(item);
    });
    container.appendChild(legend);

    const showNetScore = options.showNetScore !== false;
    const showNotApplicable = options.notApplicableValues?.length > 0;
    const table = DocumentHelper.createElement("table", "sa-diverging-bar__table");
    const appendRow = (section: string, cells: Array<HTMLElement>) => {
      const row = DocumentHelper.createElement("tr", "sa-diverging-bar__row");
      cells.forEach(cell => row.appendChild(cell));
      const parent = table.querySelector(section) || table.appendChild(document.createElement(section));
      parent.appendChild(row);
    };
    const createCell = (tagName: string, className: string, textContent = "") => DocumentHelper.createElement(tagName, className, { textContent });
    const createHeader = (name: string, className: string) => {
      const header = createCell("th", className, name && localization.getString(name));
      header.setAttribute("scope", "col");
      return header;
    };
    const numberClass = "sa-diverging-bar__number";

    appendRow("thead", [
      hasStatements && createHeader("statement", "sa-diverging-bar__statement"),
      createHeader("", "sa-diverging-bar__chart"),
      createHeader("positiveShare", numberClass),
      showNetScore && createHeader("netScore", numberClass),
      showNotApplicable && createHeader("notApplicable", numberClass)
    ].filter(cell => !!cell));

    rows.forEach(row => {
      const bar = DocumentHelper.createElement("div", "sa-diverging-bar__bar");
      const space = DocumentHelper.createElement("span", "sa-diverging-bar__space");
      space.style.width = getWidth(maxLeft - getLeftSide(row));
      bar.appendChild(space);
      scale.forEach((answer, i) => {
        if(row.counts[i] > 0) {
          bar.appendChild(this.createPart(row, i, answer, choices[answer.index], texts[answer.index], getWidth(row.percents[i])));
        }
      });
      const chartCell = createCell("td", "sa-diverging-bar__chart");
      chartCell.appendChild(bar);
      const statementCell = createCell("th", "sa-diverging-bar__statement", statements[row.index]);
      statementCell.setAttribute("scope", "row");
      appendRow("tbody", [
        hasStatements && statementCell,
        chartCell,
        createCell("td", numberClass, row.total > 0 ? row.positive + "%" : "\u2013"),
        showNetScore && createCell("td", numberClass, row.total > 0 ? (row.net > 0 ? "+" : "") + row.net : "\u2013"),
        showNotApplicable && createCell("td", numberClass, String(row.notApplicable))
      ].filter(cell => !!cell));
    });
    container.appendChild(table);
    node.appendChild(container);
  }

  private createColoredElement(tagName: string, className: string, { group, strength }: IScaleAnswer): HTMLElement {
    const element = DocumentHelper.createElement(tagName, className + " sa-diverging-bar__" + group);
    if(strength === 1) {
      element.classList.add("sa-diverging-bar__strongest");
    }
    element.style.setProperty("--sa-diverging-bar-strength", String(0.3 + 0.7 * strength));
    return element;
  }

  private createPart(row: IDivergingRow, position: number, answer: IScaleAnswer, choice: ItemValue, text: string, width: string): HTMLElement {
    const canSelect = this.model.supportSelection;
    const statement = this.model.getSeriesLabels()[row.index];
    const percent = Math.round(row.percents[position]) + "%";
    const part = this.createColoredElement(canSelect ? "button" : "span", "sa-diverging-bar__part", answer);
    part.style.width = width;
    part.appendChild(DocumentHelper.createElement("span", "sa-diverging-bar__part-text", { textContent: percent }));
    DocumentHelper.setTooltip(part, (statement === undefined ? "" : statement + ", ") + text + ": " + percent + " (" + row.counts[position] + ")");
    if(canSelect) {
      part.setAttribute("type", "button");
      part.setAttribute("data-key", row.index + "-" + answer.index);
      part.onclick = () => {
        const item = statement === undefined ? choice :
          new ItemValue({ [this.model.getSeriesValues()[row.index]]: choice.value }, statement + ": " + text);
        this.model.setSelection(item);
      };
    }
    return part;
  }
}
