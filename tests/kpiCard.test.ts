import { CardVisualizer, ResponseCountVisualizer } from "../src/card";
import { Dashboard } from "../src/dashboard";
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
});

describe("Mini chart", () => {
  const byDay = (day: number, q: any) => ({ date: new Date(2026, 10, day, 12).toISOString(), q });

  test("has up to 12 parts, and gaps", () => {
    const values = createCard([byDay(1, 1), byDay(2, 3), byDay(30, 5)], { showSparkline: true }).getSparkline();
    expect(values).toStrictEqual([2, ...Array(10).fill(null), 5]);
  });

  test("has a part for each day of a short range", () => {
    const dateRange = [new Date(2026, 10, 1), new Date(2026, 10, 3)];
    expect(createCard([byDay(1, 1), byDay(3, 5)], { showSparkline: true }, { dateRange }).getSparkline()).toStrictEqual([1, null, 5]);
  });

  test("covers all dates if no range is selected", () => {
    const data = [byDay(1, 1), byDay(2, 2), byDay(3, 5), { q: 100 }, { date: "unknown", q: 100 }];
    expect(createCard(data, { showSparkline: true }, { dateRange: undefined }).getSparkline()).toStrictEqual([1, 2, 5]);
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
  });
});
