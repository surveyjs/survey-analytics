import { Document } from "mongodb";

export interface IFilterItem { field: string, value: any, type?: string }

// Same value as DataProvider.seriesMarkerKey. The mongo bundle runs in Node and must not import browser code.
const seriesMarkerKey = "__sa_series_name";

function isSafeKey(key: any): boolean {
  return typeof key === "string" && key !== "" && key[0] !== "$" && key.indexOf(".") === -1;
}

function isScalar(value: any): boolean {
  return value === null || ["string", "number", "boolean"].indexOf(typeof value) !== -1;
}

function isRange(value: any): boolean {
  return Object.keys(value).every(key =>
    (key === "start" || key === "end") && (value[key] === undefined || value[key] === null || typeof value[key] === "number"));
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

function createRangeCondition(path: string, range: { start?: number, end?: number }): Document | undefined {
  if(typeof range.start !== "number" && typeof range.end !== "number") return undefined;
  const value = toNumberExpression(path);
  // MongoDB sorts null below every number, so an unreadable value would match a range without a start
  const checks: Array<Document> = [{ $ne: [value, null] }];
  if(typeof range.start === "number") checks.push({ $gte: [value, range.start] });
  if(typeof range.end === "number") checks.push({ $lt: [value, range.end] });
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
