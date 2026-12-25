import { AggregationType } from "./query/query";

export type SeriesAggregation = AggregationType;

export interface IAxisDescription {
  dataName: string;
  valueName?: string;
  aggregation?: SeriesAggregation; // "count"
}
