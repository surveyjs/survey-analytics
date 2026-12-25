import { SurveyModel } from "survey-core";
import { CardVisualizer, ResponseCountVisualizer } from "../src/card";
import { Dashboard } from "../src/dashboard";
import { NumberModel } from "../src/number";
import { PivotModel } from "../src/pivot";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";

const wait = () => new Promise(resolve => setTimeout(resolve, 20));
const survey = new SurveyModel({
  elements: [
    { type: "dropdown", name: "region", title: "Region", choices: ["Asia", "Europe", "Africa"] },
    { type: "dropdown", name: "plan", title: "Plan", choices: ["Free", "Pro"] },
    { type: "text", inputType: "number", name: "amount", title: "Order value" },
    { type: "boolean", name: "recommend", title: "Recommend", labelTrue: "Sure", labelFalse: "Never" }
  ]
});
const data = [
  { region: "Asia", plan: "Free", amount: 1, recommend: true },
  { region: "Asia", plan: "Free", amount: 2, recommend: false },
  { region: "Asia", plan: "Pro", amount: 60, recommend: true },
  { region: "Europe", plan: "Pro", amount: 10, recommend: true },
  { region: "Europe", plan: "Pro", amount: 25 },
  { region: "Africa", plan: "Free" },
  {}
];
const question = (name: string): any => survey.getQuestionByName(name);
const serverData = (result: any): any => () => Promise.resolve(result);

describe("number visualizers", () => {
  const create = (options: any = {}, source: any = data, Visualizer: any = NumberModel) => new Visualizer(question("amount"), source, options);
  const getDisplayedValue = async (visualizer: any) => {
    const { data, values } = await visualizer.getCalculatedValues();
    return data[0][values.indexOf(visualizer.displayValueName)];
  };

  test.each([["sum", 98], ["average", 19.6], ["median", 10], ["min", 1], ["max", 60], ["percentile", 46], ["stdDev", 24.54], ["distinctCount", 5], ["count", 7]])("%s", async (aggregation, expected) => {
    expect(await getDisplayedValue(create({ aggregation }))).toBe(expected);
  });

  test("the result of existing charts doesn't change", async () => {
    expect(await create().getCalculatedValues()).toStrictEqual({ data: [[19.6, 1, 60, 7]], values: ["average", "min", "max", "count"] });
    expect(create().getState()).toStrictEqual({});
  });

  test("a percentile can be specified", async () => {
    expect(await getDisplayedValue(create({ aggregation: "percentile", percentile: 50 }))).toBe(10);
  });

  test("an unknown aggregation is ignored", () => {
    expect(create({ aggregation: "mode" }).aggregation).toBe("average");
  });

  test("no answers give 0", async () => {
    expect(await getDisplayedValue(create({ aggregation: "median" }, [{}]))).toBe(0);
  });

  test("a filter applies", async () => {
    const visualizer = create({ aggregation: "sum" });
    visualizer["dataProvider"].setFilter("region", "Europe");
    expect(await getDisplayedValue(visualizer)).toBe(35);
  });

  test("the summary can be changed, saved and reset", async () => {
    const visualizer = create();
    const states: Array<any> = [];
    visualizer.onStateChanged.add((_, state) => states.push(state));
    expect(await getDisplayedValue(visualizer)).toBe(19.6);
    visualizer.aggregation = "median";
    expect(await getDisplayedValue(visualizer)).toBe(10);
    expect(states).toStrictEqual([{ aggregation: "median" }]);
    const restored = create();
    restored.setState(visualizer.getState());
    expect(await getDisplayedValue(restored)).toBe(10);
    restored.resetState();
    expect(await getDisplayedValue(restored)).toBe(19.6);
  });

  test("the menu is hidden by default and lists available summaries", () => {
    const getItems = (options: any, Visualizer?: any) => {
      const toolbar = document.createElement("div");
      create(options, data, Visualizer)["createToolbarItems"](toolbar as any);
      return Array.from(toolbar.querySelectorAll(".sa-dropdown__option, .sa-dropdown-item, li")).map(item => item.textContent);
    };
    expect(getItems({}).join()).not.toContain("Median");
    expect(getItems({ allowChangeAggregation: true }).join()).toContain("Median");
    const limited = getItems({ allowChangeAggregation: true, availableAggregations: ["average", "median"] }).join();
    expect(limited).toContain("Median");
    expect(limited).not.toContain("Standard deviation");
    expect(getItems({ allowChangeAggregation: true }, ResponseCountVisualizer).join()).not.toContain("Median");
  });

  test("the total response count can't be replaced", () => {
    expect(create({ aggregation: "median" }, data, ResponseCountVisualizer).displayValueName).toBe("count");
  });

  test("a card names its summary", async () => {
    const getText = async (options: any) => {
      const container = document.createElement("div");
      create(options, data, CardVisualizer).render(container);
      await wait();
      return container.querySelector(".sa-visualizer__summary-name")?.textContent;
    };
    expect(await getText({ aggregation: "median" })).toBe("Median");
    expect(await getText({ aggregation: "percentile", percentile: 75 })).toBe("Percentile 75");
    expect(await getText({})).toBeUndefined();
    // The menu already shows the name
    expect(await getText({ aggregation: "median", allowChangeAggregation: true })).toBeUndefined();
  });

  test("server data", async () => {
    const result = { data: [[2, 1, 3, 2]], values: ["average", "min", "max", "count"] };
    await expect(create({ aggregation: "median" }, serverData(result)).getCalculatedValues()).rejects.toThrow("median");
    expect(await getDisplayedValue(create({}, serverData(result)))).toBe(2);
    expect(await getDisplayedValue(create({ aggregation: "median" }, serverData({ data: [[7]], values: ["median"] })))).toBe(7);
  });

  test("a dashboard item", async () => {
    const dashboard = new Dashboard({ data, questions: survey.getAllQuestions(), items: [{ name: "amount", type: "card", visualizer: { aggregation: "median" } }] } as any);
    const visualizer: any = dashboard.items[0].visualizer;
    expect(visualizer.type).toBe("card");
    expect(await getDisplayedValue(visualizer)).toBe(10);
  });
});

describe("pivot charts", () => {
  const create = (series: Array<any>, options: any = {}, source: any = data) =>
    new PivotModel(survey.getAllQuestions(), source, { categoryField: "region", series, ...options });
  const bySeries = (aggregation: string) => [{ seriesField: "plan", valueField: "amount", aggregation }];

  test.each([
    ["average", [21, 17.5, 0]], ["median", [2, 17.5, 0]], ["min", [1, 10, 0]], ["max", [60, 25, 0]],
    ["percentile", [48.4, 23.5, 0]], ["stdDev", [33.78, 10.61, 0]], ["distinctCount", [3, 2, 0]]
  ])("%s by category", async (aggregation, expected) => {
    expect((await create([{ seriesField: "amount", aggregation }]).getCalculatedValues()).data).toStrictEqual([expected]);
  });

  test("a summary by category and series", async () => {
    expect((await create(bySeries("average")).getCalculatedValues()).data).toStrictEqual([[1.5, 0, 0], [60, 17.5, 0]]);
  });

  test("several series with different summaries", async () => {
    const pivot = create([{ seriesField: "amount", aggregation: "sum" }, { seriesField: "amount", aggregation: "median", yAxis: "secondary" }], { useSecondaryYAxis: true });
    expect((await pivot.getCalculatedValues()).data).toStrictEqual([[63, 35, 0], [2, 17.5, 0]]);
  });

  test("several series of one question with count and sum", async () => {
    const byAmount = create([{ seriesField: "amount", aggregation: "sum" }, { seriesField: "amount", aggregation: "sum" }]);
    expect((await byAmount.getCalculatedValues()).data).toStrictEqual([[63, 35, 0], [63, 35, 0]]);
    const byPlan = create([{ seriesField: "plan", aggregation: "count" }, { seriesField: "plan", valueField: "amount", aggregation: "sum" }]);
    const { data: result } = await byPlan.getCalculatedValues();
    const single = async (series: any) => (await create([series]).getCalculatedValues()).data;
    expect(result).toStrictEqual([
      ...await single({ seriesField: "plan", aggregation: "count" }),
      ...await single({ seriesField: "plan", valueField: "amount", aggregation: "sum" })
    ]);
  });

  test("a number category", async () => {
    const pivot = create([{ seriesField: "plan", valueField: "amount", aggregation: "max" }], { categoryField: "amount" });
    const { data: result } = await pivot.getCalculatedValues();
    expect(result.map((row: any) => Math.max(...row))).toStrictEqual([2, 60]);
  });

  test("only new summaries are named", () => {
    expect(create([{ seriesField: "amount", aggregation: "median" }]).getSeriesLabels()).toStrictEqual(["Order value: Median"]);
    expect(create(bySeries("average")).getSeriesLabels()).toStrictEqual(["Free: Average", "Pro: Average"]);
    expect(create([{ seriesField: "amount", aggregation: "sum" }]).getSeriesLabels()).toStrictEqual(["Order value"]);
  });

  test("a chart without a legend shows the name under it", async () => {
    PivotModel.chartAdapterType = ChartJsAdapter as any;
    const getName = async (series: Array<any>) => {
      const container = document.createElement("div");
      create(series).render(container);
      await wait();
      return container.querySelector(".sa-visualizer__summary-name")?.textContent;
    };
    expect(await getName([{ seriesField: "amount", aggregation: "median" }])).toBe("Order value: Median");
    expect(await getName(bySeries("average"))).toBeUndefined();
    expect(await getName([{ seriesField: "amount", aggregation: "sum" }])).toBeUndefined();
  });

  test("the menu lists count and sum, the current summary, and others if allowed", () => {
    const getOptions = (aggregation: string, options?: any) =>
      create([{ seriesField: "amount", aggregation }], options)["getAggregationOptions"](aggregation as any).map((option: any) => option.value);
    expect(getOptions("sum")).toStrictEqual(["count", "sum"]);
    expect(getOptions("median")).toStrictEqual(["count", "sum", "median"]);
    expect(getOptions("sum", { allowChangeAggregation: true }).length).toBe(9);
    expect(getOptions("sum", { allowChangeAggregation: true, availableAggregations: ["sum", "average"] })).toStrictEqual(["sum", "average"]);
  });

  test("a summary is saved in the state", async () => {
    const restored = create([{ seriesField: "amount", aggregation: "sum" }]);
    restored.setState(create([{ seriesField: "amount", aggregation: "median" }]).getState());
    expect((await restored.getCalculatedValues()).data).toStrictEqual([[2, 17.5, 0]]);
  });

  test("server data supports count and sum only", async () => {
    const result = serverData({ data: [[1, 2, 3]], values: ["Asia", "Europe", "Africa"], series: ["amount"] });
    await expect(create([{ seriesField: "amount", aggregation: "median" }], {}, result).getCalculatedValues()).rejects.toThrow("median");
    expect((await create([{ seriesField: "amount", aggregation: "sum" }], {}, result).getCalculatedValues()).data).toStrictEqual([[1, 2, 3]]);
  });

  test("Yes/No questions", async () => {
    const asSeries = create([{ seriesField: "recommend" }]);
    expect(asSeries.getSeriesLabels()).toStrictEqual(["Sure", "Never"]);
    expect((await asSeries.getCalculatedValues()).data).toStrictEqual([[2, 1, 0], [1, 0, 0]]);
    const asCategory = create([{ seriesField: "amount", aggregation: "average" }], { categoryField: "recommend" });
    expect(asCategory.getLabels()).toStrictEqual(["Sure", "Never"]);
    expect((await asCategory.getCalculatedValues()).data).toStrictEqual([[23.67, 2]]);
  });
});
