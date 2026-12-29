import { ItemValue } from "survey-core";
import type { SelectBase } from "./selectBase";
import { IChartAdapter } from "./visualizerBase";
import { DocumentHelper } from "./utils/documentHelper";
import { localization } from "./localizationManager";
import { toPrecision } from "./utils";

import "./heatmap.scss";

const percentageNotes = {
  row: "heatmapRowPercentages",
  column: "heatmapColumnPercentages",
  total: "heatmapTotalPercentages"
};

export interface IHeatmapOptions {
  // "percentage" by default. Pivot summaries other than counts of answers are displayed as they are.
  cellValue?: "percentage" | "count";
  // "row" by default
  percentageBase?: "row" | "column" | "total";
  // One color, or two colors around a midpoint. "sequential" by default
  colorScale?: "sequential" | "diverging";
  // A displayed value, for example, 70 for 70%. Halfway between the lowest and highest cell by default
  colorMidpoint?: number;
}

export interface IHeatmapColumn {
  title: string;
  // Columns of one pivot series have a common percentage base and color range
  group: number;
  isAnswerCount: boolean;
}

export interface IHeatmapData {
  rows: Array<string>;
  columns: Array<IHeatmapColumn>;
  // values[row][column], null if there are no answers
  values: Array<Array<number | null>>;
}

export interface IHeatmapCell {
  value: number | null;
  text: string;
  side: "low" | "high";
  // From 0 to 1
  strength: number;
}

function getSum(values: Array<number | null>): number {
  return values.reduce((sum, value) => sum + (value || 0), 0);
}

// Returns displayed numbers of columns that belong to one group
function getDisplayedValues(values: Array<Array<number | null>>, base: IHeatmapOptions["percentageBase"]): Array<Array<number | null>> {
  const total = getSum(values.map(getSum));
  const columnTotals = values[0].map((_, column) => getSum(values.map(row => row[column])));
  return values.map(row => row.map((value, column) => {
    const divisor = base === "total" ? total : base === "column" ? columnTotals[column] : getSum(row);
    return divisor > 0 ? (value || 0) / divisor * 100 : null;
  }));
}

function getColor(value: number | null, min: number, max: number, midpoint: number | undefined): Pick<IHeatmapCell, "side" | "strength"> {
  if(value === null) return { side: "high", strength: 0 };
  if(midpoint === undefined) {
    return { side: "high", strength: max > min ? (value - min) / (max - min) : max === 0 ? 0 : 0.5 };
  }
  const distance = Math.max(Math.abs(max - midpoint), Math.abs(min - midpoint));
  return { side: value < midpoint ? "low" : "high", strength: distance > 0 ? Math.abs(value - midpoint) / distance : 0 };
}

export function getHeatmapCells(data: IHeatmapData, options: IHeatmapOptions): Array<Array<IHeatmapCell>> {
  const { columns, values } = data;
  const cells: Array<Array<IHeatmapCell>> = values.map(() => []);
  const groups = columns.map(({ group }) => group).filter((group, index, all) => all.indexOf(group) === index);
  groups.forEach(group => {
    const indexes = columns.map((_, index) => index).filter(index => columns[index].group === group);
    const { isAnswerCount } = columns[indexes[0]];
    const isPercentage = isAnswerCount && options.cellValue !== "count";
    const groupValues = values.map(row => indexes.map(index => row[index]));
    const displayedValues = isPercentage && values.length > 0 ? getDisplayedValues(groupValues, options.percentageBase) : groupValues;

    const numbers = [].concat(...displayedValues).filter(value => value !== null);
    const min = Math.min(...numbers);
    const max = Math.max(...numbers);
    const midpoint = options.colorScale === "diverging" ? options.colorMidpoint ?? (min + max) / 2 : undefined;
    displayedValues.forEach((row, rowIndex) => row.forEach((value, i) => {
      cells[rowIndex][indexes[i]] = {
        value,
        text: value === null ? "\u2013" : isPercentage ? Math.round(value) + "%" : String(toPrecision(value)),
        ...getColor(value, isAnswerCount && midpoint === undefined ? 0 : min, max, midpoint)
      };
    }));
  });
  return cells;
}

// Draws an HTML table, so the chart looks the same with all charting engines
export class HeatmapAdapter implements IChartAdapter {
  constructor(private model: SelectBase) {}

  public getChartTypes(): string[] {
    return ["heatmap"];
  }

  public async create(node: HTMLElement): Promise<any> {
    return this.update(node);
  }

  public async update(node: HTMLElement): Promise<any> {
    const data = await this.model.getHeatmapData();
    // Users continue from the same cell and scroll position after they filter data
    const focusedKey = node.contains(document.activeElement) ? document.activeElement.getAttribute("data-key") : null;
    const { scrollLeft = 0, scrollTop = 0 } = node.querySelector(".sa-heatmap__grid") || {};
    node.innerHTML = "";
    const isEmpty = data.values.every(row => row.every((value, column) => value === null || data.columns[column].isAnswerCount && value === 0));
    if(isEmpty) {
      node.appendChild(DocumentHelper.createElement("p", "sa-no-result", { textContent: localization.getString("noResults") }));
      return;
    }
    const grid = this.render(node, data);
    grid.scrollLeft = scrollLeft;
    grid.scrollTop = scrollTop;
    if(focusedKey !== null) {
      node.querySelector<HTMLElement>("[data-key=\"" + focusedKey + "\"]")?.focus();
    }
  }

  public destroy(node: HTMLElement): void {
    if(node) {
      node.innerHTML = "";
    }
  }
  private render(node: HTMLElement, data: IHeatmapData): HTMLElement {
    const options = this.model.heatmapOptions;
    const { rows, columns, values } = data;
    const container = DocumentHelper.createElement("div", "sa-heatmap");
    if(options.cellValue !== "count" && columns.some(({ isAnswerCount }) => isAnswerCount)) {
      const textContent = localization.getString(percentageNotes[options.percentageBase] || percentageNotes.row);
      container.appendChild(DocumentHelper.createElement("div", "sa-heatmap__note", { textContent }));
    }

    const createTitle = (textContent: string, scope: "row" | "col") => {
      const title = DocumentHelper.createElement("th", "sa-heatmap__title sa-heatmap__title--" + scope, { textContent });
      title.setAttribute("scope", scope);
      return title;
    };
    const grid = DocumentHelper.createElement("div", "sa-heatmap__grid");
    const table = DocumentHelper.createElement("table", "sa-heatmap__table");
    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    headRow.appendChild(DocumentHelper.createElement("td", "sa-heatmap__title sa-heatmap__corner"));
    columns.forEach(({ title }) => headRow.appendChild(createTitle(title, "col")));
    head.appendChild(headRow);
    table.appendChild(head);

    const body = document.createElement("tbody");
    getHeatmapCells(data, options).forEach((cells, rowIndex) => {
      const row = document.createElement("tr");
      row.appendChild(createTitle(rows[rowIndex], "row"));
      cells.forEach((cell, columnIndex) => {
        const { isAnswerCount, title } = columns[columnIndex];
        const count = values[rowIndex][columnIndex];
        const color = options.colorScale === "diverging" ? cell.side : "single";
        const element = DocumentHelper.createElement("td", "sa-heatmap__cell sa-heatmap__cell--" + color);
        element.style.setProperty("--sa-heatmap-strength", String(cell.strength));
        const canSelect = this.model.supportSelection && count > 0;
        const value = DocumentHelper.createElement(canSelect ? "button" : "span", "sa-heatmap__value", { textContent: cell.text });
        const showCount = isAnswerCount && options.cellValue !== "count" && cell.value !== null;
        DocumentHelper.setTooltip(value, rows[rowIndex] + ", " + title + ": " + cell.text + (showCount ? " (" + count + ")" : ""));
        if(canSelect) {
          value.setAttribute("type", "button");
          value.setAttribute("data-key", rowIndex + "-" + columnIndex);
          value.onclick = () => this.select(rowIndex, columnIndex, rows[rowIndex] + ": " + title);
        }
        element.appendChild(value);
        row.appendChild(element);
      });
      body.appendChild(row);
    });
    table.appendChild(body);
    grid.appendChild(table);
    container.appendChild(grid);
    node.appendChild(container);
    return grid;
  }

  // Only matrices support selection
  private select(row: number, column: number, text: string): void {
    const answer = this.model.valuesSource()[column].value;
    this.model.setSelection(new ItemValue({ [this.model.getSeriesValues()[row]]: answer }, text));
  }
}
