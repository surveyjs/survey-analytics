import { SurveyModel } from "survey-core";
import { Chart } from "chart.js";
import { CardVisualizer, ResponseCountVisualizer } from "../src/card";
import { Dashboard } from "../src/dashboard";
import { localization } from "../src/localizationManager";
import { NumberModel } from "../src/number";
import { PivotModel } from "../src/pivot";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";
import { ChartJsSetup } from "../src/chartjs/setup";
import { PlotlySetup } from "../src/plotly/setup";
import { ApexChartsSetup } from "../src/apexcharts/setup";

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

  test.each([["sum", 98], ["avg", 19.6], ["median", 10], ["min", 1], ["max", 60], ["percentile", 46], ["stdDev", 24.54], ["distinctCount", 5], ["count", 7]])("%s", async (aggregation, expected) => {
    expect(await getDisplayedValue(create({ aggregation }))).toBe(expected);
  });

  test("the result of existing charts doesn't change", async () => {
    expect(await create().getCalculatedValues()).toStrictEqual({ data: [[19.6, 1, 60, 7]], values: ["average", "min", "max", "count"] });
    expect(create().getState()).toStrictEqual({});
  });

  test("a percentile can be specified", async () => {
    expect(await getDisplayedValue(create({ aggregation: "percentile", percentile: 50 }))).toBe(10);
  });

  test("the average is \"avg\" in options and the state, and \"average\" in chart settings and server data", async () => {
    const visualizer = create({ aggregation: "median" });
    visualizer.aggregation = "avg";
    expect(visualizer.displayValueName).toBe("average");
    expect(visualizer.getState()).toStrictEqual({ aggregation: "avg" });
    expect(await getDisplayedValue(visualizer)).toBe(19.6);
    const server = serverData({ data: [[2, 1, 3, 2]], values: ["average", "min", "max", "count"] });
    expect(await getDisplayedValue(create({ aggregation: "avg" }, server))).toBe(2);
    visualizer.aggregation = "average";
    expect(visualizer.aggregation).toBe("avg");
  });

  test("an unknown aggregation is ignored", () => {
    expect(create({ aggregation: "mode" }).aggregation).toBe("avg");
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
    const limited = getItems({ allowChangeAggregation: true, availableAggregations: ["avg", "median"] }).join();
    expect(limited).toContain("Median");
    expect(limited).not.toContain("Standard deviation");
    expect(getItems({ allowChangeAggregation: true }, ResponseCountVisualizer).join()).not.toContain("Median");
  });

  test("the total response count can't be replaced", () => {
    expect(create({ aggregation: "median" }, data, ResponseCountVisualizer).displayValueName).toBe("count");
  });

  test("the visualizer menu shows a translated name of a card", () => {
    const dashboard = new Dashboard({ data, questions: survey.getAllQuestions(), items: [{ name: "amount", type: "card" }] });
    const getName = () => (dashboard.visualizers[0] as any).getVisualizerSwitchItems().find((item: any) => item.value === "card").text;
    expect(getName()).toBe("Metric Card");
    const dictionaries: any = import.meta.glob("../src/analytics-localization/*.ts", { eager: true });
    expect(Object.keys(dictionaries).length).toBeGreaterThan(1);
    Object.keys(dictionaries).forEach(path => {
      const strings: any = Object.values(dictionaries[path])[0];
      expect(strings.visualizer_card, path).toBeTruthy();
    });
    localization.currentLocale = "de";
    try {
      expect(getName()).toBe("Kennzahlenkarte");
    } finally {
      localization.currentLocale = "";
    }
  });

  test("a card names its summary if showAggregationName is true", async () => {
    const getText = async (options: any) => {
      const container = document.createElement("div");
      create(options, data, CardVisualizer).render(container);
      await wait();
      return container.querySelector(".sa-visualizer__summary-name")?.textContent;
    };
    expect(await getText({ aggregation: "median" })).toBeUndefined();
    expect(await getText({ aggregation: "median", showAggregationName: false })).toBeUndefined();
    expect(await getText({ aggregation: "median", showAggregationName: true })).toBe("Median");
    expect(await getText({ aggregation: "percentile", percentile: 75, showAggregationName: true })).toBe("Percentile 75");
    expect(await getText({ showAggregationName: true })).toBe("Average");
    // An option of a dashboard item
    expect(await getText({ amount: { aggregation: "median", showAggregationName: true } })).toBe("Median");
  }, 30000); // Rendering is slow in jsdom

  test("server data", async () => {
    const result = { data: [[2, 1, 3, 2]], values: ["average", "min", "max", "count"] };
    await expect(create({ aggregation: "median" }, serverData(result)).getCalculatedValues()).rejects.toThrow("median");
    expect(await getDisplayedValue(create({}, serverData(result)))).toBe(2);
    expect(await getDisplayedValue(create({ aggregation: "median" }, serverData({ data: [[7]], values: ["median"] })))).toBe(7);
  });

  test("answers inside a composite question", async () => {
    const visualizer = create({ aggregation: "median", dataPath: "c" }, [{ c: { amount: 4, other: 1 } }, { c: { amount: 8 } }, {}]);
    expect(await getDisplayedValue(visualizer)).toBe(6);
  });

  test("the menu follows changes in code and always lists the current summary", () => {
    const visualizer = create({ aggregation: "sum", allowChangeAggregation: true, availableAggregations: ["median", "max", "mode"] });
    const toolbar = document.createElement("div");
    visualizer["createToolbarItems"](toolbar);
    expect(toolbar.textContent).toContain("Sum");
    visualizer.setState({ aggregation: "median" });
    expect(toolbar.querySelector(".sa-dropdown-header")?.textContent).toContain("Median");
    visualizer.resetState();
    expect(toolbar.querySelector(".sa-dropdown-header")?.textContent).toContain("Sum");
  });

  test.each([["sum", "Sum"], [undefined, "Average"]])("the menu keeps the initial summary after another one is selected: %s", (aggregation, name) => {
    const visualizer = create({ aggregation, allowChangeAggregation: true, availableAggregations: ["median", "max"] });
    const toolbar = document.createElement("div");
    visualizer["createToolbarItems"](toolbar);
    const menu: any = visualizer["aggregationSelector"];
    const getOptions = () => Array.from(menu.querySelectorAll("li")).map((item: any) => item.textContent);
    expect(getOptions()).toStrictEqual(["Median", "Maximum", name]);
    visualizer.aggregation = "median";
    menu.__updateSelect();
    expect(getOptions()).toStrictEqual(["Median", "Maximum", name]);
  });

  test("reset restores a chart without a name and a custom value name", () => {
    const visualizer = create();
    visualizer.aggregation = "median";
    expect(visualizer["getSummaryName"]()).toBe("Median");
    visualizer.resetState();
    expect(visualizer["getSummaryName"]()).toBe("");
    const custom = create();
    custom.displayValueName = "score";
    custom.aggregation = "median";
    custom.resetState();
    expect(custom.displayValueName).toBe("score");
    expect(create({ aggregation: "median" }, data, ResponseCountVisualizer)["getSummaryName"]()).toBe("");
  });

  test("a percentile is limited to 0-100", async () => {
    expect(await getDisplayedValue(create({ aggregation: "percentile", percentile: 150 }))).toBe(60);
    expect(await getDisplayedValue(create({ aggregation: "percentile", percentile: -5 }))).toBe(1);
  });

  test("the scale of a gauge and bullet chart includes totals and deviations", () => {
    const getScale = (setup: any, displayValueName: string, value: number) => {
      const visualizer = create({}, [{ amount: 40 }, { amount: 60 }]);
      visualizer.displayValueName = displayValueName;
      const answersData: any = { datasets: [[50, 40, 60, value]], values: ["average", "min", "max", displayValueName] };
      return setup(visualizer, answersData);
    };
    const plotly = (name: string, value: number) => getScale(PlotlySetup.setupGauge, name, value).traces[0].gauge.axis.range;
    expect(plotly("sum", 150)).toStrictEqual([0, 150]);
    expect(plotly("stdDev", 10)).toStrictEqual([0, 60]);
    expect(plotly("median", 50)).toStrictEqual([40, 60]);
    expect(getScale(ApexChartsSetup.setupGauge, "sum", 150).series).toStrictEqual([100]);
    expect(getScale(ApexChartsSetup.setupBullet, "sum", 150).xaxis).toMatchObject({ min: 0, max: 150 });
    expect(getScale(ChartJsSetup.setupGauge, "sum", 150).data.datasets[0].data).toStrictEqual([100, 0]);
    expect(getScale(ChartJsSetup.setupBullet, "sum", 150).data.datasets[1].data).toStrictEqual([150]);
  });

  test("a dashboard item", async () => {
    const dashboard = new Dashboard({ data, questions: survey.getAllQuestions(), items: [{ name: "amount", type: "card", visualizer: { aggregation: "median" } }], allowChangeAggregation: true, availableAggregations: ["median"] });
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
    ["avg", [21, 17.5, 0]], ["median", [2, 17.5, 0]], ["min", [1, 10, 0]], ["max", [60, 25, 0]],
    ["percentile", [48.4, 23.5, 0]], ["stdDev", [33.78, 10.61, 0]], ["distinctCount", [3, 2, 0]]
  ])("%s by category", async (aggregation, expected) => {
    expect((await create([{ seriesField: "amount", aggregation }]).getCalculatedValues()).data).toStrictEqual([expected]);
  });

  test("a summary by category and series", async () => {
    expect((await create(bySeries("avg")).getCalculatedValues()).data).toStrictEqual([[1.5, 0, 0], [60, 17.5, 0]]);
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

  test.each([["datetime-local", "2020-05-01T10:00", "2024-05-01T10:00"], ["month", "2020-05", "2024-05"], ["date", "01/05/2020", "01/05/2024"], ["number", "20 years", "40 years"]])(
    "a category with %s answers is the same for all summaries", async (inputType, first, second) => {
      const model = new SurveyModel({ elements: [{ type: "text", inputType, name: "when" }, { type: "text", inputType: "number", name: "amount" }] });
      const getData = async (aggregation: any) => (await new PivotModel(model.getAllQuestions(), [{ when: first, amount: 1 }, { when: second, amount: 5 }],
        { categoryField: "when", series: [{ seriesField: "amount", aggregation }] } as any).getCalculatedValues()).data;
      expect(await getData("max")).toStrictEqual(await getData("sum"));
    });

  test("a series question with several answers or an empty answer", async () => {
    const model = new SurveyModel({ elements: [{ type: "checkbox", name: "tags", choices: ["a", "b"] }, { type: "boolean", name: "yes" }, { type: "text", inputType: "number", name: "amount" }] });
    const source = [{ tags: ["a", "b"], yes: null, amount: 4 }, { tags: ["b"], yes: true, amount: 6 }];
    const getData = async (categoryField: string, series: any) =>
      (await new PivotModel(model.getAllQuestions(), source, { categoryField, series: [series] } as any).getCalculatedValues()).data;
    expect(await getData("yes", { seriesField: "tags" })).toStrictEqual(await getData("yes", { seriesField: "tags", valueField: "amount", aggregation: "distinctCount" }));
    expect(await getData("tags", { seriesField: "yes" })).toStrictEqual([[0, 1], [0, 0]]);
    expect(await getData("tags", { seriesField: "tags", valueField: "amount", aggregation: "avg" })).toStrictEqual([[4, 4], [4, 5]]);
  });

  const amount = (aggregation: string, other = {}) => ({ seriesField: "amount", aggregation, ...other });
  const getTitles = async (series: Array<any>, options?: any) => {
    const { valuesTitle, seriesLabels } = await create(series, options).getAnswersData();
    return [valuesTitle, ...seriesLabels];
  };

  test("the value axis displays what series have in common, and the legend displays the difference", async () => {
    expect(await getTitles([amount("avg"), amount("median")])).toStrictEqual(["Order value", "Average", "Median"]);
    expect(await getTitles([amount("sum"), amount("median")])).toStrictEqual(["Order value", "Sum", "Median"]);
    expect(await getTitles([amount("median")])).toStrictEqual(["Order value (Median)", "Order value (Median)"]);
    expect(await getTitles([amount("percentile")], { percentile: 75 })).toStrictEqual(["Order value (Percentile 75)", "Order value (Percentile 75)"]);
    expect(await getTitles(bySeries("avg"))).toStrictEqual(["Order value (Average)", "Free", "Pro"]);
    expect(await getTitles([...bySeries("avg"), ...bySeries("max")])).toStrictEqual(["Order value", "Free (Average)", "Pro (Average)", "Free (Maximum)", "Pro (Maximum)"]);
    expect(await getTitles([amount("avg"), { seriesField: "plan" }])).toStrictEqual(["", "Order value (Average)", "Free", "Pro"]);
    expect(await getTitles([amount("avg"), { seriesField: "region", aggregation: "distinctCount" }]))
      .toStrictEqual(["", "Order value (Average)", ...["Asia", "Europe", "Africa"].map(name => name + ": Region (Distinct count)")]);
  });

  test("charts with only count and sum keep their names", async () => {
    expect(await getTitles([amount("sum")])).toStrictEqual(["", "Order value"]);
    expect(await getTitles([amount("sum"), amount("count")])).toStrictEqual(["", "Order value", "Order value"]);
    expect(await getTitles(bySeries("sum"))).toStrictEqual(["", "Free", "Pro"]);
  });

  test("a secondary axis has its own title", () => {
    const getAxisTitles = (series: Array<any>) => create(series, { useSecondaryYAxis: true }).getYAxisInfo().map((info: any) => info.title.text);
    expect(getAxisTitles([amount("avg"), amount("max", { yAxis: "secondary" })])).toStrictEqual(["Order value (Average)", "Order value (Maximum)"]);
    expect(getAxisTitles([amount("avg"), amount("max"), { seriesField: "plan", yAxis: "secondary" }])).toStrictEqual(["Order value", "Plan (Count)"]);
    expect(getAxisTitles([amount("sum"), amount("count", { yAxis: "secondary" })])).toStrictEqual(["Order value", "Order value"]);
  });

  test("Chart.js draws secondary series against the secondary axis", async () => {
    const getAxes = async (chartType: string, series: Array<any>, options: any = { useSecondaryYAxis: true }) => {
      const pivot = create(series, options);
      pivot.chartType = chartType;
      const { data: { datasets }, options: { scales } } = ChartJsSetup.setup(chartType, pivot, await pivot.getAnswersData());
      expect(datasets.every((dataset: any) => !!scales[dataset.yAxisID])).toBeTruthy();
      return datasets.map((dataset: any) => dataset.yAxisID);
    };
    for(const chartType of ["vbar", "line"]) {
      expect(await getAxes(chartType, [amount("avg"), amount("max", { yAxis: "secondary" })])).toStrictEqual(["y", "y1"]);
      // Both series have the same name
      expect(await getAxes(chartType, [amount("sum"), amount("count", { yAxis: "secondary" })])).toStrictEqual(["y", "y1"]);
      expect(await getAxes(chartType, [amount("sum"), { seriesField: "plan", yAxis: "secondary" }])).toStrictEqual(["y", "y1", "y1"]);
      expect(await getAxes(chartType, [amount("sum"), amount("count")], {})).toStrictEqual(["y", "y"]);
    }
  });

  test("the \"average\" value works as in v3.5.0", async () => {
    const pivot = create([amount("average")]);
    const { datasets, seriesLabels, valuesTitle } = await pivot.getAnswersData();
    expect([datasets, seriesLabels, valuesTitle]).toStrictEqual([[[63, 35, 0]], ["Order value"], ""]);
    expect(pivot.getState().series).toMatchObject([amount("average")]);
    expect((await create([{ seriesField: "plan", aggregation: "average" }]).getCalculatedValues()).data)
      .toStrictEqual((await create([{ seriesField: "plan" }]).getCalculatedValues()).data);
    const server = serverData({ data: [[1, 2, 3]], values: ["Asia", "Europe", "Africa"], series: ["amount"] });
    expect((await create([amount("average")], {}, server).getCalculatedValues()).data).toStrictEqual([[1, 2, 3]]);
  });

  test("the legend displays the summary of a long name on the second line", () => {
    const pivot = create([amount("avg"), { seriesField: "plan" }]);
    expect(pivot.getLegendLines("Order value (Average)")).toStrictEqual(["Order value", "(Average)"]);
    expect(pivot.getLegendLines("Free")).toStrictEqual(["Free"]);
    expect(create([amount("sum")]).getLegendLines("Order value (Sum)")).toStrictEqual(["Order value (Sum)"]);
  });

  test("the Chart.js legend wraps long names", () => {
    const pivot = create([amount("avg"), { seriesField: "plan" }]);
    pivot.getLegendLines = () => ["How long did you wait, minutes", "(Average)"];
    const defaultGenerator = vi.spyOn(Chart.defaults.plugins.legend.labels, "generateLabels").mockReturnValue([{ text: "any" }] as any);
    expect(ChartJsSetup.getSeriesLegendConfig(pivot).labels.generateLabels({})).toStrictEqual([{ text: ["How long did you", "wait, minutes", "(Average)"] }]);
    defaultGenerator.mockRestore();
  });

  test("a single Plotly pie doesn't repeat the common title", async () => {
    const getPieTitle = async (series: Array<any>) => {
      const pivot = create(series);
      pivot.chartType = "pie";
      return PlotlySetup.setup("pie", pivot, await pivot.getAnswersData()).traces[0].title.text;
    };
    expect(await getPieTitle([amount("median")])).toBe("");
    expect(await getPieTitle([amount("sum")])).toBe("Order value");
    expect(await getPieTitle([amount("avg"), amount("median")])).toBe("Average");
  });

  test("all charting engines display the title of the value axis", async () => {
    const engines: Array<[any, (options: any, axis: string) => string]> = [
      [ChartJsSetup, (options, axis) => options.options.scales[axis].title?.text],
      [PlotlySetup, (options, axis) => options.layout[axis + "axis"].title?.text],
      [ApexChartsSetup, (options, axis) => [].concat(options[axis + "axis"])[0].title?.text]
    ];
    for(const [chartType, axis] of [["vbar", "y"], ["line", "y"], ["bar", "x"], ["stackedbar", "x"]]) {
      for(const [setup, getTitle] of engines) {
        const pivot = create([amount("avg"), amount("median")]);
        pivot.chartType = chartType;
        expect(getTitle(setup.setup(chartType, pivot, await pivot.getAnswersData()), axis), chartType).toBe("Order value");
      }
    }
  });

  test("only a pie chart shows the common title under it", async () => {
    PivotModel.chartAdapterType = ChartJsAdapter as any;
    const getName = async (chartType: string, series: Array<any>) => {
      const container = document.createElement("div");
      const pivot = create(series);
      pivot.setChartType(chartType);
      expect(pivot.chartType).toBe(chartType);
      pivot.render(container);
      await wait();
      return container.querySelector(".sa-visualizer__summary-name")?.textContent;
    };
    expect(await getName("pie", [amount("median")])).toBe("Order value (Median)");
    expect(await getName("doughnut", bySeries("avg"))).toBe("Order value (Average)");
    expect(await getName("pie", [amount("sum")])).toBeUndefined();
    expect(await getName("vbar", [amount("median")])).toBeUndefined();
  }, 30000); // Rendering is slow in jsdom

  test("the menu lists count and sum, the current summary, and others if allowed", () => {
    const getOptions = (aggregation: string, options?: any) =>
      create([{ seriesField: "amount", aggregation }], options)["getAggregationOptions"](aggregation as any).map((option: any) => option.value);
    expect(getOptions("sum")).toStrictEqual(["count", "sum"]);
    expect(getOptions("median")).toStrictEqual(["count", "sum", "median"]);
    expect(getOptions("sum", { allowChangeAggregation: true }).length).toBe(9);
    expect(getOptions("sum", { allowChangeAggregation: true, availableAggregations: ["sum", "avg"] })).toStrictEqual(["sum", "avg"]);
  });

  test("the menu keeps the initial summary after another one is selected", () => {
    const series = [{ seriesField: "amount", aggregation: "median" }];
    const getOptions = (pivot: any) => {
      const dropdown = pivot.primaryYAxesSeriesListWidget.render().querySelector(".sa-series-settings__dropdown--aggregation");
      return Array.from(dropdown.querySelectorAll("li")).map((item: any) => item.textContent);
    };
    const pivot: any = create(series);
    expect(getOptions(pivot)).toStrictEqual(["Count", "Sum", "Median"]);
    pivot.primaryYAxesSeriesListWidget.setItemAt(0, { aggregation: "sum" });
    expect(pivot.series[0].aggregation).toBe("sum");
    expect(getOptions(pivot)).toStrictEqual(["Count", "Sum", "Median"]);
    const restored = create(series);
    restored.setState(pivot.getState());
    expect(getOptions(restored)).toStrictEqual(["Count", "Sum", "Median"]);
  });

  test("a summary is saved in the state", async () => {
    const restored = create([{ seriesField: "amount", aggregation: "sum" }]);
    restored.setState(create([{ seriesField: "amount", aggregation: "median" }]).getState());
    expect((await restored.getCalculatedValues()).data).toStrictEqual([[2, 17.5, 0]]);
  });

  test("server data must confirm new summaries", async () => {
    const load = (series: Array<any>, result: any) => create(series, {}, serverData({ values: ["Asia", "Europe", "Africa"], ...result })).getCalculatedValues();
    const median = [{ seriesField: "amount", aggregation: "median" }];
    const result = { data: [[1, 2, 3]], series: ["amount"] };
    await expect(load(median, result)).rejects.toThrow("median");
    await expect(load(median, { ...result, aggregations: ["avg"] })).rejects.toThrow("median");
    expect((await load(median, { ...result, aggregations: ["median"] })).data).toStrictEqual([[1, 2, 3]]);
    // Existing servers don't return "aggregations"
    expect((await load([{ seriesField: "amount", aggregation: "sum" }], result)).data).toStrictEqual([[1, 2, 3]]);
    await expect(load([{ seriesField: "amount", aggregation: "sum" }], { ...result, aggregations: ["count"] })).rejects.toThrow("sum");
  });

  test("series of server data are matched by their indexes", async () => {
    const result = { values: ["Europe"], series: ["Pro", "Pro"], seriesIndexes: [1, 0], data: [[3], [7]], aggregations: ["max", "min"] };
    const pivot = create(["max", "min"].map(aggregation => ({ seriesField: "plan", valueField: "amount", aggregation })), {}, serverData(result));
    const { data: numbers, series } = await pivot.getCalculatedValues();
    const position = series.indexOf("Pro");
    expect(numbers[position]).toStrictEqual([0, 7, 0]);
    expect(numbers[series.indexOf("Pro", position + 1)]).toStrictEqual([0, 3, 0]);
  });

  test("Yes/No questions", async () => {
    const asSeries = create([{ seriesField: "recommend" }]);
    expect(asSeries.getSeriesLabels()).toStrictEqual(["Sure", "Never"]);
    expect((await asSeries.getCalculatedValues()).data).toStrictEqual([[2, 1, 0], [1, 0, 0]]);
    const asCategory = create([{ seriesField: "amount", aggregation: "avg" }], { categoryField: "recommend" });
    expect(asCategory.getLabels()).toStrictEqual(["Sure", "Never"]);
    expect((await asCategory.getCalculatedValues()).data).toStrictEqual([[23.67, 2]]);
  });
});
