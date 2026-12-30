import { AggregationType } from "./query/query";

// "average" was never calculated and works like an unknown value. It remains for compatibility; use "avg" instead.
export type SeriesAggregation = AggregationType | "average";

export interface IAxisDescription {
  dataName: string;
  valueName?: string;
  aggregation?: SeriesAggregation; // "count"
}
