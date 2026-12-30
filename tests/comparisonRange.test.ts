import { endOfDay, startOfDay } from "../src/utils/calculationDateRanges";
import { getComparisonRange } from "../src/utils/comparisonRange";

function createRange(start: string, end: string) {
  const toDate = (text: string) => { const [year, month, day] = text.split("-").map(Number); return new Date(year, month - 1, day); };
  return { start: startOfDay(toDate(start)).getTime(), end: endOfDay(toDate(end)).getTime() };
}

test.each([
  ["2026-11-28", "2026-12-27", "last30days", "previousPeriod", "2026-10-29", "2026-11-27"],
  ["2026-11-01", "2026-11-30", "lastMonth", "previousPeriod", "2026-10-01", "2026-10-31"],
  ["2026-02-01", "2026-02-28", "lastMonth", "previousPeriod", "2026-01-01", "2026-01-31"],
  ["2026-03-01", "2026-03-31", "mtd", "previousPeriod", "2026-02-01", "2026-02-28"],
  ["2026-12-01", "2026-12-28", "mtd", "previousPeriod", "2026-11-01", "2026-11-28"],
  ["2026-10-01", "2026-10-15", "qtd", "previousPeriod", "2026-07-01", "2026-07-15"],
  ["2026-01-01", "2026-03-15", "ytd", "previousPeriod", "2025-01-01", "2025-03-15"],
  ["2026-12-28", "2026-12-30", "wtdMon", "previousPeriod", "2026-12-21", "2026-12-23"],
  ["2026-05-10", "2026-05-12", undefined, "previousPeriod", "2026-05-07", "2026-05-09"],
  ["2026-11-01", "2026-11-30", undefined, "previousPeriod", "2026-10-01", "2026-10-31"],
  ["2026-04-01", "2026-06-30", undefined, "previousPeriod", "2026-01-01", "2026-03-31"],
  ["2026-04-01", "2026-04-30", "last30days", "previousPeriod", "2026-03-02", "2026-03-31"],
  ["2028-02-01", "2028-02-29", undefined, "samePeriodLastYear", "2027-02-01", "2027-02-28"],
  ["2026-05-10", "2026-05-12", undefined, "samePeriodLastYear", "2025-05-10", "2025-05-12"]
] as Array<any>)("%s - %s, %s, %s", (start, end, period, compareWith, expectedStart, expectedEnd) => {
  expect(getComparisonRange(createRange(start, end), compareWith, period)).toStrictEqual(createRange(expectedStart, expectedEnd));
});

test("an open range can't be compared", () => {
  [undefined, {}, { start: 1, end: undefined }, { start: undefined, end: 1 }].forEach(range => {
    expect(getComparisonRange(range, "previousPeriod")).toBeUndefined();
    expect(getComparisonRange(range, "samePeriodLastYear")).toBeUndefined();
  });
});
