import { ComponentCollection, SurveyModel } from "survey-core";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";
import { Dashboard } from "../src/dashboard";
import { localization } from "../src/localizationManager";
import { PivotModel } from "../src/pivot";
import { countAnswered } from "../src/sampleSize";
import { VisualizationPanel } from "../src/visualizationPanel";
import { PostponeHelper, VisualizerBase } from "../src/visualizerBase";
export * from "../src/boolean";
export * from "../src/card";
export * from "../src/histogram";
export * from "../src/number";
export * from "../src/pivot";
export * from "../src/selectBase";
export * from "../src/text";
export * from "../src/visualizationComposite";
export * from "../src/visualizationMatrixDropdown";
export * from "../src/visualizationMatrixDynamic";
export * from "../src/visualizationPanelDynamic";

describe("countAnswered", () => {
  test("counts people, not selected answers, and ignores empty values", () => {
    const values = [["a", "b"], "a", 0, false, "", [], {}, null, undefined];
    expect(countAnswered(values.map(q => ({ q })), ["q"])).toBe(4);
    expect(countAnswered([{}], ["q"])).toBe(0);
  });

  test("counts a person once in panels, matrices, and composite questions", () => {
    const responses = [
      { p: [{ q: 1 }, { q: 2 }] },
      { p: [{ other: 1 }, { q: 3 }] },
      { p: [{ other: 1 }] },
      { p: { q: 4 } },
      { p: [] },
      {}
    ];
    expect(countAnswered(responses, ["q"], "p")).toBe(3);
  });

  test("skips empty responses, panels, and rows", () => {
    expect(countAnswered([null, { p: null }, { p: [null, { q: 1 }] }], ["q"], "p")).toBe(1);
    expect(countAnswered([null, { q: 1 }], ["q"])).toBe(1);
  });

  test("counts a person who answered any of several columns", () => {
    expect(countAnswered([{ m: [{ b: 1 }] }, { m: [{ c: 1 }] }], ["a", "b"], "m")).toBe(1);
  });
});

describe("Sample size line", () => {
  const adapterType = VisualizerBase.chartAdapterType;
  const postponeFunction = PostponeHelper.postponeFunction;
  let container: HTMLElement;

  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() { } unobserve() { } disconnect() { } });
    VisualizerBase.chartAdapterType = ChartJsAdapter;
    PostponeHelper.postponeFunction = fn => fn();
    container = document.createElement("div");
    document.body.appendChild(container);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    VisualizerBase.chartAdapterType = adapterType;
    PostponeHelper.postponeFunction = postponeFunction;
    container.remove();
  });

  function render(elements: Array<any>, data: any, options: any = {}): Dashboard {
    const survey = new SurveyModel({ elements });
    const dashboard = new Dashboard({ questions: survey.getAllQuestions(), data, showSampleSize: true, ...options });
    dashboard.render(container);
    return dashboard;
  }
  const getLines = () => Array.from(container.querySelectorAll(".sa-visualizer__sample-size")).map(el => el.firstElementChild?.textContent ?? "");
  const getBadges = () => Array.from(container.querySelectorAll(".sa-visualizer__sample-size-badge")).map(el => el.textContent);
  // The first responses have an answer to q1
  const createData = (total: number, answered: number) => Array.from({ length: total }, (_, i) => i < answered ? { q1: "a" } : {});

  const q1 = { type: "radiogroup", name: "q1", choices: ["a", "b"] };
  const q2 = { type: "radiogroup", name: "q2", choices: ["x", "y", "z"] };

  test("there is no line by default", () => {
    render([q1], createData(3, 2), { showSampleSize: undefined });
    expect(getLines()).toStrictEqual([]);
    expect(getBadges()).toStrictEqual([]);
  });

  test("the badge follows the count above the toolbar", () => {
    render([q1], createData(3, 2));
    const line = container.querySelector(".sa-visualizer__sample-size");
    expect(line.nextElementSibling.classList.contains("sa-visualizer__toolbar")).toBe(true);
    const badge = line.querySelector(".sa-visualizer__sample-size-badge");
    expect(badge.previousElementSibling.textContent).toBe("2 of 3 people answered");
  });

  test("the line follows filters", () => {
    const unanswered = [0, 1, 20, 21, 22];
    const data = Array.from({ length: 40 }, (_, i) => ({ q2: i < 11 ? "x" : "y", ...(unanswered.indexOf(i) === -1 ? { q1: "a" } : {}) }));
    const dashboard = render([q1, q2], data);
    expect(getLines()[0]).toBe("35 of 40 people answered");
    dashboard.setFilter("q2", "x");
    expect(getLines()[0]).toBe("9 of 11 people answered");
    expect(getBadges()[0]).toBe("Fewer than 30 answers. Interpret results with caution.");
    dashboard.setFilter("q2", "z");
    expect(getLines()[0]).toBe("");
    expect(getBadges()).toStrictEqual([]);
    dashboard.resetFilter();
    expect(getLines()[0]).toBe("35 of 40 people answered");
  });

  test.each([
    [40, 30, undefined, false],
    [40, 29, undefined, true],
    [11, 0, undefined, false],
    [40, 29, 0, false],
    [40, 35, 36, true]
  ])("%i responses, %i answers, threshold %s: badge is %s", (total, answered, smallSampleThreshold, expected) => {
    render([q1], createData(total, answered), { smallSampleThreshold });
    expect(getLines()).toStrictEqual([`${answered} of ${total} people answered`]);
    expect(getBadges()).toStrictEqual(expected ? [`Fewer than ${smallSampleThreshold ?? 30} answers. Interpret results with caution.`] : []);
  });

  test("an item overrides the dashboard", () => {
    const data = [{ q1: "a", q2: "x" }, { q1: "a" }];
    const items = (showSampleSize: boolean) => [{ name: "q1", visualizer: { showSampleSize, smallSampleThreshold: 0 } }, "q2"];
    render([q1, q2], data, { items: items(false) });
    expect(getLines()).toStrictEqual(["1 of 2 people answered"]);
    container.innerHTML = "";
    render([q1, q2], data, { items: items(true), showSampleSize: false });
    expect(getLines()).toStrictEqual(["2 of 2 people answered"]);
  });

  test("a question with several chart types has one line", () => {
    const dashboard = render([{ type: "rating", name: "q1" }], [{ q1: 3 }, {}]);
    const wrapper: any = dashboard.visualizers[0];
    const text = "1 of 2 people answered";
    expect(wrapper.getVisualizers().length).toBeGreaterThan(1);
    expect(getLines()).toStrictEqual([text]);
    wrapper.getVisualizers().forEach(visualizer => {
      wrapper.setVisualizer(visualizer.type);
      expect(getLines()).toStrictEqual([text]);
      expect(getBadges()).toStrictEqual(["Fewer than 30 answers. Interpret results with caution."]);
    });
  });

  test("questions in dynamic panels have their own lines", () => {
    render([{ type: "paneldynamic", name: "p", templateElements: [q1, q2] }], [{ p: [{ q1: "a" }, { q1: "b", q2: "x" }] }, { p: [{ q1: "a" }] }, {}]);
    expect(getLines()).toStrictEqual(["2 of 3 people answered", "1 of 3 people answered"]);
  });

  test("columns of a matrix with dropdowns have their own lines", () => {
    const columns = [{ name: "c1", cellType: "dropdown", choices: [1, 2] }, { name: "c2", cellType: "dropdown", choices: [3, 4] }];
    render([{ type: "matrixdropdown", name: "m", columns, rows: ["r1", "r2"] }], [{ m: { r1: { c1: 1 }, r2: { c1: 2, c2: 3 } } }, { m: { r2: { c1: 1 } } }, {}]);
    expect(getLines()).toStrictEqual(["2 of 3 people answered", "1 of 3 people answered"]);
  });

  test("composite questions have a line for each inner question", () => {
    ComponentCollection.Instance.add({ name: "samplesize", elementsJSON: [q1, q2] } as any);
    try {
      // Dashboard doesn't support composite questions
      const questions = new SurveyModel({ elements: [{ type: "samplesize", name: "c" }] }).getAllQuestions();
      const data = [{ c: { q1: "a", q2: "x" } }, { c: { q1: "a" } }, {}];
      new VisualizationPanel(questions, data, { showSampleSize: true } as any).render(container);
      expect(getLines()).toStrictEqual(["2 of 3 people answered", "1 of 3 people answered"]);
    } finally {
      ComponentCollection.Instance.clear();
    }
  });

  test("a pivot chart counts answers to the category question", () => {
    const questions = new SurveyModel({ elements: [q1, q2] }).getAllQuestions();
    const items = [{ name: "pivot", type: "pivot", visualizer: { questions, categoryField: "q1", series: [{ seriesField: "q2" }] } }];
    const dashboard = render([q1, q2], [{ q1: "a", q2: "x" }, { q1: "a" }, {}], { items });
    expect(getLines()).toStrictEqual(["2 of 3 people answered"]);
    (dashboard.items[0].visualizer as any).categoryField = "q2";
    expect(getLines()).toStrictEqual(["1 of 3 people answered"]);
  });

  test("a pivot chart without a valid category has no line", () => {
    const questions = new SurveyModel({ elements: [q1, q2] }).getAllQuestions();
    const pivot = new PivotModel(questions, createData(3, 2), { showSampleSize: true, categoryField: "unknown", renderContent: () => false } as any);
    pivot.showToolbar = false;
    expect(() => pivot.render(container)).not.toThrow();
    expect(getLines()).toStrictEqual([""]);
  });

  test("the line disappears if data is removed", () => {
    const visualizer = new VisualizerBase(new SurveyModel({ elements: [q1] }).getAllQuestions()[0], createData(3, 2), { showSampleSize: true });
    visualizer.render(container);
    expect(getLines()).toStrictEqual(["2 of 3 people answered"]);
    visualizer.updateData(undefined);
    expect(getLines()).toStrictEqual([""]);
  });

  test.each([
    [{ type: "paneldynamic", name: "inner", templateElements: [q1] }, [{ q1: "a" }]],
    [{ type: "matrixdynamic", name: "inner", columns: [{ name: "c", cellType: "dropdown", choices: [1] }], rowCount: 1 }, [{ c: 1 }]],
    [{ type: "matrixdropdown", name: "inner", columns: [{ name: "c", cellType: "dropdown", choices: [1] }], rows: ["r1", "r2"] }, { r1: { c: 1 } }]
  ])("charts two levels deep have no line, because their answers can't be found: %j", (inner, answer) => {
    render([{ type: "paneldynamic", name: "outer", templateElements: [q2, inner] }], [{ outer: [{ q2: "x", inner: answer }] }]);
    expect(getLines()).toStrictEqual(["1 of 1 people answered"]);
  });

  test("the total responses card and comments have no line", () => {
    render([{ ...q1, showCommentArea: true }], [{ q1: "a", "q1-Comment": "text" }, {}], { items: ["responsecount", "q1"] });
    expect(container.querySelector(".sa-visualizer__footer .sa-visualizer__content")).toBeTruthy();
    expect(getLines()).toStrictEqual(["1 of 2 people answered"]);
  });

  test("server data has no line", () => {
    render([q1], () => new Promise(() => {}));
    expect(getLines().join("")).toBe("");
  });

  test("the line is translated", () => {
    const locale = localization.currentLocale;
    localization.locales["test"] = { sampleSize: "{1}: {0}", smallSample: "< {0}" };
    try {
      const dashboard = render([q1], createData(3, 2));
      dashboard.locale = "test";
      expect(getLines()).toStrictEqual(["3: 2"]);
      expect(getBadges()).toStrictEqual(["< 30"]);
    } finally {
      localization.currentLocale = locale;
      delete localization.locales["test"];
    }
  });
});
