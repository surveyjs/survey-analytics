import { QuestionCommentModel, QuestionDropdownModel, QuestionRatingModel, QuestionTextModel, SurveyModel } from "survey-core";
import { VisualizerBase } from "../src/visualizerBase";
import { SelectBase } from "../src/selectBase";
import { Text } from "../src/text";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";
import { BooleanModel } from "../src/boolean";
import { Matrix } from "../src/matrix";
import { PivotModel } from "../src/pivot";
import { HistogramModel } from "../src/histogram";
import { NpsVisualizer } from "../src/nps";
import { transformers } from "../src/mongo/result-transformers";

const oldData: any = { data: [[1]], values: ["old"] };
const newData: any = { data: [[2]], values: ["new"] };
const errorSelector = ".sa-visualizer__error";
const wait = () => new Promise(resolve => setTimeout(resolve, 20));

describe("getCalculatedValues with server-side data", () => {
  function createWithPendingRequests() {
    const requests: Array<{ resolve: (data: any) => void, reject: () => void }> = [];
    const dataFn: any = () => new Promise((resolve, reject) => requests.push({ resolve, reject }));
    return { requests, visualizer: new VisualizerBase(new QuestionTextModel("q"), dataFn) };
  }

  test("an outdated answer doesn't replace a newer one", async () => {
    const { requests, visualizer } = createWithPendingRequests();
    const first = visualizer.getCalculatedValues();
    visualizer["dataProvider"].setFilter("q", "a");
    const second = visualizer.getCalculatedValues();
    requests[1].resolve(newData);
    await second;
    requests[0].resolve(oldData);
    expect(await first).toStrictEqual(newData);
    expect(await visualizer.getCalculatedValues()).toStrictEqual(newData);
  });

  test("an outdated failure is ignored", async () => {
    const { requests, visualizer } = createWithPendingRequests();
    const first = visualizer.getCalculatedValues();
    visualizer["dataProvider"].setFilter("q", "a");
    visualizer.getCalculatedValues();
    requests[0].reject();
    requests[1].resolve(newData);
    expect(await first).toStrictEqual(newData);
  });

  test("an answer that arrives after a filter change is requested again", async () => {
    const { requests, visualizer } = createWithPendingRequests();
    const first = visualizer.getCalculatedValues();
    visualizer["dataProvider"].setFilter("q", "a");
    requests[0].resolve(oldData);
    await wait();
    requests[1].resolve(newData);
    expect(await first).toStrictEqual(newData);
  });

  test("a loaded result doesn't cause another request", async () => {
    const { requests, visualizer } = createWithPendingRequests();
    const first = visualizer.getCalculatedValues();
    requests[0].resolve(newData);
    await first;
    expect(await visualizer.getCalculatedValues()).toStrictEqual(newData);
    expect(requests.length).toBe(1);
  });
});

describe("Loading errors", () => {
  const adapterType = VisualizerBase.chartAdapterType;
  beforeAll(() => { VisualizerBase.chartAdapterType = ChartJsAdapter; });
  afterAll(() => { VisualizerBase.chartAdapterType = adapterType; });

  const dropdown = new QuestionDropdownModel("q");
  dropdown.choices = ["new"];

  test.each<[string, (dataFn: any) => VisualizerBase]>([
    ["redrawn content", dataFn => new Text(new QuestionCommentModel("q"), dataFn)],
    ["chart updated in place", dataFn => new SelectBase(dropdown, dataFn)],
  ])("a message replaces outdated content until data is loaded: %s", async (_name, create) => {
    let fail = false;
    const visualizer = create(() => fail ? Promise.reject(new Error("no connection")) : Promise.resolve(newData));
    const container = document.createElement("div");
    visualizer.render(container);
    await wait();
    expect(container.querySelector(errorSelector)).toBeNull();

    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    fail = true;
    visualizer["dataProvider"].setFilter("other", "a");
    await wait();
    const errors = container.querySelectorAll(errorSelector);
    expect(errors.length).toBe(1);
    expect(errors[0].textContent).toBe("Couldn't load the data. Please try again.");
    expect(errors[0].getAttribute("role")).toBe("alert");
    expect(visualizer["contentContainer"].children.length).toBe(1);

    expect(consoleError).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();

    fail = false;
    visualizer["dataProvider"].setFilter("other", "b");
    await wait();
    expect(container.querySelector(errorSelector)).toBeNull();
    expect(visualizer["contentContainer"].children.length).toBe(1);
  });
});

describe("labels of server-side data", () => {
  const survey = new SurveyModel({
    elements: [
      { type: "radiogroup", name: "choice", choices: ["a", "b", "c"], showOtherItem: true },
      { type: "dropdown", name: "region", choices: ["north", "south"] },
      { type: "boolean", name: "bool" },
      { type: "matrix", name: "matrix", columns: [1, 2, 3], rows: ["r1", "r2"] }
    ]
  });
  const question = (name: string) => survey.getQuestionByName(name);
  const serverData = (result: any): any => () => Promise.resolve(result);

  async function expectSameAnswers(Visualizer: any, name: string, result: any, responses: Array<any>) {
    const fromServer = await new Visualizer(question(name), serverData(result)).getAnswersData();
    const inMemory = await new Visualizer(question(name), responses).getAnswersData();
    expect(fromServer).toStrictEqual(inMemory);
  }

  test("counts are matched to choices by value", async () => {
    await expectSameAnswers(SelectBase, "choice",
      transformers.radiogroup([{ _id: "a", count: 1 }, { _id: "c", count: 2 }]),
      [{ choice: "a" }, { choice: "c" }, { choice: "c" }]);
  });

  test("Yes and No aren't swapped", async () => {
    await expectSameAnswers(BooleanModel, "bool",
      transformers.boolean([{ _id: false, count: 1 }, { _id: true, count: 3 }]),
      [{ bool: false }, { bool: true }, { bool: true }, { bool: true }]);
  });

  test("matrix counts are matched to rows and columns", async () => {
    await expectSameAnswers(Matrix, "matrix",
      transformers.matrix([{ _id: { series: "r2", value: 2 }, count: 2 }]),
      [{ matrix: { r2: 2 } }, { matrix: { r2: 2 } }]);
  });

  test("an empty result gives zeros", async () => {
    await expectSameAnswers(SelectBase, "choice", transformers.radiogroup([]), []);
    await expectSameAnswers(Matrix, "matrix", transformers.matrix([]), []);
  });

  test("answers that aren't in the choices are skipped", async () => {
    await expectSameAnswers(SelectBase, "choice",
      transformers.radiogroup([{ _id: "a", count: 1 }, { _id: "removed", count: 5 }]), [{ choice: "a" }]);
  });

  test("a pivot chart matches categories and series", async () => {
    const create = (data: any) => {
      const pivot = new PivotModel([question("choice"), question("region")], data);
      pivot.setAxisQuestions("choice", "region");
      return pivot;
    };
    const result = transformers.pivot([{ _id: { series: "south", value: "c" }, count: 1 }]);
    expect((await create(serverData(result)).getAnswersData()).datasets)
      .toStrictEqual((await create([{ choice: "c", region: "south" }]).getAnswersData()).datasets);
  });

  test("pivot series with the same values keep their order", async () => {
    const twins = new SurveyModel({
      elements: ["x", "y1", "y2"].map(name => ({ type: "dropdown", name, choices: ["Yes", "No"] }))
    }).getAllQuestions();
    const create = (data: any) => {
      const pivot = new PivotModel(twins, data);
      pivot.setAxisQuestions("x", "y1", "y2");
      return pivot;
    };
    const inMemory = create([{ x: "Yes", y1: "Yes", y2: "No" }, { x: "No", y1: "No", y2: "No" }]);
    const result = await inMemory.getCalculatedValues();
    expect((await create(serverData(result)).getAnswersData()).datasets).toStrictEqual((await inMemory.getAnswersData()).datasets);
  });

  test("running totals don't grow when a chart is redrawn", async () => {
    const histogram = new HistogramModel(new QuestionRatingModel("score"), serverData({ data: [[1, 2]], values: ["1", "2"] }));
    histogram.showRunningTotals = true;
    expect((await histogram.getCalculatedValues()).data).toStrictEqual([[1, 3, 3, 3, 3]]);
    expect((await histogram.getCalculatedValues()).data).toStrictEqual([[1, 3, 3, 3, 3]]);
  });

  test("data keeps its order if values are missing or unknown", async () => {
    const getDatasets = async (Visualizer: any, name: string, result: any) =>
      (await new Visualizer(question(name), serverData(result)).getAnswersData()).datasets;
    expect(await getDatasets(SelectBase, "choice", { data: [[4, 3, 2, 1]] })).toStrictEqual([[4, 3, 2, 1]]);
    expect(await getDatasets(SelectBase, "choice", { data: [[4, 3, 2, 1]], values: ["Text 1", "Text 2", "Text 3", "Text 4"] })).toStrictEqual([[4, 3, 2, 1]]);
  });
});

describe("errors that aren't loading errors", () => {
  const data: any = () => Promise.resolve({ data: [[1]], values: ["a"] });

  test("a failed onAfterRender handler doesn't remove the chart", async () => {
    const visualizer = new VisualizerBase(new QuestionTextModel("q"), data);
    const container = document.createElement("div");
    const failure = new Error("Application error");
    visualizer["contentContainer"] = container;
    visualizer["afterRender"] = () => { throw failure; };
    const errors: Array<any> = [];
    const onError = (error: any) => errors.push(error);
    process.on("unhandledRejection", onError);
    visualizer["renderContent"](container);
    await wait();
    process.off("unhandledRejection", onError);
    expect(container.querySelector(errorSelector)).toBeNull();
    expect(errors).toStrictEqual([failure]);
  });

  test("a failure after a chart is destroyed is only logged", () => {
    const visualizer = new VisualizerBase(new QuestionTextModel("q"), data);
    const log = vi.spyOn(console, "error").mockImplementation(() => { });
    expect(() => visualizer["handleLoadingError"](undefined, new Error("Late"))).not.toThrow();
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

describe("histogram and NPS with data from a custom server", () => {
  const load = (result: any): any => () => Promise.resolve(result);
  const amount: any = new QuestionTextModel("amount");
  amount.inputType = "number";

  test("custom interval labels keep their order", async () => {
    const intervals = [{ start: 0, end: 18, label: "1" }, { start: 18, end: 99, label: "2" }];
    const histogram = new HistogramModel(amount, load({ data: [[3, 4]], values: ["1", "2"] }), { intervals });
    expect((await histogram.getCalculatedValues()).data).toStrictEqual([[3, 4]]);
  });

  test("values that aren't numbers keep their order", async () => {
    const histogram = new HistogramModel(new QuestionRatingModel("score"), load({ data: [[1, 2, 3, 4, 5]], values: ["a", "b", "c", "d", "e"] }));
    expect((await histogram.getCalculatedValues()).data).toStrictEqual([[1, 2, 3, 4, 5]]);
  });

  test("answers outside custom intervals aren't counted", async () => {
    const intervals = [{ start: 18, end: 30, label: "18-30" }, { start: 30, end: 99, label: "30+" }];
    const histogram = new HistogramModel(amount, load({ data: [[7]], values: ["10"] }), { intervals });
    expect((await histogram.getCalculatedValues()).data).toStrictEqual([[0, 0]]);
  });

  test("a histogram without answers is empty", async () => {
    const histogram = new HistogramModel(amount, load({ data: [[]], values: [] }));
    expect((await histogram.getAnswersData()).datasets).toStrictEqual([[]]);
  });

  test("labels are available before data is loaded", () => {
    const histogram = new HistogramModel(amount, load({ data: [[1]], values: ["1"] }));
    expect(histogram.getLabels()).toStrictEqual([]);
  });

  test("missing counts are zeros, and counts can be text", async () => {
    const result = { data: [["5", null, "7"]], values: [3, 5, 10] };
    const rating = new QuestionRatingModel("score");
    const intervals = [{ start: 0, end: 6, label: "low" }, { start: 6, end: 11, label: "high" }];
    expect((await new HistogramModel(rating, load(result), { intervals }).getCalculatedValues()).data).toStrictEqual([[5, 7]]);
    expect((await new NpsVisualizer(rating, load(result)).getCalculatedValues()).data).toStrictEqual([[5, 0, 7, 12]]);
  });

  test("an answer that looks like an interval label is still an answer", async () => {
    const intervals = [{ start: 0, end: 5, label: "5" }, { start: 5, end: 11, label: "10" }];
    const histogram = new HistogramModel(amount, load({ data: [[3]], values: ["10"] }), { intervals });
    expect((await histogram.getCalculatedValues()).data).toStrictEqual([[0, 3]]);
  });

  test("ready NPS groups are displayed as is", async () => {
    const groups = { data: [[1, 2, 3, 6]], values: ["detractors", "passive", "promoters", "total"] };
    expect(await new NpsVisualizer(new QuestionRatingModel("score"), load(groups)).getCalculatedValues()).toStrictEqual(groups);
  });
});

describe("the layout is updated after server data is displayed", () => {
  const create = (softUpdate: boolean, dataFn: any) => {
    const visualizer = new VisualizerBase(new QuestionTextModel("q"), dataFn);
    const log: Array<string> = [];
    visualizer["contentContainer"] = document.createElement("div");
    visualizer["isSupportSoftUpdateContent"] = () => softUpdate;
    const draw = () => visualizer.getCalculatedValues().then(() => { log.push("drawn"); });
    visualizer["softUpdateContent"] = draw;
    visualizer["renderContentAsync"] = (container: any) => draw().then(() => container);
    visualizer.onUpdate = () => log.push("layout");
    return { visualizer, log };
  };

  test.each([["updated in place", true], ["redrawn", false]])("chart %s", async (_name, softUpdate) => {
    const { visualizer, log } = create(softUpdate, () => Promise.resolve(newData));
    visualizer.updateContent();
    await wait();
    expect(log).toStrictEqual(["drawn", "layout"]);
  });

  test.each([["updated in place", true], ["redrawn", false]])("loading error in a chart %s", async (_name, softUpdate) => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => { });
    const { visualizer, log } = create(softUpdate, () => Promise.reject(new Error("Failed")));
    visualizer.updateContent();
    await wait();
    expect(log).toStrictEqual(["layout"]);
    consoleError.mockRestore();
  });
});
