import type { SelectBase } from "./selectBase";
import { IChartAdapter } from "./visualizerBase";
import { DocumentHelper } from "./utils/documentHelper";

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
        text: value === null ? "\u2013" : isPercentage ? Math.round(value) + "%" : String(value),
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
    node.innerHTML = "";
    const container = DocumentHelper.createElement("div", "sa-heatmap");
    const table = DocumentHelper.createElement("table", "sa-heatmap__table");
    getHeatmapCells(data, this.model.heatmapOptions).forEach(cells => {
      const row = DocumentHelper.createElement("tr", "sa-heatmap__row");
      cells.forEach(({ text }) => row.appendChild(DocumentHelper.createElement("td", "sa-heatmap__cell", { textContent: text })));
      table.appendChild(row);
    });
    container.appendChild(table);
    node.appendChild(container);
  }

  public destroy(node: HTMLElement): void {
    if(node) {
      node.innerHTML = "";
    }
  }
}
