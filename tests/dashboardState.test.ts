import { SurveyModel } from "survey-core";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";
import { Dashboard } from "../src/dashboard";
import { PivotModel } from "../src/pivot";
import { VisualizerBase } from "../src/visualizerBase";
export * from "../src/boolean";
export * from "../src/card";
export * from "../src/histogram";
export * from "../src/matrix";
export * from "../src/number";
export * from "../src/selectBase";

const elements = [
  { type: "dropdown", name: "region", choices: ["a", "b"] },
  { type: "text", inputType: "number", name: "amount" },
  { type: "text", inputType: "date", name: "day" },
  { type: "rating", name: "score" },
  { type: "boolean", name: "again" },
  { type: "checkbox", name: "tags", choices: ["x", "y"] },
  { type: "matrix", name: "m", columns: [{ value: 1, text: "No" }, { value: 2, text: "Yes" }], rows: [{ value: "pay", text: "Pay" }, "office"] }
];
const data = [
  { region: "a", amount: 1, score: 4, again: true, tags: ["x"], m: { pay: 1, office: 2 } },
  { region: "b", amount: 5, score: 2, again: false, tags: ["x", "y"], m: { pay: 2, office: 2 } },
  { region: "b", amount: 6, score: 4, again: true, tags: ["y"], m: { pay: 2 } }
];
const pivot = { name: "by-region", type: "pivot", title: "By region", visualizer: { categoryField: "region", series: [{ seriesField: "again" }] } };
const card = { name: "total", type: "card", dataField: "amount" };

describe("Dashboard state", () => {
  const adapterType = VisualizerBase.chartAdapterType;
  beforeEach(() => { VisualizerBase.chartAdapterType = ChartJsAdapter; });
  afterEach(() => { VisualizerBase.chartAdapterType = adapterType; });

  const create = (items: Array<any>) => new Dashboard({ questions: new SurveyModel({ elements }).getAllQuestions(), data, items });
  const getNames = (dashboard: Dashboard) => dashboard.items.map(({ name }) => name);
  const save = (dashboard: Dashboard) => JSON.parse(JSON.stringify(dashboard.state));

  test("keeps items that aren't named after a question", () => {
    const source = create([pivot, "region", card]);
    (source.items[0].visualizer as PivotModel).chartType = "line";
    source.items[2].visible = false;
    const restored = create([pivot, "region", card]);
    restored.state = save(source);
    expect(getNames(restored)).toStrictEqual(["by-region", "region", "total"]);
    expect((restored.items[0].visualizer as PivotModel).chartType).toBe("line");
    expect(restored.items[0].title).toBe("By region");
    expect(restored.items[2].visible).toBe(false);
    expect(save(restored)).toStrictEqual(save(source));
  });

  test("restores the order, and removed items stay removed", () => {
    const state = save(create([pivot, "region", card]));
    state.elements = [state.elements[1], state.elements[0]];
    const restored = create([pivot, "region", card]);
    restored.state = state;
    expect(getNames(restored)).toStrictEqual(["region", "by-region"]);
  });

  test("ignores unknown items", () => {
    const dashboard = create([pivot, "region"]);
    dashboard.state = { elements: [...save(dashboard).elements, { name: "removed", type: "pivot" }] };
    expect(getNames(dashboard)).toStrictEqual(["by-region", "region"]);
  });

  test.each<[string, any]>([
    ["region", "b"], ["again", true], ["tags", "y"], ["score", 4], ["m", { pay: 2 }], ["m", { office: 2 }]
  ])("restores a filter by %s: %j", (name, value) => {
    const source = create([name]);
    const visualizer: any = source.items[0].visualizer;
    const item = visualizer.getSelectedItemByValue(value);
    visualizer.setSelection(item);
    const getFilters = (dashboard: any) => dashboard.dataProvider.getFilters();
    const expected = [{ field: name, type: "=", value }];
    expect(getFilters(source)).toStrictEqual(expected);
    const restored = create([name]);
    restored.state = save(source);
    expect(getFilters(restored)).toStrictEqual(expected);
    expect((restored.items[0].visualizer as any).selection.text).toBe(item.text);
    restored.resetFilter();
    expect(getFilters(restored)).toStrictEqual([]);
  });

  test("the text of a matrix filter is the same as after a click", () => {
    const visualizer: any = create(["m"]).items[0].visualizer;
    expect(visualizer.getSelectedItemByValue({ pay: 2 }).text).toBe("Pay: Yes");
    [undefined, {}, { pay: 5 }, { other: 1 }, "pay"].forEach(value => expect(visualizer.getSelectedItemByValue(value)).toBeUndefined());
  });
});

describe("Pivot charts with dates or numbers as categories and server data", () => {
  const questions = new SurveyModel({ elements }).getAllQuestions();
  const rows = [
    { day: "2024-01-05", amount: 1, region: "a" }, { day: "2024-01-20", amount: 2, region: "b" }, { day: "2024-01-20", amount: 4, region: "b" },
    { day: "2024-03-02", amount: 10, region: "a" }, { day: "2024-06-30", amount: 30, region: "b" }
  ];
  const getResult = async (source: any, options: any) => {
    const pivot = new PivotModel(questions, source, options);
    const { data, values } = await pivot.getCalculatedValues();
    return { data, values: values.length, labels: pivot.getLabels(), answers: (await pivot.getAnswersData()).labels };
  };
  // Servers return a number for each date, not in order
  const days = ["2024-06-30", "2024-01-20", "2024-03-02", "2024-01-05"];
  const amounts = ["30", "4", "10", "1", "2"];

  test("counts of answers", async () => {
    const options = { categoryField: "day", series: [{ seriesField: "region" }] };
    const response = { data: [[1, 2, 0, 0], [0, 0, 1, 1]], values: days, series: ["b", "a"] };
    expect(await getResult(() => Promise.resolve(response), options)).toStrictEqual(await getResult(rows, options));
  });

  test("sums", async () => {
    const options = { categoryField: "day", series: [{ seriesField: "amount", aggregation: "sum" }] };
    const response = { data: [[30, 6, 10, 1]], values: days, series: ["amount"] };
    expect(await getResult(() => Promise.resolve(response), options)).toStrictEqual(await getResult(rows, options));
  });

  test.each([["min", [30, 2, 10, 1]], ["max", [30, 4, 10, 1]]])("%s", async (aggregation, numbers) => {
    const options: any = { categoryField: "day", series: [{ seriesField: "amount", aggregation }] };
    const response = { data: [numbers], values: days, series: ["amount"], seriesIndexes: [0], aggregations: [aggregation] };
    expect(await getResult(() => Promise.resolve(response), options)).toStrictEqual(await getResult(rows, options));
  });

  test.each(["min", "max", "avg"])("dates without answers don't affect %s", async (aggregation) => {
    const options: any = { categoryField: "day", series: [{ seriesField: "region", valueField: "amount", aggregation }] };
    const answers = [{ day: "2024-01-05", amount: -5, region: "a" }, { day: "2024-01-06", amount: 7, region: "b" }, { day: "2024-06-30", amount: 9, region: "a" }];
    const response = {
      data: [[-5, 0, 9], [0, 7, 0]], hasValues: [[1, 0, 1], [0, 1, 0]], values: answers.map(({ day }) => day),
      series: ["a", "b"], seriesIndexes: [0, 0], aggregations: [aggregation]
    };
    expect(await getResult(() => Promise.resolve(response), options)).toStrictEqual(await getResult(answers, options));
  });

  test("averages of separate dates can't be combined", async () => {
    const options: any = { categoryField: "day", series: [{ seriesField: "amount", aggregation: "avg" }] };
    const response = { data: [[30, 3, 10, 1]], values: days, series: ["amount"], seriesIndexes: [0], aggregations: ["avg"] };
    await expect(getResult(() => Promise.resolve(response), options)).rejects.toThrow("can't combine \"avg\" values");
  });

  test("a number category", async () => {
    const options = { categoryField: "amount", series: [{ seriesField: "region" }] };
    const response = { data: [[1, 1, 0, 0, 1], [0, 0, 1, 1, 0]], values: amounts, series: ["b", "a"] };
    expect(await getResult(() => Promise.resolve(response), options)).toStrictEqual(await getResult(rows, options));
  });

  test("no series", async () => {
    const options = { categoryField: "day" };
    const response = { data: [[1, 2, 1, 1]], values: days };
    expect(await getResult(() => Promise.resolve(response), options)).toStrictEqual(await getResult(rows, options));
  });

  test("no responses", async () => {
    const options = { categoryField: "day", series: [{ seriesField: "region" }] };
    const { labels } = await getResult(() => Promise.resolve({ data: [], values: [], series: [] }), options);
    expect(labels).toStrictEqual([]);
  });
});
