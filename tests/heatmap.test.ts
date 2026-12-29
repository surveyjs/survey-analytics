import { SurveyModel } from "survey-core";
import { PivotModel } from "../src/pivot";
import { getHeatmapCells, IHeatmapData, IHeatmapOptions } from "../src/heatmap";

function createData(values: Array<Array<number | null>>, groups?: Array<number>, isAnswerCount: Array<boolean> = []): IHeatmapData {
  return {
    rows: values.map((_, index) => "row" + index),
    columns: values[0].map((_, index) => ({ title: "column" + index, group: groups?.[index] ?? 0, isAnswerCount: isAnswerCount[index] ?? true })),
    values
  };
}
const averages = (...values: Array<number | null>) => createData(values.map(value => [value]), [0], [false]);
const getTexts = (data: IHeatmapData, options: IHeatmapOptions = {}) => getHeatmapCells(data, options).map(row => row.map(cell => cell.text));
const getStrengths = (data: IHeatmapData, options: IHeatmapOptions = {}) => getHeatmapCells(data, options).map(row => row.map(cell => cell.strength));

describe("Cells", () => {
  const grid = createData([[10, 30, 60], [0, 0, 0], [50, 50, 0]]);

  test("percentages of a row", () => {
    expect(getTexts(grid)).toStrictEqual([["10%", "30%", "60%"], ["\u2013", "\u2013", "\u2013"], ["50%", "50%", "0%"]]);
  });

  test("percentages of a column and of all answers", () => {
    expect(getTexts(grid, { percentageBase: "column" }).map(row => row[0])).toStrictEqual(["17%", "0%", "83%"]);
    expect(getTexts(grid, { percentageBase: "total" })[0]).toStrictEqual(["5%", "15%", "30%"]);
  });

  test("counts", () => {
    expect(getTexts(grid, { cellValue: "count" })).toStrictEqual([["10", "30", "60"], ["0", "0", "0"], ["50", "50", "0"]]);
  });

  test("each series has its own base", () => {
    expect(getTexts(createData([[1, 3, 2, 2]], [0, 0, 1, 1]))).toStrictEqual([["25%", "75%", "50%", "50%"]]);
  });

  test("other summaries show values", () => {
    (["percentage", "count"] as const).forEach(cellValue => (["row", "column", "total"] as const).forEach(percentageBase => {
      expect(getTexts(averages(4.25, null, 0), { cellValue, percentageBase })).toStrictEqual([["4.25"], ["\u2013"], ["0"]]);
    }));
  });

  test("one color", () => {
    expect(getStrengths(createData([[0], [5], [10]]), { cellValue: "count" })).toStrictEqual([[0], [0.5], [1]]);
    expect(getStrengths(averages(3, 4, 5))).toStrictEqual([[0], [0.5], [1]]);
  });

  test("each series has its own color range", () => {
    const data = createData([[0, 1000], [10, 2000]], [0, 1], [true, false]);
    expect(getStrengths(data, { cellValue: "count" })).toStrictEqual([[0, 0], [1, 1]]);
  });

  test("two colors", () => {
    const cells = getHeatmapCells(averages(0, 50, 100), { colorScale: "diverging", colorMidpoint: 70 });
    expect(cells.map(([{ side }]) => side)).toStrictEqual(["low", "low", "high"]);
    [1, 2 / 7, 3 / 7].forEach((strength, index) => expect(cells[index][0].strength).toBeCloseTo(strength, 10));
    expect(getStrengths(averages(0, 50, 100), { colorScale: "diverging" })).toStrictEqual([[1], [0], [1]]);
    expect(getStrengths(createData([[40, 60]]), { colorScale: "diverging" })).toStrictEqual([[1, 1]]);
  });

  test("equal values", () => {
    expect(getStrengths(averages(3, 3))).toStrictEqual([[0.5], [0.5]]);
    expect(getStrengths(averages(3, 3), { colorScale: "diverging" })).toStrictEqual([[0], [0]]);
    expect(getStrengths(createData([[0, 0]]), { cellValue: "count" })).toStrictEqual([[0, 0]]);
  });

  test("no answers have no color", () => {
    (["sequential", "diverging"] as const).forEach(colorScale => {
      expect(getStrengths(averages(3, null, 5), { colorScale })[1]).toStrictEqual([0]);
    });
  });
});

describe("Pivot summaries without values", () => {
  const questions = new SurveyModel({
    elements: [
      { type: "dropdown", name: "category", choices: ["a", "b", "c"] },
      { type: "text", inputType: "number", name: "amount" },
      { type: "dropdown", name: "plan", choices: ["Free", "Pro"] }
    ]
  }).getAllQuestions();
  const data = [{ category: "a", amount: 0, plan: "Pro" }, { category: "b", amount: "text" }];
  const getResult = (series: Array<any>, source: any = data) => new PivotModel(questions, source, { categoryField: "category", series }).getCalculatedValues();

  test("a real 0 differs from a missing average", async () => {
    const result = await getResult([{ seriesField: "amount", aggregation: "avg" }]);
    expect(result.data).toStrictEqual([[0, 0, 0]]);
    expect(result.hasValues).toStrictEqual([[1, 0, 0]]);
  });

  test("counts always have values", async () => {
    const result = await getResult([{ seriesField: "plan" }, { seriesField: "amount", aggregation: "median" }]);
    expect(result.hasValues).toStrictEqual([[1, 1, 1], [1, 1, 1], [1, 0, 0]]);
  });

  test("results with only counts and sums don't change", async () => {
    const result = await getResult([{ seriesField: "plan" }, { seriesField: "amount", aggregation: "sum" }]);
    expect(Object.keys(result)).not.toContain("hasValues");
  });

  test("a server that doesn't return this information", async () => {
    const response = { data: [[4]], values: ["b"], series: ["amount"], seriesIndexes: [0], aggregations: ["avg"] };
    const result = await getResult([{ seriesField: "amount", aggregation: "avg" }], () => Promise.resolve(response));
    expect(result.data).toStrictEqual([[0, 4, 0]]);
    expect(Object.keys(result)).not.toContain("hasValues");
  });
});
