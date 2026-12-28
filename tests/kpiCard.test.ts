import { CardVisualizer, CardVisualizerWidget, ResponseCountVisualizer } from "../src/card";
import { Dashboard } from "../src/dashboard";
import { PostponeHelper } from "../src/visualizerBase";
export * from "../src/card";
export * from "../src/number";
export * from "../src/selectBase";

const november: any = [new Date(2026, 10, 1), new Date(2026, 10, 30)];
const inOctober = (q: any, other: any = {}) => ({ date: "2026-10-15T12:00:00", q, ...other });
const inNovember = (q: any, other: any = {}) => ({ date: "2026-11-15T12:00:00", q, ...other });

function createDashboard(data: any, visualizer: any = {}, options: any = {}, type = "card"): Dashboard {
  return new Dashboard({
    data, dateFieldName: "date", dateRange: november,
    items: [{ name: "q", type, visualizer: { compareWith: "previousPeriod", ...visualizer } }],
    ...options
  });
}
function createCard(...params: Parameters<typeof createDashboard>): CardVisualizer {
  return createDashboard(...params).items[0].visualizer as CardVisualizer;
}
async function getCardValue(card: CardVisualizer): Promise<any> {
  const { data, values } = await card.getCalculatedValues();
  return data[0][values.indexOf(card.valueName)];
}

describe("Change", () => {
  test("an average is compared with the previous period", async () => {
    const card = createCard([inOctober(4), inOctober(4), inNovember(4), inNovember(5)]);
    expect(await getCardValue(card)).toBe(4.5);
    expect(card.getChange()).toStrictEqual({
      value: 0.5, isGood: true,
      range: { start: new Date(2026, 9, 1).getTime(), end: new Date(2026, 9, 31, 23, 59, 59, 999).getTime() }
    });
  });

  test("a predefined period moves by its calendar unit", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 2, 15, 12));
      const data = [{ date: "2025-02-01T12:00:00", q: 1 }, { date: "2025-12-01T12:00:00", q: 3 }, { date: "2026-02-01T12:00:00", q: 5 }];
      expect(createCard(data, {}, { dateRange: undefined, datePeriod: "ytd" }).getChange().value).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });

  test("the same period last year", () => {
    const data = [{ date: "2025-11-15T12:00:00", q: 1 }, inOctober(2), inNovember(4)];
    expect(createCard(data, { compareWith: "samePeriodLastYear" }).getChange().value).toBe(3);
  });

  test("the change is the difference of displayed numbers", () => {
    expect(createCard([inOctober(4), inNovember(4), inNovember(4), inNovember(5)]).getChange().value).toBe(0.33);
  });

  test("lowerIsBetter makes a fall good news", () => {
    const fall = [inOctober(2), inNovember(1)];
    const growth = [inOctober(1), inNovember(2)];
    expect(createCard(fall).getChange().isGood).toBe(false);
    expect(createCard(fall, { lowerIsBetter: true }).getChange().isGood).toBe(true);
    expect(createCard(growth, { lowerIsBetter: true }).getChange().isGood).toBe(false);
  });

  test("equal values are neither good nor bad", () => {
    expect(createCard([inOctober(4), inNovember(4)]).getChange()).toMatchObject({ value: 0, isGood: undefined });
  });

  test("other filters apply to the earlier period", () => {
    const sales = { department: "Sales" };
    const dashboard = createDashboard([inOctober(1, sales), inOctober(5), inNovember(3, sales), inNovember(5)]);
    dashboard.setFilter("department", "Sales");
    expect((dashboard.items[0].visualizer as CardVisualizer).getChange().value).toBe(2);
  });

  test("there is no change without data to compare", () => {
    const data = [inOctober(4), inNovember(5)];
    expect(createCard(data, { compareWith: undefined }).getChange()).toBeUndefined();
    expect(createCard(data, {}, { dateFieldName: undefined }).getChange()).toBeUndefined();
    expect(createCard(data, {}, { dateRange: undefined }).getChange()).toBeUndefined();
    expect(createCard(data, {}, { dateRange: [new Date(2026, 10, 1), undefined] }).getChange()).toBeUndefined();
    expect(createCard([inOctober(undefined), inNovember(5)]).getChange()).toBeUndefined();
    expect(createCard([inOctober(4), inNovember(undefined)]).getChange()).toBeUndefined();
    expect(createCard(() => new Promise(() => {})).getChange()).toBeUndefined();
  });

  test("response counts are compared", () => {
    const card = createCard([inOctober(1), inOctober(1), inNovember(1), inNovember(1), inNovember(undefined)], { metric: "nps" }, {}, "responsecount");
    expect(card).toBeInstanceOf(ResponseCountVisualizer);
    expect(card.getChange().value).toBe(1);
  });

  test("a drop to zero responses is shown, but growth from zero isn't", () => {
    expect(createCard([inOctober(1), inOctober(1)], {}, {}, "responsecount").getChange()).toMatchObject({ value: -2, isGood: false });
    expect(createCard([inNovember(1)], {}, {}, "responsecount").getChange()).toBeUndefined();
  });

  test("there is no change if an answer isn't a number", () => {
    expect(createCard([inOctober(4), inOctober("n/a"), inNovember(5)]).getChange()).toBeUndefined();
  });
});

describe("Mini chart", () => {
  const byDay = (day: number, q: any) => ({ date: new Date(2026, 10, day, 12).toISOString(), q });

  test("has up to 12 parts with the same number of days, and gaps", () => {
    const values = createCard([byDay(1, 1), byDay(2, 3), byDay(30, 5)], { showSparkline: true }).getSparkline();
    expect(values).toStrictEqual([2, ...Array(8).fill(null), 5]);
  });

  test("has a part for each day of a short range", () => {
    const dateRange = [new Date(2026, 10, 1), new Date(2026, 10, 3)];
    expect(createCard([byDay(1, 1), byDay(3, 5)], { showSparkline: true }, { dateRange }).getSparkline()).toStrictEqual([1, null, 5]);
  });

  test("covers all dates if no range is selected", () => {
    const data = [byDay(1, 1), byDay(2, 2), byDay(3, 5), { q: 100 }, { date: "unknown", q: 100 }];
    expect(createCard(data, { showSparkline: true }, { dateRange: undefined }).getSparkline()).toStrictEqual([1, 2, 5]);
  });

  test("steady response counts give a flat line", () => {
    const getCounts = (lastDay: number) => {
      const data = [].concat(...Array.from({ length: 30 }, (_, i) => [byDay(i + 1, 1), byDay(i + 1, 1)]));
      const dateRange = [new Date(2026, 10, 1), new Date(2026, 10, lastDay)];
      return createCard(data, { showSparkline: true }, { dateRange }, "responsecount").getSparkline();
    };
    expect(getCounts(30)).toStrictEqual(Array(10).fill(6));
    expect(getCounts(29)).toStrictEqual(Array(9).fill(6)); // The first two days don't make a whole part
    expect(getCounts(12)).toStrictEqual(Array(12).fill(2));
  });

  test("a day without responses is 0, not a gap, for response counts", () => {
    const dateRange = [new Date(2026, 10, 1), new Date(2026, 10, 3)];
    expect(createCard([byDay(1, 1), byDay(3, 1)], { showSparkline: true }, { dateRange }, "responsecount").getSparkline()).toStrictEqual([1, 0, 1]);
  });

  test("a part with an answer that isn't a number is a gap", () => {
    const dateRange = [new Date(2026, 10, 1), new Date(2026, 10, 3)];
    expect(createCard([byDay(1, 1), byDay(2, "n/a"), byDay(3, 5)], { showSparkline: true }, { dateRange }).getSparkline()).toStrictEqual([1, null, 5]);
  });

  test("supports timestamps stored as text, like filters do", () => {
    const data = [1, 2, 3].map(day => ({ date: String(new Date(2026, 10, day, 12).getTime()), q: day }));
    expect(createCard(data, { showSparkline: true }, { dateRange: undefined }).getSparkline()).toStrictEqual([1, 2, 3]);
    expect(createCard(data, { showSparkline: true }, { dateRange: [new Date(2026, 10, 1), new Date(2026, 10, 3)] }).getSparkline()).toStrictEqual([1, 2, 3]);
  });

  test("is empty if there is nothing to draw", () => {
    const data = [byDay(1, 1), byDay(30, 5)];
    expect(createCard(data).getSparkline()).toStrictEqual([]);
    expect(createCard(data, { showSparkline: true }, { dateFieldName: undefined }).getSparkline()).toStrictEqual([]);
    expect(createCard([], { showSparkline: true }, { dateRange: undefined }).getSparkline()).toStrictEqual([]);
    expect(createCard([byDay(1, 1)], { showSparkline: true }).getSparkline()).toStrictEqual([]);
    expect(createCard(() => new Promise(() => {}), { showSparkline: true }).getSparkline()).toStrictEqual([]);
  });
});

test("target progress", () => {
  const getProgress = (value: number, target: number, lowerIsBetter = false) => createCard([], { target, lowerIsBetter }).getTargetProgress(value);
  expect(getProgress(4.2, 4.5)).toBeCloseTo(0.933);
  expect(getProgress(5, 4.5)).toBe(1);
  expect(getProgress(-20, 50)).toBe(0);
  expect(getProgress(5, 0)).toBeUndefined();
  expect(getProgress(-20, -10)).toBeUndefined();
  expect(getProgress(null, 5)).toBeUndefined();
  expect(getProgress(5, undefined)).toBeUndefined();
  expect(getProgress(9, 6, true)).toBeCloseTo(0.667);
  expect(getProgress(3, 6, true)).toBe(1);
  expect(getProgress(0, 6, true)).toBe(1);
});

describe("Metric", () => {
  const answers = [10, 9, 8, 6, undefined, "10"].map(q => inNovember(q));

  test("NPS and share", async () => {
    expect(await getCardValue(createCard(answers, { metric: "nps" }))).toBe(40);
    const share = createCard([inOctober("no"), inOctober("yes"), inNovember("yes"), inNovember("yes"), inNovember("no")], { metric: "share", metricValues: ["yes"] });
    expect(await getCardValue(share)).toBe(66.67);
    expect(share.getChange().value).toBe(16.67);
  });

  test("has no value if nobody answered", async () => {
    expect(await getCardValue(createCard([inNovember(undefined)], { metric: "nps" }))).toBeNull();
  });

  test("isn't replaced by a summary from the menu or a saved state", async () => {
    const card = createCard(answers, { metric: "nps" }, { allowChangeAggregation: true });
    expect((card as any).toolbarItemCreators["changeAggregation"]).toBeUndefined();
    card.setState({ aggregation: "median" });
    expect(await getCardValue(card)).toBe(40);
  });

  test("is read from server data", async () => {
    const load = (values: Array<string>) => createCard(() => Promise.resolve({ data: [[55]], values }) as any, { metric: "nps" });
    expect(await getCardValue(load(["nps"]))).toBe(55);
    await expect(load(["average"]).getCalculatedValues()).rejects.toThrow("nps");
    const card = load(["nps"]);
    card.setState({ aggregation: "median" });
    expect(await getCardValue(card)).toBe(55);
  });

  test("ignores unknown values, for example, options of a question named \"metric\"", async () => {
    expect(await getCardValue(createCard([inNovember(5)], {}, { metric: { allowChangeType: false } }))).toBe(5);
    expect(await getCardValue(createCard([inNovember(5)], { metric: "unknown" }))).toBe(5);
  });
});

describe("Look of the card", () => {
  async function render(...params: Parameters<typeof createDashboard>): Promise<HTMLElement> {
    const card = createCard(...params);
    const container = document.createElement("div");
    new CardVisualizerWidget(card, await card.getCalculatedValues()).render(container);
    return container;
  }
  const getChange = (container: HTMLElement) => container.querySelector(".sa-visualizer-card-change");
  const growth = [inOctober(4), inNovember(4.5)];

  test("a card without new options keeps its HTML", async () => {
    const container = await render(growth, { compareWith: undefined });
    expect(container.innerHTML).toBe('<div class="sa-visualizer-card"><div class="sa-visualizer-card-content"><div class="sa-visualizer-card-value">4.5</div></div></div>');
  });

  test("the change", async () => {
    const change = getChange(await render(growth));
    expect(change.textContent).toBe("\u25B2 0.5 vs previous period");
    expect(change.classList.contains("sa-visualizer-card-change--good")).toBe(true);
    const fall = getChange(await render([inOctober(4.5), inNovember(4)], { compareWith: "samePeriodLastYear" }));
    expect(fall).toBeNull();
    expect(getChange(await render([inOctober(4.5), inNovember(4)])).textContent).toBe("\u25BC 0.5 vs previous period");
    const lastYear = [{ date: "2025-11-15T12:00:00", q: 5 }, inNovember(4)];
    expect(getChange(await render(lastYear, { compareWith: "samePeriodLastYear" })).textContent).toBe("\u25BC 1 vs same period last year");
  });

  test("a share", async () => {
    const answers = (yes: number, create: any) => Array.from({ length: 100 }, (_, i) => create(i < yes ? "yes" : "no"));
    const container = await render([...answers(47, inOctober), ...answers(50, inNovember)], { metric: "share", metricValues: ["yes"], target: 80 });
    expect(container.querySelector(".sa-visualizer-card-value").textContent).toBe("50%");
    expect(getChange(container).textContent).toBe("\u25B2 3 pts vs previous period");
    expect(container.querySelector(".sa-visualizer-card-target").textContent).toBe("Target 80%");
  });

  test("the meaning doesn't depend on color", async () => {
    const getTexts = async (data: any, lowerIsBetter: boolean) => {
      const change = getChange(await render(data, { lowerIsBetter }));
      return [change.querySelector("[role=img]").getAttribute("aria-label"), change.textContent, change.getAttribute("title").split(" (")[0]];
    };
    const fall = [inOctober(5), inNovember(4)];
    expect(await getTexts(growth, false)).toStrictEqual(["Increase", "\u25B2 0.5 vs previous period", "Increase, better"]);
    expect(await getTexts(fall, false)).toStrictEqual(["Decrease", "\u25BC 1 vs previous period", "Decrease, worse"]);
    // The arrow direction doesn't explain the meaning
    expect(await getTexts(growth, true)).toStrictEqual(["Increase", "\u25B2 0.5 (worse) vs previous period", "Increase, worse"]);
    expect(await getTexts(fall, true)).toStrictEqual(["Decrease", "\u25BC 1 (better) vs previous period", "Decrease, better"]);
  });

  test("equal values", async () => {
    const change = getChange(await render([inOctober(4), inNovember(4)]));
    expect(change.textContent).toBe("No change vs previous period");
    expect(change.className).toBe("sa-visualizer-card-change");
    expect(change.querySelector("[role=img]")).toBeNull();
  });

  test("a metric without answers", async () => {
    const container = await render([inOctober(5)], { metric: "nps" });
    expect(container.querySelector(".sa-visualizer-card-value").textContent).toBe("\u2013");
  });

  test("the mini chart has gaps", async () => {
    const byDay = [1, 2, undefined, 3, 4, undefined, 5].map((q, i) => ({ date: new Date(2026, 10, i + 1, 12).toISOString(), q }));
    const dateRange = [new Date(2026, 10, 1), new Date(2026, 10, 7)];
    const svg = (await render(byDay, { showSparkline: true }, { dateRange })).querySelector(".sa-visualizer-card-sparkline");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelectorAll("polyline").length).toBe(2);
    expect(svg.querySelectorAll("circle").length).toBe(1);
  });

  test("equal values give a horizontal mini chart", async () => {
    const data = [1, 2].map(day => ({ date: new Date(2026, 10, day, 12).toISOString(), q: 5 }));
    const svg = (await render(data, { showSparkline: true }, { dateRange: [new Date(2026, 10, 1), new Date(2026, 10, 2)] })).querySelector(".sa-visualizer-card-sparkline");
    const [first, second] = svg.querySelector("polyline").getAttribute("points").split(" ").map(point => Number(point.split(",")[1]));
    expect(first).toBe(second);
    expect(first).toBeGreaterThan(0);
  });

  test("the target", async () => {
    const container = await render([inNovember(4.2)], { target: 4.5 });
    expect(container.querySelector(".sa-visualizer-card-target").textContent).toBe("Target 4.5");
    expect((container.querySelector(".sa-visualizer-card-target-value") as HTMLElement).style.width).toBe("93%");
    const almost = await render([inNovember(4.49)], { target: 4.5 });
    expect((almost.querySelector(".sa-visualizer-card-target-value") as HTMLElement).style.width).toBe("99%");
    const zero = await render([inNovember(4.2)], { target: 0 });
    expect(zero.querySelector(".sa-visualizer-card-target").textContent).toBe("Target 0");
    expect(zero.querySelector(".sa-visualizer-card-target-value")).toBeNull();
  });

  test("the card follows the date range", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() { } unobserve() { } disconnect() { } });
    const postponeFunction = PostponeHelper.postponeFunction;
    PostponeHelper.postponeFunction = fn => fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const dashboard = createDashboard([{ date: "2026-09-15T12:00:00", q: 1 }, inOctober(4), inNovember(4.5)]);
    try {
      dashboard.render(container);
      await vi.waitFor(() => expect(getChange(container)?.textContent).toContain("\u25B2 0.5"), 10000);
      (dashboard as any)._dateRangeModel.setFilter(new Date(2026, 9, 1).getTime(), new Date(2026, 9, 31, 23, 59, 59, 999).getTime(), true);
      await vi.waitFor(() => expect(getChange(container)?.textContent).toContain("\u25B2 3"), 10000);
    } finally {
      dashboard.destroy();
      container.remove();
      PostponeHelper.postponeFunction = postponeFunction;
      vi.unstubAllGlobals();
    }
  }, 30000); // Rendering is slow in jsdom
});
