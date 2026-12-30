import { ISummary } from "./summaries";

function choiceTransformationPipeline(result: Array<{ _id: any, count: number }>) {
  const values: string[] = [];
  const counts: number[] = [];
  result.forEach(item => {
    values.push(item._id?.toString());
    counts.push(item.count);
  });
  return {
    data: [counts],
    values: values
  };
}
function numberTransformationPipeline(result: Array<{ average: number, min: number, max: number, count: number }>) {
  if(result.length == 0) {
    return {
      data: [[0, 0, 0, 0]],
      values: ["average", "min", "max", "count"]
    };
  }
  return {
    data: [[Math.round(result[0].average * 100) / 100, result[0].min, result[0].max, result[0].count]],
    values: ["average", "min", "max", "count"]
  };
}
interface ISummaryItem { category?: any, group?: any, value: number }

export function roundSummary(value: number | null | undefined): number {
  return Math.round((value || 0) * 100) / 100;
}

// The first index in "results" is a requested series
export function transformPivotSummaries(summaries: Array<ISummary>, results: Array<Array<ISummaryItem>>) {
  const values: Array<string> = [];
  const valueIndexes = new Map<string, number>();
  results.forEach(items => items.forEach(({ category }) => {
    if(typeof category !== "string" || valueIndexes.has(category)) return;
    valueIndexes.set(category, values.length);
    values.push(category);
  }));
  const data: Array<Array<number>> = [];
  // 1 if a number in "data" is a real value, and 0 if there is nothing to summarize
  const hasValues: Array<Array<number>> = [];
  const series: Array<string> = [];
  const seriesIndexes: Array<number> = [];
  results.forEach((items, index) => {
    const { groupField, requiredField, aggregation } = summaries[index];
    const isCountOrSum = aggregation === "count" || aggregation === "sum";
    const rows = new Map<string, number>();
    const getRow = (name: string) => {
      if(!rows.has(name)) {
        rows.set(name, data.length);
        data.push(values.map(() => 0));
        hasValues.push(values.map(() => isCountOrSum ? 1 : 0));
        series.push(name);
        seriesIndexes.push(index);
      }
      return rows.get(name);
    };
    if(!groupField) getRow(requiredField || "");
    items.forEach(({ category, group, value }) => {
      const name = groupField ? group : requiredField || "";
      if(typeof category !== "string" || typeof name !== "string") return;
      const row = getRow(name);
      const valueIndex = valueIndexes.get(category);
      data[row][valueIndex] = isCountOrSum ? value : roundSummary(value);
      if(value !== null) hasValues[row][valueIndex] = 1;
    });
  });
  const aggregations = summaries.map(({ aggregation }) => aggregation);
  const hasOnlyCountsAndSums = aggregations.every(aggregation => aggregation === "count" || aggregation === "sum");
  return { data, values, series, seriesIndexes, aggregations, ...(!hasOnlyCountsAndSums && { hasValues }) };
}
function groupedTransformationPipeline(result: Array<{ _id: { series: any, value: any }, count: number }>) {
  const series: string[] = [];
  const values: string[] = [];
  const countsMap = {};

  result.forEach(item => {
    const seriesValue = item && item._id ? item._id.series : undefined;
    const value = item && item._id ? item._id.value : undefined;
    const seriesKey = String(seriesValue);
    const valueKey = String(value);
    if(series.indexOf(seriesKey) === -1) {
      series.push(seriesKey);
    }
    if(values.indexOf(valueKey) === -1) {
      values.push(valueKey);
    }
    countsMap[seriesKey + "::" + valueKey] = item.count;
  });

  return {
    data: series.map(seriesKey => values.map(valueKey => countsMap[seriesKey + "::" + valueKey] || 0)),
    values,
    series
  };
}

export const transformers = {
  "boolean": choiceTransformationPipeline,
  "radiogroup": choiceTransformationPipeline,
  "dropdown": choiceTransformationPipeline,
  "checkbox": choiceTransformationPipeline,
  "tagbox": choiceTransformationPipeline,
  "number": numberTransformationPipeline,
  "rating": numberTransformationPipeline,
  "average": numberTransformationPipeline,
  "card": numberTransformationPipeline,
  "selectBase": choiceTransformationPipeline,
  "histogram": choiceTransformationPipeline,
  "nps": choiceTransformationPipeline,
  "matrix": groupedTransformationPipeline,
  "pivot": groupedTransformationPipeline,
  "wordcloud": choiceTransformationPipeline
};
