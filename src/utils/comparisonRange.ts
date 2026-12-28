import { IDateRange } from "./calculationDateRanges";
import { DatePeriodEnum } from "./dateRangeModel";

export type CompareWith = "previousPeriod" | "samePeriodLastYear";

const periodMonths: { [period in DatePeriodEnum]?: number } = { lastMonth: 1, mtd: 1, lastQuarter: 3, qtd: 3, lastYear: 12, ytd: 12 };
const weekPeriods: Array<DatePeriodEnum> = ["lastWeekMon", "lastWeekSun", "wtdMon", "wtdSun"];
export const dayLength = 24 * 60 * 60 * 1000;

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// Returns 0 if a range doesn't consist of whole months
function countWholeMonths(start: Date, end: Date): number {
  const isWhole = start.getDate() === 1 && end.getDate() === getDaysInMonth(end.getFullYear(), end.getMonth());
  return isWhole ? (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1 : 0;
}

function moveByMonths(date: Date, months: number, toLastDay = false): number {
  const result = new Date(date);
  result.setDate(1); // Otherwise, March 31 minus one month is March 3
  result.setMonth(result.getMonth() - months);
  const daysInMonth = getDaysInMonth(result.getFullYear(), result.getMonth());
  result.setDate(toLastDay ? daysInMonth : Math.min(date.getDate(), daysInMonth));
  return result.getTime();
}

export function moveByDays(date: Date, days: number): number {
  const result = new Date(date);
  result.setDate(result.getDate() - days);
  return result.getTime();
}

export function getComparisonRange(range: IDateRange, compareWith: CompareWith, period?: DatePeriodEnum): IDateRange | undefined {
  if(range?.start === undefined || range.end === undefined) return undefined;
  const start = new Date(range.start);
  const end = new Date(range.end);
  const wholeMonths = countWholeMonths(start, end);
  const months = compareWith === "samePeriodLastYear" ? 12 : period ? periodMonths[period] : wholeMonths;
  if(months) {
    return { start: moveByMonths(start, months), end: moveByMonths(end, months, wholeMonths > 0) };
  }
  const days = weekPeriods.indexOf(period) !== -1 ? 7 : Math.max(1, Math.round((range.end - range.start) / dayLength));
  return { start: moveByDays(start, days), end: moveByDays(end, days) };
}
