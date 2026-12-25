import { AggregationType } from "./query/query";
import { localization } from "./localizationManager";
import { IDropdownItemOption } from "./utils/dropdownBase";

export const defaultPercentile = 90;

const aggregationNames: { [type in AggregationType]: string } = {
  count: "aggregationCount",
  sum: "aggregationSum",
  average: "aggregationAverage",
  median: "aggregationMedian",
  min: "aggregationMin",
  max: "aggregationMax",
  percentile: "aggregationPercentile",
  stdDev: "aggregationStdDev",
  distinctCount: "aggregationDistinctCount"
};

export const aggregationTypes = Object.keys(aggregationNames) as Array<AggregationType>;

export interface IAggregationOptions {
  percentile?: number;
  allowChangeAggregation?: boolean;
  availableAggregations?: Array<AggregationType>;
}

export function getAggregationName(type: AggregationType, options: IAggregationOptions): string {
  return localization.getString(aggregationNames[type]).replace("{0}", String(options.percentile ?? defaultPercentile));
}

export function getAggregationItems(types: Array<AggregationType>, options: IAggregationOptions): Array<IDropdownItemOption> {
  return types.map(value => ({ value, text: getAggregationName(value, options) }));
}
