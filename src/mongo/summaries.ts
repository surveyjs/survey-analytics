import { Document } from "mongodb";
import { isSafeKey } from "./filters";

export interface ISummarySeries {
  seriesField?: string;
  valueField?: string;
  // The result of the getType() method of the series question
  questionType: string;
  aggregation?: string;
}

export interface ISummary {
  field: string;
  aggregation: string;
  percentile?: number;
  categoryField?: string;
  // Displays a separate series for each answer to this question
  groupField?: string;
  // Counts only responses with this answer
  requiredField?: string;
}

// A pivot chart displays one series for these questions. Other questions have a series for each answer.
const singleSeriesTypes = ["text", "rating", "expression", "range"];

const accumulators: { [aggregation: string]: Document } = {
  count: { $sum: { $cond: [{ $eq: [{ $type: "$value" }, "missing"] }, 0, 1] } },
  sum: { $sum: "$value" },
  average: { $avg: "$value" },
  min: { $min: "$value" },
  max: { $max: "$value" },
  stdDev: { $stdDevSamp: "$value" },
  distinctCount: { $addToSet: "$value" },
  median: { $push: "$value" },
  percentile: { $push: "$value" }
};

export function checkField(field: any): string {
  if(!isSafeKey(field)) throw new Error("Invalid field: " + JSON.stringify(field));
  return field;
}

export function checkAggregation(aggregation: any): string {
  if(typeof aggregation !== "string" || !Object.prototype.hasOwnProperty.call(accumulators, aggregation)) {
    throw new Error("Unknown aggregation: " + JSON.stringify(aggregation));
  }
  return aggregation;
}

export function checkPercentile(percentile: any = 90): number {
  if(typeof percentile !== "number" || isNaN(percentile)) throw new Error("Invalid percentile: " + JSON.stringify(percentile));
  return Math.min(Math.max(percentile, 0), 100);
}

export function createSeriesSummary(categoryField: string, series: ISummarySeries, percentile?: number): ISummary {
  const seriesField = checkField(series.seriesField ?? series.valueField);
  if(typeof series.questionType !== "string") throw new Error("Specify questionType for the \"" + seriesField + "\" series");
  const isSingle = singleSeriesTypes.indexOf(series.questionType) !== -1;
  return {
    categoryField,
    [isSingle ? "requiredField" : "groupField"]: seriesField,
    field: checkField(series.valueField ?? seriesField),
    aggregation: checkAggregation(series.aggregation ?? "count"),
    percentile
  };
}

// Reads numbers and numbers stored as text. Everything else becomes null.
// The total in pivot charts also reads numbers followed by text, like parseFloat() in the browser.
function toNumber(allowTextAfter: boolean): Document {
  const regex = "^\\s*([+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?)" + (allowTextAfter ? "" : "\\s*$");
  const match = { $regexFind: { input: "$value", regex } };
  return {
    $switch: {
      branches: [
        { case: { $isNumber: "$value" }, then: "$value" },
        { case: { $eq: [{ $type: "$value" }, "string"] }, then: {
          $let: { vars: { match }, in: { $convert: { input: { $arrayElemAt: ["$$match.captures", 0] }, to: "double", onError: null, onNull: null } } }
        } }
      ],
      default: null
    }
  };
}

function toText(input: string): Document {
  return { $convert: { input, to: "string", onError: null, onNull: null } };
}

// Interpolates between two numbers of a sorted array, like getPercentile() in query.ts.
// $percentile returns approximate values and requires MongoDB 7.
function getPercentile(percentile: number): Document {
  const last = { $subtract: [{ $size: "$value" }, 1] };
  return {
    $let: {
      vars: { position: { $divide: [{ $multiply: [last, percentile] }, 100] } },
      in: {
        $let: {
          vars: {
            current: { $arrayElemAt: ["$value", { $floor: "$$position" }] },
            next: { $arrayElemAt: ["$value", { $ceil: "$$position" }] }
          },
          in: { $add: ["$$current", { $multiply: [{ $subtract: ["$$next", "$$current"] }, { $subtract: ["$$position", { $floor: "$$position" }] }] }] }
        }
      }
    }
  };
}

// Returns { category, group, value } documents. Follows calculateMeasure() in query.ts and calculateAggregation() in pivot.ts.
export function createSummaryPipeline(matchStage: Document, summary: ISummary): Array<Document> {
  const { field, aggregation, percentile, categoryField, groupField, requiredField } = summary;
  const pipeline: Array<Document> = [matchStage];
  if(requiredField) pipeline.push({ $match: { ["json." + requiredField]: { $exists: true } } });

  const fields: Document = { _id: 0, value: "$json." + field };
  if(categoryField) fields.category = "$json." + categoryField;
  if(groupField) fields.group = "$json." + groupField;
  pipeline.push({ $project: fields });
  // Each answer to a question with several answers is a separate category or series
  if(categoryField) pipeline.push({ $unwind: "$category" });
  if(groupField) pipeline.push({ $unwind: "$group" });

  if(aggregation === "distinctCount") {
    pipeline.push({ $unwind: "$value" }, { $set: { value: toText("$value") } }, { $match: { value: { $ne: null } } });
  } else if(aggregation !== "count") {
    pipeline.push({ $set: { value: toNumber(aggregation === "sum" && !!categoryField) } }, { $match: { value: { $ne: null } } });
  }
  const isPercentile = aggregation === "median" || aggregation === "percentile";
  if(isPercentile) pipeline.push({ $sort: { value: 1 } });
  pipeline.push({ $group: { _id: { category: toText("$category"), group: toText("$group") }, value: accumulators[aggregation] } });

  let value: any = "$value";
  if(isPercentile) value = getPercentile(aggregation === "median" ? 50 : checkPercentile(percentile));
  if(aggregation === "distinctCount") value = { $size: "$value" };
  pipeline.push({ $project: { _id: 0, category: "$_id.category", group: "$_id.group", value } }, { $sort: { category: 1, group: 1 } });
  return pipeline;
}
