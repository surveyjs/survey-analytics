import { SurveyModel } from "survey-core";
import { IDataQueryResult, IQueryMeasure, runQuery } from "../src/query/query";
import { DataProvider } from "../src/dataProvider";
import { BooleanModel } from "../src/boolean";
import { HistogramModel } from "../src/histogram";
import { Matrix } from "../src/matrix";
import { NumberModel } from "../src/number";
import { PivotModel } from "../src/pivot";
import { SelectBase } from "../src/selectBase";
import { VisualizationMatrixDropdown } from "../src/visualizationMatrixDropdown";
import { VisualizationPanelDynamic } from "../src/visualizationPanelDynamic";

const count: IQueryMeasure = { name: "count", type: "count" };

// Arranges a result as a chart does: one array per series, zeros for missing groups
function toChartData(result: IDataQueryResult, measure: string, field: string, values: Array<any>, seriesField?: string, series: Array<any> = [undefined]) {
  const isSame = (actual: any, expected: any) => String(actual) === String(expected ?? null);
  return series.map(seriesValue => values.map(value => {
    const row = result.rows.find(row => isSame(row[field], value) && (!seriesField || isSame(row[seriesField], seriesValue)));
    return row ? row[measure] : 0;
  }));
}

const survey = new SurveyModel({
  elements: [
    { type: "dropdown", name: "region", choices: ["Africa", "Asia", "Europe"] },
    { type: "checkbox", name: "features", choices: ["Charts", "Tables", "Export"] },
    { type: "boolean", name: "recommend" },
    { type: "dropdown", name: "plan", choices: ["Free", "Pro"] },
    { type: "text", inputType: "number", name: "amount" },
    { type: "text", inputType: "date", name: "day" },
    { type: "matrix", name: "quality", columns: ["Good", "Bad"], rows: ["Speed", "Price"] },
    {
      type: "matrixdropdown", name: "brands", rows: ["Lizol", "Harpic"],
      columns: [{ name: "opinion", cellType: "dropdown", choices: ["Natural", "Strong"] }, { name: "mark", cellType: "dropdown", choices: [1, 2, 3] }]
    },
    { type: "paneldynamic", name: "children", templateElements: [{ type: "dropdown", name: "school", choices: ["Primary", "High"] }] }
  ]
});
const createData = (): Array<any> => [
  {
    region: "Asia", features: ["Charts", "Tables"], recommend: true, plan: "Pro", amount: 10, day: "2026-01-15", quality: { Speed: "Good", Price: "Bad" },
    brands: { Lizol: { opinion: "Natural", mark: 3 }, Harpic: { opinion: "Strong", mark: 1 } }, children: [{ school: "Primary" }, { school: "Primary" }]
  },
  {
    region: "Asia", features: ["Charts"], recommend: false, plan: "Free", amount: 25.5, day: "2026-02-01", quality: { Speed: "Good" },
    brands: { Lizol: { opinion: "Natural", mark: 2 } }, children: [{ school: "High" }]
  },
  { region: "Europe", features: [], recommend: true, plan: "Pro", amount: 40, day: "2026-02-20", quality: { Speed: "Bad", Price: "Bad" }, children: [] },
  { region: "Europe", amount: 12.25, day: "2026-04-30" },
  {}
];
const data = createData();
const question = (name: string): any => survey.getQuestionByName(name);

describe("runQuery gives the same numbers as charts", () => {
  test.each<[string, any]>([["region", SelectBase], ["features", SelectBase], ["recommend", BooleanModel]])("choices: %s", async (name, Visualizer) => {
    for(const includeMissing of [false, true]) {
      const chart = new Visualizer(question(name), data, { showMissingAnswers: includeMissing });
      const result = runQuery(data, { dimensions: [{ field: name, includeMissing }], measures: [count] });
      expect(toChartData(result, "count", name, chart.getValues())).toStrictEqual((await chart.getCalculatedValues()).data);
    }
  });

  test("average, minimum and maximum", async () => {
    const [average, min, max] = (await new NumberModel(question("amount"), data).getCalculatedValues()).data[0] as any;
    const { rows } = runQuery(data, {
      dimensions: [],
      measures: [{ name: "average", type: "average", field: "amount" }, { name: "min", type: "min", field: "amount" }, { name: "max", type: "max", field: "amount" }]
    });
    expect(rows).toStrictEqual([{ average: 21.9375, min, max }]);
    expect(average).toBe(21.94);
  });

  test.each(["amount", "day"])("histogram: %s", async name => {
    const chart = new HistogramModel(question(name), data);
    const expected = (await chart.getCalculatedValues()).data;
    const intervals = chart.intervals;
    // The last interval of a chart has no upper limit
    const ranges = intervals.map(({ start, end }, i) => i < intervals.length - 1 ? { start, end } : { start });
    const result = runQuery(data, { dimensions: [{ field: name, ranges }], measures: [count] });
    expect(toChartData(result, "count", name, ranges.map((_, i) => i))).toStrictEqual(expected);
  });

  test("pivot: counts by two questions", async () => {
    const chart = new PivotModel([question("region"), question("plan")], data);
    chart.setAxisQuestions("region", "plan");
    const { data: expected, values, series } = await chart.getCalculatedValues();
    const result = runQuery(data, { dimensions: [{ field: "region" }, { field: "plan" }], measures: [count] });
    expect(toChartData(result, "count", "region", values, "plan", series)).toStrictEqual(expected);
  });

  test("pivot: a sum by a question", async () => {
    const chart = new PivotModel([question("region"), question("amount")], data);
    chart.setAxisQuestions("region", "amount");
    const { data: expected, values } = await chart.getCalculatedValues();
    const result = runQuery(data, { dimensions: [{ field: "region" }], measures: [{ name: "sum", type: "sum", field: "amount" }] });
    expect(toChartData(result, "sum", "region", values)).toStrictEqual(expected);
  });

  test("single-choice matrix", async () => {
    const { data: expected, values, series } = await new Matrix(question("quality"), data).getCalculatedValues();
    const result = runQuery(data, { path: "quality", dimensions: [{ field: "$key" }, { field: "$value" }], measures: [count] });
    expect(toChartData(result, "count", "$value", values, "$key", series)).toStrictEqual(expected);
  });

  test("matrix with dropdowns, before and after the dashboard prepares its data", async () => {
    const preparedData = createData();
    const charts = new VisualizationMatrixDropdown(question("brands"), preparedData).contentVisualizer["visualizers"];
    expect(Array.isArray(preparedData[0].brands)).toBe(true);
    for(const chart of charts) {
      const { data: expected, values, series } = await chart.getCalculatedValues();
      for(const source of [createData(), preparedData]) {
        const result = runQuery(source, { path: "brands", dimensions: [{ field: "$key" }, { field: chart.name }], measures: [count] });
        expect(toChartData(result, "count", chart.name, values, "$key", series)).toStrictEqual(expected);
      }
    }
    expect(charts.length).toBe(2);
  });

  test("dynamic panel", async () => {
    const chart = new VisualizationPanelDynamic(question("children"), data).contentVisualizer.visualizers[0];
    const { data: expected, values } = await chart.getCalculatedValues();
    const result = runQuery(data, { path: "children", dimensions: [{ field: "school" }], measures: [count] });
    expect(toChartData(result, "count", "school", values)).toStrictEqual(expected);
  });

  test("filters", () => {
    const provider = new DataProvider(data);
    provider.setFilter("region", "Asia");
    provider.setFilter("amount", { start: 0, end: 20 });
    const { rows } = runQuery(data, { dimensions: [], measures: [count], filter: provider.getAllFilters() });
    expect(rows).toStrictEqual([{ count: provider.filteredData.length }]);
    expect(rows).toStrictEqual([{ count: 1 }]);
  });
});

describe("runQuery rules", () => {
  const measures: Array<IQueryMeasure> = [
    { name: "answers", type: "count", field: "n" },
    { name: "sum", type: "sum", field: "n" },
    { name: "average", type: "average", field: "n" },
    { name: "min", type: "min", field: "n" },
    { name: "max", type: "max", field: "n" }
  ];

  test("a person with several answers or panels is one respondent", () => {
    expect(runQuery(data, { dimensions: [{ field: "features" }], measures: [count] }).respondents).toBe(2);
    expect(runQuery(data, { path: "children", dimensions: [], measures: [count] })).toStrictEqual({ rows: [{ count: 3 }], respondents: 2 });
  });

  test("a filter applies to whole responses", () => {
    const query = { path: "children", dimensions: [{ field: "school" }], measures: [count], filter: [{ field: "region", type: "=", value: "Asia" }, { field: "recommend", type: "=", value: false }] };
    expect(runQuery(data, query)).toStrictEqual({ rows: [{ school: "High", count: 1 }], respondents: 1 });
  });

  test("numbers stored as text are used, and other values are skipped", () => {
    const values = [2, "4", 0, null, undefined, "", " ", "text", NaN, [7], true];
    expect(runQuery(values.map(n => ({ n })), { dimensions: [], measures: measures.slice(1) }).rows).toStrictEqual([{ sum: 6, average: 2, min: 0, max: 4 }]);
  });

  test("a count of a field ignores missing answers", () => {
    expect(runQuery([{ n: 0 }, { n: "a" }, { n: null }, {}, { n: [] }], { dimensions: [], measures: [count, measures[0]] }).rows).toStrictEqual([{ count: 5, answers: 2 }]);
  });

  test("no data gives one row without dimensions, and no rows with them", () => {
    expect(runQuery([], { dimensions: [], measures })).toStrictEqual({ rows: [{ answers: 0, sum: null, average: null, min: null, max: null }], respondents: 0 });
    expect(runQuery([], { dimensions: [{ field: "n" }], measures })).toStrictEqual({ rows: [], respondents: 0 });
  });

  test("the same answer stored as a number and as text is one group", () => {
    expect(runQuery([{ n: 1 }, { n: "1" }], { dimensions: [{ field: "n" }], measures: [count] }).rows).toStrictEqual([{ n: 1, count: 2 }]);
  });

  test("a missing answer isn't mixed with the text \"null\"", () => {
    const query = { dimensions: [{ field: "n", includeMissing: true }], measures: [count] };
    expect(runQuery([{ n: "null" }, { n: null }, {}], query).rows).toStrictEqual([{ n: "null", count: 1 }, { n: null, count: 2 }]);
  });

  test("a range includes its start but not its end", () => {
    const ranges = [{ end: 10 }, { start: 10, end: 20 }, { start: 20 }];
    const answers = [9, 10, "19.5", 20, "text", undefined].map(n => ({ n }));
    expect(runQuery(answers, { dimensions: [{ field: "n", ranges }], measures: [count] }))
      .toStrictEqual({ rows: [{ n: 0, count: 1 }, { n: 1, count: 2 }, { n: 2, count: 1 }], respondents: 4 });
  });

  test("ranges accept dates as text and as Date objects", () => {
    const start = Date.UTC(2026, 0, 1);
    const answers = [{ d: "2026-01-02" }, { d: new Date(start) }, { d: "2025-12-31T23:59:59Z" }, { d: "May 5" }];
    expect(runQuery(answers, { dimensions: [{ field: "d", ranges: [{ start }] }], measures: [count] }).rows).toStrictEqual([{ d: 0, count: 2 }]);
  });
});

describe("runQuery summaries", () => {
  const calculate = (values: Array<any>, type: any, percentile?: number) =>
    runQuery(values.map(n => ({ n })), { dimensions: [], measures: [{ name: "result", type, field: "n", percentile }] }).rows[0].result;

  // Reference values: MEDIAN, PERCENTILE.INC and STDEV.S in spreadsheets
  test("median", () => {
    expect(calculate([10, 9, 1], "median")).toBe(9);
    expect(calculate([10, 1, 4, 3], "median")).toBe(3.5);
    expect(calculate([5], "median")).toBe(5);
    expect(calculate([], "median")).toBeNull();
  });

  test("percentile", () => {
    const values = [15, 20, 35, 40, 50];
    expect(calculate(values, "percentile", 40)).toBeCloseTo(29, 10);
    expect(calculate(values, "percentile")).toBeCloseTo(46, 10); // 90 by default
    expect(calculate(values, "percentile", 0)).toBe(15);
    expect(calculate(values, "percentile", 100)).toBe(50);
  });

  test("standard deviation", () => {
    expect(calculate([2, 4, 4, 4, 5, 5, 7, 9], "stdDev")).toBeCloseTo(2.13809, 5);
    expect(calculate([5, 5], "stdDev")).toBe(0);
    expect(calculate([5], "stdDev")).toBeNull();
  });

  test("distinct count", () => {
    expect(calculate(["Rome", "Oslo", "Rome", null, undefined, ["Oslo", "Bern"]], "distinctCount")).toBe(3);
    expect(calculate([], "distinctCount")).toBe(0);
  });
});
