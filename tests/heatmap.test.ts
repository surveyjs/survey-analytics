import { SurveyModel } from "survey-core";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";
import { Dashboard } from "../src/dashboard";
import { PivotModel } from "../src/pivot";
import { PostponeHelper, VisualizerBase } from "../src/visualizerBase";
import { getHeatmapCells, IHeatmapData, IHeatmapOptions } from "../src/heatmap";
export * from "../src/histogram";
export * from "../src/matrix";
export * from "../src/number";
export * from "../src/selectBase";

function createData(values: Array<Array<number | null>>, groups?: Array<number>, isAnswerCount: Array<boolean> = []): IHeatmapData {
  return {
    rows: values.map((_, index) => "row" + index),
    columns: values[0].map((_, index) => ({ title: "column" + index, group: groups?.[index] ?? 0, isAnswerCount: isAnswerCount[index] ?? true })),
    values,
    isEmpty: false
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

  test("decimal sums are rounded", () => {
    expect(getTexts(averages(0.1 + 0.2, 1234.5))).toStrictEqual([["0.3"], ["1234.5"]]);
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

describe("Chart", () => {
  let dashboard: Dashboard;
  let container: HTMLElement;
  const oldAdapter = VisualizerBase.chartAdapterType;
  const postponeFunction = PostponeHelper.postponeFunction;

  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() { } unobserve() { } disconnect() { } });
    PostponeHelper.postponeFunction = fn => fn();
    VisualizerBase.chartAdapterType = ChartJsAdapter;
    container = document.createElement("div");
    document.body.appendChild(container);
  });
  afterEach(() => {
    dashboard?.destroy();
    dashboard = undefined;
    vi.unstubAllGlobals();
    container.remove();
    PostponeHelper.postponeFunction = postponeFunction;
    VisualizerBase.chartAdapterType = oldAdapter;
  });

  const elements: Array<any> = [
    {
      type: "matrix", name: "m",
      columns: [{ value: "n", text: "No" }, { value: "p", text: "Partly" }, { value: "y", text: "Yes" }],
      rows: [{ value: "pay", text: "Pay" }, { value: "tools", text: "Equipment" }]
    },
    { type: "dropdown", name: "department", title: "Department", choices: [{ value: "s", text: "Sales" }, { value: "w", text: "Warehouse" }, { value: "i", text: "IT" }] },
    { type: "radiogroup", name: "happy", choices: [{ value: "y", text: "Yes" }, { value: "n", text: "No" }] },
    { type: "rating", name: "score", title: "Score" },
    { type: "text", inputType: "number", name: "age" }
  ];
  const data: Array<any> = [
    { m: { pay: "y", tools: "y" }, department: "s", happy: "y", score: 5, age: 20 },
    { m: { pay: "y", tools: "n" }, department: "w", happy: "n", score: 2, age: 35 },
    { m: { pay: "p", tools: "n" }, department: "w", happy: "y", score: 1, age: 41 },
    { m: { pay: "n", tools: "n" }, department: "w", happy: "n", age: 60 }
  ];
  const pivot = { name: "p", type: "heatmap", visualizer: { categoryField: "department", series: [{ seriesField: "happy" }] } };

  function create(item: any, options: any = {}, questions = elements): any {
    dashboard?.destroy();
    dashboard = new Dashboard({ questions: new SurveyModel({ elements: questions }).getAllQuestions(), data, items: [].concat(item), ...options });
    return dashboard.items[0];
  }
  const count = (types: Array<string>) => types.filter(type => type === "heatmap").length;
  const getMenu = (item: any): Array<string> => [].concat(...(item.visualizerInstance.getVisualizers?.() || [item.visualizer]).map((visualizer: any) => visualizer.chartTypes || []));
  const waitFor = (selector: string, length = 1) => vi.waitFor(() => expect(container.querySelectorAll(selector).length).toBe(length), 10000);

  test("isn't offered by default", () => {
    ["m", "score"].forEach(name => {
      const item = create({ name });
      expect(item.availableTypes).not.toContain("heatmap");
      expect(getMenu(item)).not.toContain("heatmap");
    });
    expect(getMenu(create({ ...pivot, type: "pivot" }))).not.toContain("heatmap");
  });

  test("a matrix", () => {
    const item = create({ name: "m", type: "heatmap" });
    expect(item.type).toBe("heatmap");
    expect(item.visualizer.chartType).toBe("heatmap");
    expect(count(getMenu(item))).toBe(1);
    expect(getMenu(item)).toContain("stackedbar");
  });

  test("a pivot", () => {
    const item = create(pivot);
    expect(item.type).toBe("heatmap");
    expect(item.visualizer).toBeInstanceOf(PivotModel);
    expect(item.visualizer.chartType).toBe("heatmap");
    expect(count(getMenu(item))).toBe(1);
    expect(getMenu(item)).toContain("vbar");
  });

  test("a pivot menu", async () => {
    const { visualizer } = create({ ...pivot, type: "pivot", visualizer: { ...pivot.visualizer, availableTypes: ["vbar", "heatmap"] } });
    dashboard.render(container);
    expect(visualizer.chartType).toBe("vbar");
    await waitFor("canvas");
    visualizer.chartType = "heatmap";
    await waitFor("table");
    expect(container.querySelectorAll("canvas").length).toBe(0);
    visualizer.chartType = "vbar";
    await waitFor("canvas");
    expect(container.querySelectorAll("table").length).toBe(0);
  }, 30000);

  test("a matrix with several types", async () => {
    const item = create({ name: "m", availableTypes: ["bar", "divergingbar", "heatmap"] });
    dashboard.render(container);
    expect(item.availableTypes).toStrictEqual(["bar", "divergingbar", "heatmap"]);
    await waitFor("canvas");
    item.type = "divergingbar";
    await waitFor(".sa-diverging-bar");
    item.type = "heatmap";
    await waitFor(".sa-heatmap");
    expect(container.querySelectorAll(".sa-diverging-bar, canvas").length).toBe(0);
  }, 30000);

  test("other questions don't support it", () => {
    const item = create({ name: "score", type: "heatmap" });
    expect(getMenu(item)).not.toContain("heatmap");
  });

  test("a saved state", () => {
    const pivotMenu = { ...pivot, type: "pivot", visualizer: { ...pivot.visualizer, availableTypes: ["vbar", "heatmap"] } };
    const cases: Array<[any, string]> = [
      [{ name: "m", availableTypes: ["bar", "heatmap"] }, "heatmap"],
      [{ name: "m", type: "heatmap" }, "bar"],
      [pivotMenu, "heatmap"],
      [pivot, "vbar"]
    ];
    cases.forEach(([options, type]) => {
      const { visualizer } = create(options);
      visualizer.chartType = type;
      const state = JSON.parse(JSON.stringify(visualizer.getState()));
      const restored = create(options).visualizer;
      restored.setState(state);
      expect(restored.chartType, JSON.stringify(options)).toBe(type);
    });
  });

  test("a dashboard state", () => {
    const options = { name: "m", availableTypes: ["bar", "heatmap"] };
    create(options).type = "heatmap";
    const state = JSON.parse(JSON.stringify(dashboard.getState()));
    const item = create(options);
    dashboard.state = state;
    expect(item.type).toBe("heatmap");
    expect(item.visualizer.chartType).toBe("heatmap");
  });

  test("matrix data", async () => {
    expect(await create({ name: "m", type: "heatmap" }).visualizer.getHeatmapData()).toStrictEqual({
      rows: ["Pay", "Equipment"],
      columns: ["No", "Partly", "Yes"].map(title => ({ title, group: 0, isAnswerCount: true })),
      values: [[1, 1, 2], [3, 0, 1]],
      isEmpty: false
    });
  });

  test("pivot data", async () => {
    const series = [{ seriesField: "happy" }, { seriesField: "score", aggregation: "avg" }];
    expect(await create({ ...pivot, visualizer: { categoryField: "department", series } }).visualizer.getHeatmapData()).toStrictEqual({
      rows: ["Sales", "Warehouse", "IT"],
      columns: [
        { title: "Yes", group: 0, isAnswerCount: true },
        { title: "No", group: 0, isAnswerCount: true },
        { title: "Score (Average)", group: 1, isAnswerCount: false }
      ],
      values: [[1, 0, 5], [1, 2, 1.5], [0, 0, null]],
      isEmpty: false
    });
  });

  test("series on the secondary axis", async () => {
    const series = [{ seriesField: "score", aggregation: "avg" }, { seriesField: "happy", yAxis: "secondary" }];
    const { visualizer } = create({ ...pivot, type: "pivot", visualizer: { categoryField: "department", useSecondaryYAxis: true, availableTypes: ["vbar", "pie", "heatmap"], series } });
    const getTitles = async () => (await visualizer.getHeatmapData()).columns.map(({ title }) => title);
    visualizer.chartType = "heatmap";
    expect(await getTitles()).toStrictEqual(["Score (Average)", "Yes", "No"]);
    dashboard.setFilter("happy", "n");
    expect((await visualizer.getHeatmapData()).values).toStrictEqual([[null, 0, 0], [2, 0, 2], [null, 0, 0]]);
    dashboard.resetFilter();
    visualizer.chartType = "vbar";
    expect(visualizer.secondaryYAxes.length).toBe(1);
    // Pie charts remove these series
    visualizer.chartType = "pie";
    visualizer.chartType = "heatmap";
    expect(await getTitles()).toStrictEqual(["Score (Average)"]);
  });

  test("a number category", async () => {
    const intervals = [{ start: 0, end: 40, label: "Under 40" }, { start: 40, end: 100, label: "40+" }];
    const { rows, values } = await create({ ...pivot, visualizer: { ...pivot.visualizer, categoryField: "age", intervals } }).visualizer.getHeatmapData();
    expect(rows).toStrictEqual(["Under 40", "40+"]);
    expect(values).toStrictEqual([[1, 1], [1, 1]]);
  });

  test("a pivot without series", async () => {
    const { columns, values } = await create({ ...pivot, visualizer: { categoryField: "department" } }).visualizer.getHeatmapData();
    expect(columns).toStrictEqual([{ title: "Responses", group: 0, isAnswerCount: false }]);
    expect(values).toStrictEqual([[1], [3], [0]]);
  });

  test("running totals don't affect it", async () => {
    const intervals = [{ start: 0, end: 40, label: "Under 40" }, { start: 40, end: 100, label: "40+" }];
    const { visualizer } = create({ ...pivot, visualizer: { ...pivot.visualizer, categoryField: "age", intervals } });
    visualizer.showRunningTotals = true;
    expect((await visualizer.getHeatmapData()).values).toStrictEqual([[1, 1], [1, 1]]);
    visualizer.chartType = "vbar";
    expect((await visualizer.getCalculatedValues()).data).toStrictEqual([[1, 2], [1, 2]]);
  });

  test("available types of a developer don't change", () => {
    const availableTypes = ["vbar"];
    const { visualizer } = create({ ...pivot, visualizer: { ...pivot.visualizer, availableTypes } });
    expect(visualizer.chartTypes).toContain("heatmap");
    expect(availableTypes).toStrictEqual(["vbar"]);
    const matrixTypes = ["bar"];
    create({ name: "m", type: "heatmap", visualizer: { availableTypes: matrixTypes } });
    expect(matrixTypes).toStrictEqual(["bar"]);
  });

  test("the transpose button is hidden", async () => {
    const { visualizer } = create({ name: "m", availableTypes: ["bar", "heatmap"], visualizer: { allowTransposeData: true } });
    dashboard.render(container);
    await waitFor("canvas");
    expect(visualizer["transposeDataBtn"].style.display).toBe("inline");
    visualizer.chartType = "heatmap";
    expect(visualizer["transposeDataBtn"].style.display).toBe("none");
  });

  describe("Table", () => {
    const getTexts = (selector: string) => Array.from(container.querySelectorAll(selector)).map(el => el.textContent);
    const getValues = () => Array.from(container.querySelectorAll<HTMLElement>(".sa-heatmap__value"));
    const getNames = () => getValues().map(value => value.getAttribute("aria-label") || value.title);
    const getFilters = () => (dashboard as any).dataProvider.getFilters();
    async function render(item: any, options: any = {}, questions?: Array<any>): Promise<void> {
      create(item, options, questions);
      dashboard.render(container);
      await vi.waitFor(() => expect(container.querySelector(".sa-heatmap, .sa-no-result")).toBeTruthy(), 10000);
    }
    const averagePivot = { ...pivot, visualizer: { categoryField: "department", series: [{ seriesField: "score", aggregation: "avg" }] } };

    test("titles and numbers", async () => {
      await render({ name: "m", type: "heatmap" });
      expect(getTexts("thead th[scope=col]")).toStrictEqual(["No", "Partly", "Yes"]);
      expect(getTexts("tbody th[scope=row]")).toStrictEqual(["Pay", "Equipment"]);
      expect(getTexts("tbody td")).toStrictEqual(["25%", "25%", "50%", "75%", "0%", "25%"]);
    });

    test.each<[any, Array<string>]>([
      [{}, ["Percentages of each row"]],
      [{ percentageBase: "column" }, ["Percentages of each column"]],
      [{ percentageBase: "total" }, ["Percentages of all answers"]],
      [{ cellValue: "count" }, []]
    ])("the percentage base: %j", async (visualizer, expected) => {
      await render({ name: "m", type: "heatmap", visualizer });
      expect(getTexts(".sa-heatmap__note")).toStrictEqual(expected);
    });

    test("no percentage base for averages", async () => {
      await render(averagePivot);
      expect(getTexts(".sa-heatmap__note")).toStrictEqual([]);
    });

    test("names of cells", async () => {
      await render({ name: "m", type: "heatmap" });
      expect(getNames().slice(3)).toStrictEqual(["Equipment, No: 75% (3)", "Equipment, Partly: 0% (0)", "Equipment, Yes: 25% (1)"]);
      container.innerHTML = "";
      await render({ name: "m", type: "heatmap", visualizer: { cellValue: "count" } });
      expect(getNames()[3]).toBe("Equipment, No: 3");
      container.innerHTML = "";
      await render(averagePivot);
      expect(getNames()).toStrictEqual(["Sales, Score (Average): 5", "Warehouse, Score (Average): 1.5", "IT, Score (Average): \u2013"]);
    });

    test("colors", async () => {
      await render({ ...averagePivot, visualizer: { ...averagePivot.visualizer, colorScale: "diverging", colorMidpoint: 3 } });
      const cells = Array.from(container.querySelectorAll<HTMLElement>("tbody td"));
      expect(cells.map(cell => cell.style.getPropertyValue("--sa-heatmap-strength"))).toStrictEqual(["1", "0.75", "0"]);
      expect(cells.map(cell => cell.classList.contains("sa-heatmap__cell--low"))).toStrictEqual([false, true, false]);
      expect(cells.map(cell => cell.classList.contains("sa-heatmap__cell--high"))).toStrictEqual([true, false, true]);
    });

    test("a click filters the dashboard", async () => {
      await render({ name: "m", type: "heatmap" });
      getValues().find(value => value.title.startsWith("Equipment, Yes")).click();
      expect(getFilters()).toStrictEqual([{ field: "m", type: "=", value: { tools: "y" } }]);
      await vi.waitFor(() => expect(getNames().slice(0, 3)).toStrictEqual(["Pay, No: 0% (0)", "Pay, Partly: 0% (0)", "Pay, Yes: 100% (1)"]));
      dashboard.resetFilter();
      await vi.waitFor(() => expect(getNames()[2]).toBe("Pay, Yes: 50% (2)"));
    });

    test("the keyboard focus and scroll position stay", async () => {
      await render({ name: "m", type: "heatmap" });
      container.querySelector(".sa-heatmap__grid").scrollLeft = 30;
      const cell = getValues().find(value => value.title.startsWith("Equipment, Yes"));
      cell.focus();
      cell.click();
      await vi.waitFor(() => expect(getNames()[2]).toBe("Pay, Yes: 100% (1)"));
      expect((document.activeElement as HTMLElement).title).toBe("Equipment, Yes: 100% (1)");
      expect(container.querySelector(".sa-heatmap__grid").scrollLeft).toBe(30);
    });

    test("only cells that filter are buttons", async () => {
      await render({ name: "m", type: "heatmap" });
      expect(getValues().map(value => value.tagName)).toStrictEqual(["BUTTON", "BUTTON", "BUTTON", "BUTTON", "SPAN", "BUTTON"]);
      container.innerHTML = "";
      await render({ name: "m", type: "heatmap" }, { allowSelection: false });
      expect(container.querySelector("tbody button")).toBeNull();
      container.innerHTML = "";
      await render(pivot);
      expect(container.querySelector("tbody button")).toBeNull();
    });

    test("no answers", async () => {
      await render({ name: "m", type: "heatmap" }, { data: [{}] });
      expect(getTexts(".sa-no-result")).toStrictEqual(["There are no results yet"]);
      container.innerHTML = "";
      await render(averagePivot, { data: [{}] });
      expect(getTexts(".sa-no-result")).toStrictEqual(["There are no results yet"]);
    });

    test.each<[string, any]>([
      ["sums", { series: [{ seriesField: "age", aggregation: "sum" }] }],
      ["counts of numbers", { series: [{ seriesField: "age" }] }],
      ["no series", {}]
    ])("no answers: %s", async (_name, visualizer) => {
      const item = { ...pivot, visualizer: { categoryField: "department", ...visualizer } };
      const responses = { data: [[0]], values: ["s"], series: ["age"], seriesIndexes: [0], aggregations: [visualizer.series?.[0].aggregation || "count"] };
      for(const source of [[], () => Promise.resolve(responses)]) {
        container.innerHTML = "";
        await render(item, { data: source });
        expect(getTexts(".sa-no-result")).toStrictEqual(["There are no results yet"]);
      }
    });

    test("sums of 0 are results", async () => {
      await render({ ...pivot, visualizer: { categoryField: "department", series: [{ seriesField: "age", aggregation: "sum" }] } }, { data: [{ department: "s", age: 0 }] });
      expect(getTexts("tbody td")).toStrictEqual(["0", "0", "0"]);
    });

    test("averages of 0 are results", async () => {
      await render({ ...pivot, visualizer: { categoryField: "department", series: [{ seriesField: "age", aggregation: "avg" }] } }, { data: [{ department: "s", age: 0 }] });
      expect(getTexts("tbody td")).toStrictEqual(["0", "\u2013", "\u2013"]);
    });

    test("titles are displayed as text", async () => {
      const title = "<img src=x onerror=alert(1)>";
      await render({ name: "m", type: "heatmap" }, {}, [{ ...elements[0], rows: [{ value: "pay", text: title }] }]);
      expect(getTexts("tbody th")).toStrictEqual([title]);
      expect(container.querySelector("img")).toBeNull();
    });

    test("server data in a different order", async () => {
      const result = { data: [[1, 3], [2, 1]], values: ["y", "n"], series: ["tools", "pay"] };
      await render({ name: "m", type: "heatmap", visualizer: { cellValue: "count" } }, { data: () => Promise.resolve(result) });
      expect(getTexts("tbody td")).toStrictEqual(["1", "0", "2", "3", "0", "1"]);
    });
  });
});
