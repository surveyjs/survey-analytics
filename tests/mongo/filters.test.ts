import { createFilterConditions } from "../../src/mongo/filters";

const conditionsFor = (value: any, field = "q") => createFilterConditions([{ field, value }]);

describe("createFilterConditions", () => {
  test("simple value", () => {
    expect(conditionsFor("a")).toStrictEqual([{ "json.q": { $eq: "a" } }]);
    expect(conditionsFor(0)).toStrictEqual([{ "json.q": { $eq: 0 } }]);
    expect(conditionsFor(false)).toStrictEqual([{ "json.q": { $eq: false } }]);
  });

  test("nothing to restrict", () => {
    expect(createFilterConditions(undefined)).toStrictEqual([]);
    expect(conditionsFor(undefined)).toStrictEqual([]);
    expect(conditionsFor({})).toStrictEqual([]);
    expect(conditionsFor({ start: undefined, end: undefined })).toStrictEqual([]);
  });

  test("matrix with dropdowns: the series name is a part of the path", () => {
    expect(conditionsFor({ col: "x", __sa_series_name: "row1" })).toStrictEqual([{
      $or: [
        { $and: [{ "json.q.row1": { $not: { $type: "array" } } }, { "json.q.row1.col": { $eq: "x" } }] },
        { "json.q.row1": { $elemMatch: { col: { $eq: "x" } } } }
      ]
    }]);
  });

  test("refuses unsafe or unsupported filters", () => {
    expect(() => conditionsFor({ $ne: null })).toThrow("Invalid filter value");
    expect(() => conditionsFor({ row: { $gt: "" } })).toThrow("Invalid filter value");
    expect(() => conditionsFor({ "a.b": 1 })).toThrow("Invalid filter value");
    expect(() => conditionsFor({ col: "x", __sa_series_name: "$row" })).toThrow("Invalid filter value");
    expect(() => conditionsFor(["a"])).toThrow("Invalid filter value");
    expect(() => conditionsFor("a", "$where")).toThrow("Invalid filter field");
    expect(() => conditionsFor("a", "a.b")).toThrow("Invalid filter field");
    expect(() => createFilterConditions([{ field: "q", value: "a", type: ">" }])).toThrow("Unsupported filter type");
    expect(() => createFilterConditions([{ field: "x", value: "a" }], ["q"])).toThrow("is not allowed");
  });
});

test("a histogram interval is a range", () => {
  const range = createFilterConditions([{ field: "q", value: { start: 0, end: 10 } }]);
  expect(createFilterConditions([{ field: "q", value: { start: 0, end: 10, label: "low" } }])).toStrictEqual(range);
  expect(createFilterConditions([{ field: "q", value: { start: "1970-01-01T00:00:00.000Z", end: "1970-01-01T00:00:00.010Z", label: "low" } }])).toStrictEqual(range);
  expect(() => createFilterConditions([{ field: "q", value: { start: "abc" } }])).toThrow("Invalid filter value");
});
