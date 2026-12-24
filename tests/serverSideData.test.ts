import { QuestionCommentModel, QuestionDropdownModel, QuestionTextModel } from "survey-core";
import { VisualizerBase } from "../src/visualizerBase";
import { SelectBase } from "../src/selectBase";
import { Text } from "../src/text";
import { ChartJsAdapter } from "../src/chartjs/chart-adapter";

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
