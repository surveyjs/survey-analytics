import { DataProvider, SummaryFilter, isExcludedByFilter } from "../dataProvider";

export interface IQueryDimension {
  field: string;
  // Numbers, or dates as timestamps
  ranges?: Array<{ start?: number, end?: number }>;
  includeMissing?: boolean;
}

export type AggregationType = "count" | "sum" | "average" | "median" | "min" | "max" | "percentile" | "stdDev" | "distinctCount";

export interface IQueryMeasure {
  name: string;
  type: AggregationType;
  // Required for all types except "count"
  field?: string;
  // From 0 to 100, for the "percentile" type. 90 by default
  percentile?: number;
}

export interface IDataQuery {
  // A matrix or dynamic panel whose rows or panels are counted instead of responses
  path?: string;
  dimensions: Array<IQueryDimension>;
  measures: Array<IQueryMeasure>;
  filter?: Array<SummaryFilter>;
}

export interface IDataQueryResult {
  rows: Array<{ [name: string]: any }>;
  // Responses that contributed to at least one row
  respondents: number;
}

interface IGroup {
  row: { [name: string]: any };
  records: Array<any>;
}

function isMissing(answer: any): boolean {
  return answer === undefined || answer === null || (Array.isArray(answer) && answer.length === 0);
}

// Returns NaN for everything except numbers and numbers stored as text
function toNumber(answer: any): number {
  if(typeof answer === "number") return answer;
  return typeof answer === "string" && answer.trim() !== "" ? Number(answer) : NaN;
}

function toNumberOrTimestamp(answer: any): number {
  if(answer instanceof Date) return answer.getTime();
  const isDateText = typeof answer === "string" && /^\d{4}-\d{2}/.test(answer);
  return isDateText ? Date.parse(answer) : toNumber(answer);
}

// Returns a response itself, or its matrix rows or panels.
// "$key" is a matrix row name, and "$value" is an answer in a single-choice matrix.
function getRecords(response: any, path?: string): Array<any> {
  if(!path) return [response];
  const container = response[path];
  if(!container || typeof container !== "object") return [];
  if(Array.isArray(container)) {
    // The dashboard converts matrices with dropdowns to arrays and keeps row names under seriesMarkerKey
    return container.map(item => ({ ...item, $key: item[DataProvider.seriesMarkerKey] }));
  }
  return Object.keys(container).map($key => {
    const value = container[$key];
    const isRowWithColumns = value && typeof value === "object" && !Array.isArray(value);
    return isRowWithColumns ? { ...value, $key } : { $key, $value: value };
  });
}

// Returns several values if a question has several answers
function getDimensionValues(record: any, dimension: IQueryDimension): Array<any> {
  const answer = record[dimension.field];
  if(answer === undefined || answer === null) return dimension.includeMissing ? [null] : [];
  const answers = Array.isArray(answer) ? answer : [answer];
  if(!dimension.ranges) return answers;
  return answers
    .map(item => {
      const value = toNumberOrTimestamp(item);
      return dimension.ranges.findIndex(({ start, end }) => value >= (start ?? -Infinity) && value < (end ?? Infinity));
    })
    .filter(index => index !== -1);
}

// Returns all combinations of dimension values, for example, each selected feature with a region
function getGroupRows(record: any, dimensions: Array<IQueryDimension>): Array<{ [name: string]: any }> {
  return dimensions.reduce((rows, dimension) => {
    const values = getDimensionValues(record, dimension);
    return [].concat(...rows.map(row => values.map(value => ({ ...row, [dimension.field]: value }))));
  }, [{}]);
}

// Interpolates between two answers, like PERCENTILE.INC in spreadsheets
function getPercentile(numbers: Array<number>, percentile: number): number {
  const sorted = numbers.slice().sort((a, b) => a - b);
  const position = (sorted.length - 1) * Math.min(Math.max(percentile, 0), 100) / 100;
  const index = Math.floor(position);
  const next = sorted[Math.min(index + 1, sorted.length - 1)];
  return sorted[index] + (next - sorted[index]) * (position - index);
}

// The sample deviation, like STDEV.S in spreadsheets. One answer has no spread to measure.
function getStandardDeviation(numbers: Array<number>, average: number): number | null {
  if(numbers.length < 2) return null;
  const squares = numbers.reduce((total, value) => total + (value - average) ** 2, 0);
  return Math.sqrt(squares / (numbers.length - 1));
}

export function calculateMeasure(records: Array<any>, measure: Omit<IQueryMeasure, "name">): number | null {
  if(measure.type === "count") {
    return measure.field ? records.filter(record => !isMissing(record[measure.field])).length : records.length;
  }
  if(measure.type === "distinctCount") {
    const distinctAnswers = new Set<string>();
    records.forEach(record => [].concat(record[measure.field]).forEach(answer => !isMissing(answer) && distinctAnswers.add(String(answer))));
    return distinctAnswers.size;
  }
  const numbers = records.map(record => toNumber(record[measure.field])).filter(value => !isNaN(value));
  if(numbers.length === 0) return null;
  const sum = numbers.reduce((total, value) => total + value, 0);
  switch(measure.type) {
    case "sum": return sum;
    case "average": return sum / numbers.length;
    case "median": return getPercentile(numbers, 50);
    case "percentile": return getPercentile(numbers, measure.percentile ?? 90);
    case "stdDev": return getStandardDeviation(numbers, sum / numbers.length);
    // Math.min(...numbers) fails for large arrays
    case "min": return numbers.reduce((min, value) => value < min ? value : min);
    case "max": return numbers.reduce((max, value) => value > max ? value : max);
  }
}

export function runQuery(data: Array<any>, query: IDataQuery): IDataQueryResult {
  const { path, dimensions, measures, filter = [] } = query;
  const groups = new Map<string, IGroup>();
  const addToGroup = (row: any, record?: any) => {
    // Text and numbers with the same content are the same answer
    const key = JSON.stringify(dimensions.map(({ field }) => row[field] === null ? null : String(row[field])));
    if(!groups.has(key)) groups.set(key, { row, records: [] });
    if(record) groups.get(key).records.push(record);
  };
  if(dimensions.length === 0) addToGroup({}); // The total exists even without data

  let respondents = 0;
  data.forEach(response => {
    if(filter.some(({ field, value }) => isExcludedByFilter(response, field, value))) return;
    let isCounted = false;
    getRecords(response, path).forEach(record => {
      getGroupRows(record, dimensions).forEach(row => {
        addToGroup(row, record);
        isCounted = true;
      });
    });
    if(isCounted) respondents++;
  });

  const rows = Array.from(groups.values()).map(({ row, records }) => {
    const result = { ...row };
    measures.forEach(measure => result[measure.name] = calculateMeasure(records, measure));
    return result;
  });
  return { rows, respondents };
}
