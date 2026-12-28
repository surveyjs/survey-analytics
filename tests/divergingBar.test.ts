import { SurveyModel } from "survey-core";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";
import { Dashboard } from "../src/dashboard";
import { getDivergingRows, getScale } from "../src/divergingBar";
import { PostponeHelper, VisualizerBase } from "../src/visualizerBase";
export * from "../src/histogram";
export * from "../src/matrix";
export * from "../src/number";
export * from "../src/selectBase";

const agreement = ["SD", "D", "N", "A", "SA"];
const describeScale = (values: Array<any>, options = {}) => getScale(values, options).map(({ index, group }) => values[index] + ":" + group);

describe("Scale", () => {
  test("goes from negative to positive in the survey order by default", () => {
    expect(describeScale(agreement)).toStrictEqual(["SD:negative", "D:negative", "N:neutral", "A:positive", "SA:positive"]);
    expect(describeScale([1, 2, 3, 4])).toStrictEqual(["1:negative", "2:negative", "3:positive", "4:positive"]);
    expect(describeScale(["only"])).toStrictEqual(["only:neutral"]);
  });

  test("a reversed scale needs only one option", () => {
    const reversed = agreement.slice().reverse();
    const expected = ["SD:negative", "D:negative", "N:neutral", "A:positive", "SA:positive"];
    expect(describeScale(reversed, { positiveValues: ["SA", "A"] })).toStrictEqual(expected);
    expect(describeScale(reversed, { negativeValues: ["SD", "D"] })).toStrictEqual(expected);
  });

  test("both options", () => {
    const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const groups = getScale(values, { positiveValues: [9, 10], negativeValues: [0, 1, 2, 3, 4, 5, 6] }).map(({ group }) => group);
    expect(groups).toStrictEqual([...Array(7).fill("negative"), "neutral", "neutral", "positive", "positive"]);
  });

  test("values are compared as text", () => {
    expect(describeScale([1, 2, 3, 4, 5], { positiveValues: ["4", "5"] })).toStrictEqual(["1:negative", "2:negative", "3:neutral", "4:positive", "5:positive"]);
  });

  test("notApplicableValues don't move the middle", () => {
    const expected = ["SD:negative", "D:negative", "N:neutral", "A:positive", "SA:positive"];
    expect(describeScale([...agreement, "N/A"], { notApplicableValues: ["N/A"] })).toStrictEqual(expected);
    expect(describeScale(["N/A", ...agreement], { notApplicableValues: ["N/A"] })).toStrictEqual(expected);
  });

  test("outer answers are stronger", () => {
    expect(getScale(agreement, {}).map(({ strength }) => strength)).toStrictEqual([1, 0.5, 1, 0.5, 1]);
  });
});

describe("Rows", () => {
  test("shares and the net score", () => {
    const [row] = getDivergingRows([[5, 10, 15, 40, 30]], agreement, {});
    expect(row).toMatchObject({ index: 0, total: 100, positive: 70, net: 55, notApplicable: 0, counts: [5, 10, 15, 40, 30], percents: [5, 10, 15, 40, 30] });
    expect(getDivergingRows([[5, 10, 15, 40, 30, 20]], [...agreement, "N/A"], { notApplicableValues: ["N/A"] })[0])
      .toMatchObject({ total: 100, positive: 70, net: 55, notApplicable: 20 });
  });

  test("the net score is the difference of displayed shares", () => {
    // 66.67% and 33.33%
    expect(getDivergingRows([[1, 2]], ["no", "yes"], {})[0]).toMatchObject({ positive: 67, net: 34 });
  });

  test("a statement without answers", () => {
    expect(getDivergingRows([[0, 0]], ["no", "yes"], {})[0]).toMatchObject({ total: 0, percents: [0, 0], positive: 0, net: 0 });
  });

  test("sorting", () => {
    const counts = [[1, 1], [0, 0], [0, 2], [1, 1], [2, 0]];
    const getOrder = (sortStatements?: any) => getDivergingRows(counts, ["no", "yes"], { sortStatements }).map(({ index }) => index);
    expect(getOrder()).toStrictEqual([0, 1, 2, 3, 4]);
    expect(getOrder("bestFirst")).toStrictEqual([2, 0, 3, 4, 1]);
    expect(getOrder("worstFirst")).toStrictEqual([4, 0, 3, 2, 1]);
  });
});

describe("Chart", () => {
  const adapterType = VisualizerBase.chartAdapterType;
  const postponeFunction = PostponeHelper.postponeFunction;
  let container: HTMLElement;
  let dashboard: Dashboard;

  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() { } unobserve() { } disconnect() { } });
    VisualizerBase.chartAdapterType = ChartJsAdapter;
    PostponeHelper.postponeFunction = fn => fn();
    container = document.createElement("div");
    document.body.appendChild(container);
  });
  afterEach(() => {
    dashboard?.destroy();
    dashboard = undefined;
    vi.unstubAllGlobals();
    VisualizerBase.chartAdapterType = adapterType;
    PostponeHelper.postponeFunction = postponeFunction;
    container.remove();
  });

  const matrix = {
    type: "matrix", name: "m",
    columns: [{ value: "d", text: "Disagree" }, { value: "n", text: "Neutral" }, { value: "a", text: "Agree" }, { value: "na", text: "N/A" }],
    rows: [{ value: "easy", text: "Easy to use" }, { value: "fast", text: "Fast support" }]
  };
  const rating = { type: "rating", name: "r" };
  // Easy: 1 disagree, 2 neutral, 7 agree. Fast: 6 disagree, 2 neutral, 2 agree, 1 N/A
  const data: Array<any> = [
    ...["d", "n", "n", "a", "a", "a", "a", "a", "a", "a"].map((easy, i) => ({ m: { easy, fast: "ddddddnnaa"[i] }, r: 1 + i % 5 })),
    { m: { fast: "na" } }
  ];
  const notApplicableValues = ["na"];

  function create(item: any, options: any = {}, elements: Array<any> = [matrix, rating]): Dashboard {
    const survey = new SurveyModel({ elements });
    dashboard = new Dashboard({ questions: survey.getAllQuestions(), data, items: [item], ...options });
    return dashboard;
  }
  async function render(item: any, options: any = {}, elements?: Array<any>): Promise<void> {
    create(item, options, elements).render(container);
    await vi.waitFor(() => expect(container.querySelector(".sa-diverging-bar, .sa-no-result")).toBeTruthy(), 10000);
  }
  const getVisualizer = (): any => dashboard.items[0].visualizer;
  const getTexts = (selector: string) => Array.from(container.querySelectorAll(selector)).map(el => el.textContent);
  const getParts = () => Array.from(container.querySelectorAll<HTMLElement>(".sa-diverging-bar__part"));

  describe("Type", () => {
    test("isn't offered by default", () => {
      ["m", "r"].forEach(name => {
        const item = create({ name }).items[0];
        expect(item.availableTypes).not.toContain("divergingbar");
        expect(getVisualizer().chartTypes).not.toContain("divergingbar");
      });
    });

    test.each(["m", "r"])("is enough to display the chart: %s", (name) => {
      const item = create({ name, type: "divergingbar" }).items[0];
      expect(item.type).toBe("divergingbar");
      expect(getVisualizer().chartType).toBe("divergingbar");
      const visualizers = (item as any).visualizerInstance.getVisualizers?.() || [getVisualizer()];
      const menu = [].concat(...visualizers.map((visualizer: any) => visualizer.chartTypes));
      expect(menu.filter(type => type === "divergingbar").length).toBe(1);
      expect(menu).toContain("bar");
    });

    test("can be selected if it is available", async () => {
      create({ name: "m", availableTypes: ["bar", "divergingbar"] }).render(container);
      const item = dashboard.items[0];
      expect(item.availableTypes).toStrictEqual(["bar", "divergingbar"]);
      await vi.waitFor(() => expect(container.querySelectorAll("canvas").length).toBe(1), 10000);
      item.type = "divergingbar";
      await vi.waitFor(() => expect(container.querySelectorAll("table").length).toBe(1), 10000);
      expect(container.querySelectorAll("canvas").length).toBe(0);
      item.type = "bar";
      await vi.waitFor(() => expect(container.querySelectorAll("canvas").length).toBe(1), 10000);
      expect(container.querySelectorAll("table").length).toBe(0);
    }, 30000);

    test("is saved in the state", () => {
      const item = { name: "m", availableTypes: ["bar", "divergingbar"] };
      create(item).items[0].type = "divergingbar";
      const state = JSON.parse(JSON.stringify(dashboard.getState()));
      create(item).state = state;
      expect(getVisualizer().chartType).toBe("divergingbar");
    });

    test("can be allowed at run time", () => {
      ["m", "r"].forEach(name => {
        const item = create({ name }).items[0];
        item.availableTypes = ["bar", "divergingbar"];
        item.type = "divergingbar";
        expect(getVisualizer().chartType).toBe("divergingbar");
      });
    });

    test("doesn't throw without a question", () => {
      expect(() => new Dashboard({ data, items: [{ name: "r", type: "divergingbar" }] })).not.toThrow();
    });
  });

  test("the table", async () => {
    await render({ name: "m", type: "divergingbar", visualizer: { notApplicableValues } });
    expect(getTexts("thead th")).toStrictEqual(["Statement", "", "Positive", "Net score", "N/A"]);
    expect(getTexts("tbody th[scope=row]")).toStrictEqual(["Easy to use", "Fast support"]);
    expect(getTexts("tbody .sa-diverging-bar__number")).toStrictEqual(["70%", "+60", "0", "20%", "-40", "1"]);
    expect(getTexts(".sa-diverging-bar__legend li")).toStrictEqual(["Disagree", "Neutral", "Agree"]);
  });

  test("columns are optional", async () => {
    await render({ name: "m", type: "divergingbar", visualizer: { showNetScore: false } });
    expect(getTexts("thead th")).toStrictEqual(["Statement", "", "Positive"]);
  });

  test("all bars share one scale and a center line", async () => {
    await render({ name: "m", type: "divergingbar", visualizer: { notApplicableValues } });
    // Left sides: 10 + 20 / 2 = 20 and 60 + 20 / 2 = 70. Right sides: 80 and 30. The whole width is 70 + 80 = 150
    const bars = Array.from(container.querySelectorAll<HTMLElement>(".sa-diverging-bar__bar"));
    const getWidths = (bar: HTMLElement) => Array.from(bar.querySelectorAll<HTMLElement>(".sa-diverging-bar__part")).map(part => parseFloat(part.style.width) * 1.5);
    const starts = bars.map(bar => parseFloat((bar.firstElementChild as HTMLElement).style.width) * 1.5);
    expect(getWidths(bars[0]).map(Math.round)).toStrictEqual([10, 20, 70]);
    expect(getWidths(bars[1]).map(Math.round)).toStrictEqual([60, 20, 20]);
    expect(starts.map(Math.round)).toStrictEqual([50, 0]);
  });

  test("parts are buttons with names, and small parts have no text", async () => {
    const answers = [...Array(96).fill("a"), ...Array(4).fill("d")].map(easy => ({ m: { easy } }));
    await render({ name: "m", type: "divergingbar" }, { data: answers });
    expect(getParts().map(part => [part.tagName, part.getAttribute("aria-label"), part.textContent])).toStrictEqual([
      ["BUTTON", "Easy to use, Disagree: 4% (4)", "4%"],
      ["BUTTON", "Easy to use, Agree: 96% (96)", "96%"]
    ]);
  });

  test("a click on a matrix filters the dashboard", async () => {
    await render({ name: "m", type: "divergingbar" });
    getParts().find(part => part.title.startsWith("Fast support, Agree")).click();
    expect((dashboard as any).dataProvider.getFilters()).toStrictEqual([{ field: "m", type: "=", value: { fast: "a" } }]);
    await vi.waitFor(() => expect(getParts().map(part => part.title)).toStrictEqual(["Easy to use, Agree: 100% (2)", "Fast support, Agree: 100% (2)"]));
    dashboard.resetFilter();
    await vi.waitFor(() => expect(getParts().length).toBe(7));
  });

  test("the keyboard focus stays on the selected part", async () => {
    await render({ name: "m", type: "divergingbar" });
    const part = getParts().find(part => part.title.startsWith("Fast support, Agree"));
    part.focus();
    part.click();
    await vi.waitFor(() => expect(getParts().length).toBe(2));
    expect((document.activeElement as HTMLElement).title).toBe("Fast support, Agree: 100% (2)");
  });

  test("a rating is one bar without a title", async () => {
    await render({ name: "r", type: "divergingbar" });
    expect(getTexts("thead th")).toStrictEqual(["", "Positive", "Net score"]);
    expect(getTexts("tbody .sa-diverging-bar__number")).toStrictEqual(["40%", "0"]);
    getParts().find(part => part.title.startsWith("4:")).click();
    expect((dashboard as any).dataProvider.getFilters()).toStrictEqual([{ field: "r", type: "=", value: 4 }]);
  });

  test("parts aren't buttons if users can't filter", async () => {
    await render({ name: "m", type: "divergingbar" }, { allowSelection: false });
    expect(getParts()[0].tagName).toBe("SPAN");
    expect(getParts()[0].title).toBe("Easy to use, Disagree: 10% (1)");
  });

  test("no answers", async () => {
    await render({ name: "m", type: "divergingbar" }, { data: [{}] });
    expect(getTexts(".sa-no-result")).toStrictEqual(["There are no results yet"]);
  });

  test("titles are displayed as text", async () => {
    const title = "<img src=x onerror=alert(1)>";
    await render({ name: "m", type: "divergingbar" }, {}, [{ ...matrix, rows: [{ value: "easy", text: title }] }]);
    expect(getTexts("tbody th")).toStrictEqual([title]);
    expect(container.querySelector("img")).toBeNull();
  });

  test("server data in a different order", async () => {
    const result = { data: [[2, 6], [7, 1]], values: ["a", "d"], series: ["fast", "easy"] };
    await render({ name: "m", type: "divergingbar" }, { data: () => Promise.resolve(result) });
    expect(getParts().map(part => part.title)).toStrictEqual([
      "Easy to use, Disagree: 13% (1)", "Easy to use, Agree: 88% (7)", "Fast support, Disagree: 75% (6)", "Fast support, Agree: 25% (2)"
    ]);
  });

  test("the built-in None choice can be not applicable", async () => {
    const question = { type: "radiogroup", name: "q", choices: ["no", "yes"], showNoneItem: true };
    const answers = ["yes", "yes", "no", "none", "none"].map(q => ({ q }));
    await render({ name: "q", type: "divergingbar", visualizer: { notApplicableValues: ["none"] } }, { data: answers }, [question]);
    expect(getTexts("tbody .sa-diverging-bar__number")).toStrictEqual(["67%", "+34", "2"]);
    expect(getTexts(".sa-diverging-bar__legend li")).toStrictEqual(["no", "yes"]);
  });

  test("a statement without answers has no numbers", async () => {
    await render({ name: "m", type: "divergingbar" }, { data: [{ m: { easy: "a" } }] });
    expect(getTexts("tbody .sa-diverging-bar__number")).toStrictEqual(["100%", "+100", "\u2013", "\u2013"]);
  });
});
