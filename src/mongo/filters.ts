import { Document } from "mongodb";

export interface IFilterItem { field: string, value: any, type?: string }

// Same value as DataProvider.seriesMarkerKey. The mongo bundle runs in Node and must not import browser code.
const seriesMarkerKey = "__sa_series_name";

export function isSafeKey(key: any): boolean {
  return typeof key === "string" && key !== "" && key[0] !== "$" && key.indexOf(".") === -1;
}

function isScalar(value: any): boolean {
  return value === null || ["string", "number", "boolean"].indexOf(typeof value) !== -1;
}

// Histogram intervals also have a label
function isRange(value: any): boolean {
  const keys = Object.keys(value);
  return keys.length === 0 || (keys.some(key => key !== "label") && keys.every(key => ["start", "end", "label"].indexOf(key) !== -1));
}

// Date objects become text in JSON
function toRangeLimit(limit: any): number | undefined {
  if(limit === undefined || limit === null) return undefined;
  const result = typeof limit === "string" ? Date.parse(limit) : limit;
  if(typeof result !== "number" || isNaN(result)) throw new Error("Invalid filter value: " + JSON.stringify(limit));
  return result;
}

// Reads numbers, dates, and numbers or dates stored as text. Everything else becomes null.
function toNumberExpression(path: string): Document {
  const input = "$" + path;
  const convertTo = (to: string) => ({ $convert: { input, to, onError: null, onNull: null } });
  return {
    $switch: {
      branches: [
        { case: { $isNumber: input }, then: input },
        { case: { $eq: [{ $type: input }, "date"] }, then: { $toLong: input } },
        { case: { $eq: [{ $type: input }, "string"] }, then: { $ifNull: [{ $toLong: convertTo("date") }, convertTo("double")] } }
      ],
      default: null
    }
  };
}

function createRangeCondition(path: string, range: { start?: any, end?: any }): Document | undefined {
  const start = toRangeLimit(range.start);
  const end = toRangeLimit(range.end);
  if(start === undefined && end === undefined) return undefined;
  const value = toNumberExpression(path);
  // MongoDB sorts null below every number, so an unreadable value would match a range without a start
  const checks: Array<Document> = [{ $ne: [value, null] }];
  if(start !== undefined) checks.push({ $gte: [value, start] });
  if(end !== undefined) checks.push({ $lt: [value, end] });
  return { $expr: { $and: checks } };
}

function createObjectCondition(path: string, value: any): Document {
  const { [seriesMarkerKey]: seriesName, ...expected } = value;
  const keys = Object.keys(expected);
  if(!keys.every(key => isSafeKey(key) && isScalar(expected[key])) || (seriesName !== undefined && !isSafeKey(seriesName))) {
    throw new Error("Invalid filter value: " + JSON.stringify(value));
  }
  const answerPath = seriesName === undefined ? path : path + "." + seriesName;
  const elementCondition: Document = {};
  keys.forEach(key => elementCondition[key] = { $eq: expected[key] });
  return {
    $or: [
      { $and: [{ [answerPath]: { $not: { $type: "array" } } }, ...keys.map(key => ({ [answerPath + "." + key]: { $eq: expected[key] } }))] },
      { [answerPath]: { $elemMatch: elementCondition } }
    ]
  };
}

// Returns undefined if the value doesn't restrict anything
function createCondition(path: string, value: any): Document | undefined {
  if(value === undefined) return undefined;
  if(isScalar(value)) return { [path]: { $eq: value } };
  if(typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid filter value: " + JSON.stringify(value));
  }
  return isRange(value) ? createRangeCondition(path, value) : createObjectCondition(path, value);
}

export function createFilterConditions(filter: Array<IFilterItem>, allowedFields?: Array<string>): Array<Document> {
  const conditions: Array<Document> = [];
  (filter || []).forEach(({ field, value, type }) => {
    if(!isSafeKey(field)) throw new Error("Invalid filter field: " + field);
    if(allowedFields && allowedFields.indexOf(field) === -1) throw new Error("The \"" + field + "\" filter field is not allowed");
    if(type !== undefined && type !== "=") throw new Error("Unsupported filter type: " + type);
    const condition = createCondition("json." + field, value);
    if(condition) conditions.push(condition);
  });
  return conditions;
}
