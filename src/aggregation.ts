import { AggregationType } from "./query/query";
import { localization } from "./localizationManager";
import { IDropdownItemOption } from "./utils/dropdownBase";

export const defaultPercentile = 90;

const aggregationNames: { [type in AggregationType]: string } = {
  count: "aggregationCount",
  sum: "aggregationSum",
  avg: "aggregationAverage",
  median: "aggregationMedian",
  min: "aggregationMin",
  max: "aggregationMax",
  percentile: "aggregationPercentile",
  stdDev: "aggregationStdDev",
  distinctCount: "aggregationDistinctCount"
};

export const aggregationTypes = Object.keys(aggregationNames) as Array<AggregationType>;

export function isAggregationType(value: string): value is AggregationType {
  return aggregationTypes.indexOf(value as AggregationType) !== -1;
}

export interface IAggregationOptions {
  percentile?: number;
  allowChangeAggregation?: boolean;
  availableAggregations?: Array<AggregationType>;
}

export function getAggregationName(type: AggregationType, options: IAggregationOptions): string {
  return localization.getString(aggregationNames[type]).replace("{0}", String(options.percentile ?? defaultPercentile));
}

// The current summary is always listed. Otherwise, a menu can't show its name.
export function getAggregationItems(types: Array<string>, options: IAggregationOptions, current?: string): Array<IDropdownItemOption> {
  const items = types.indexOf(current) === -1 ? [...types, current] : types;
  return items.filter(isAggregationType).map(value => ({ value, text: getAggregationName(value, options) }));
}

// Totals, counts, and deviations can be outside the range of answers, so their scale starts at 0
export function getGaugeScale(valueName: string, value: number, minValue: number, maxValue: number): [number, number] {
  if(["sum", "count", "distinctCount", "stdDev"].indexOf(valueName) === -1) return [minValue, maxValue];
  return [Math.min(0, minValue, value), Math.max(maxValue, value)];
}
