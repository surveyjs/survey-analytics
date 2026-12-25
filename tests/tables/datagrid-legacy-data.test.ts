import { QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";
import { createLegacyDataSource, legacyOperators, toLegacyFilter } from "../../src/tables/datagrid-legacy-data";

const json = {
  elements: [
    { type: "text", name: "name", valueName: "person" },
    { type: "text", name: "age", inputType: "number" },
    { type: "text", name: "date", inputType: "date" },
    { type: "dropdown", name: "car", choices: [{ value: 1, text: "BMW" }, { value: 2, text: "Audi" }] },
    { type: "checkbox", name: "colors", choices: [{ value: "r", text: "Red" }, { value: "g", text: "Green" }] },
    { type: "tagbox", name: "tags", choices: ["a", "b"] },
    { type: "boolean", name: "agree" },
    { type: "slider", name: "range", sliderType: "range" },
    { type: "imagepicker", name: "photo", choices: ["a"] },
  ]
};
const createResponses = (count = 25): Array<any> => Array.from({ length: count }, (_, i) => ({ person: "Person " + i, age: i, car: i % 2 + 1 }));
const getAnswer = ({ offset, limit }: any, responses = createResponses()) => ({ data: responses.slice(offset, offset + limit), totalCount: responses.length });

const createGrid = (getData: any, options?: IDataGridOptions) => new DataGrid(new SurveyModel(json), getData, options);
const getMatrix = (grid: DataGrid) => <QuestionMatrixDynamicModel>grid.gridSurvey.getQuestionByName("grid");
const getFilter = (grid: DataGrid) => <QuestionFilterModel>grid.gridSurvey.getQuestionByName("filter");
const getNames = (grid: DataGrid) => getMatrix(grid).visibleRows.map(row => row.getValue("person"));
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const lastRequest = (getData: any) => getData.mock.calls[getData.mock.calls.length - 1][0];

async function loadGrid(getData: any, options?: IDataGridOptions): Promise<DataGrid> {
  const grid = createGrid(getData, options);
  grid.gridSurvey;
  await settle();
  return grid;
}

beforeEach(() => {
  DataGrid.renderSurvey = vi.fn();
  DataGrid.unmountSurvey = vi.fn();
});

describe("toLegacyFilter", () => {
  const convert = (filter: string) => toLegacyFilter(filter, field => field === "person" ? "name" : field);

  test.each([
    ["{age} = 5", "=", 5],
    ["{age} <> 5", "!=", 5],
    ["{age} contains 'a'", "like", "a"],
    ["{age} < 5", "<", 5],
    ["{age} <= 5", "<=", 5],
    ["{age} > 5", ">", 5],
    ["{age} >= 5", ">=", 5],
    ["{age} anyof [1, 2]", "in", [1, 2]],
  ])("%s", (filter, type, value) => {
    expect(convert(filter)).toEqual([{ field: "age", type, value }]);
  });

  test("no filter and several conditions", () => {
    expect(convert("")).toEqual([]);
    expect(convert("({person} contains 'Ann') and ({age} > 5 and {car} = 1)")).toEqual([
      { field: "name", type: "like", value: "Ann" },
      { field: "age", type: ">", value: 5 },
      { field: "car", type: "=", value: 1 },
    ]);
  });

  test.each(["{age} = 1 or {age} = 2", "{age} notempty", "{age} = 1 and ({car} = 1 or {car} = 2)", "!({age} = 1)", "{age} allof [1]"])("%s throws", filter => {
    expect(() => convert(filter)).toThrow("This filter can't be sent to a data loading function. Use an IDataSource object.");
  });

  test("legacyOperators", () => {
    expect([...legacyOperators].sort()).toEqual(["anyof", "contains", "equal", "greater", "greaterorequal", "less", "lessorequal", "notequal"]);
  });
});

describe("createLegacyDataSource", () => {
  const request = { skip: 0, take: 10, filter: "", sort: <Array<any>>[] };
  const createSource = (getData: any) => createLegacyDataSource(getData, field => field);

  test("take: 0 asks for all responses that match the filter", async () => {
    const getData = vi.fn(({ filter }) => Promise.resolve({ data: [], totalCount: filter.length ? 3 : 25 }));
    const source = createSource(getData);
    await source.read(request);
    // the filter dialog counts the responses this way
    await source.read({ ...request, take: 1, filter: "{age} > 5" });

    await source.read({ ...request, take: 0 });
    expect(lastRequest(getData)).toMatchObject({ offset: 0, limit: 25 });
    await source.read({ ...request, take: 0, filter: "{age} > 5" });
    expect(lastRequest(getData)).toMatchObject({ offset: 0, limit: 3 });
  });

  test("take: 0 fails if the number of responses is not known", async () => {
    const getData = vi.fn();
    await expect(createSource(getData).read({ ...request, take: 0 })).rejects.toThrow("number of responses");
    expect(getData).not.toHaveBeenCalled();
  });

  test.each<[string, any]>([
    ["a thrown error", () => { throw "Failed"; }],
    ["a rejected promise", () => Promise.reject("Failed")],
    ["an error in a promise", () => Promise.resolve({ error: "Failed" })],
    ["an error in the callback", ({ callback }: any) => callback({ error: "Failed" })],
  ])("%s rejects", async (_, getData) => {
    await expect(createSource(getData).read(request)).rejects.toBe("Failed");
  });

  test("an answer without data rejects", async () => {
    await expect(createSource(() => Promise.resolve({})).read(request)).rejects.toThrow("data");
  });

  test("an async function can answer with the callback later", async () => {
    const getData = async ({ callback }: any) => { setTimeout(() => callback({ data: [1], totalCount: 1 }), 1); };
    expect(await createSource(getData).read(request)).toEqual({ records: [1], total: 1 });
  });

  test("a function can return the answer itself", async () => {
    expect(await createSource(() => ({ data: [1], totalCount: 1 })).read(request)).toEqual({ records: [1], total: 1 });
    await expect(createSource(() => ({ error: "Failed" })).read(request)).rejects.toBe("Failed");
  });

  test("a function can return something other than a promise", async () => {
    const getData = ({ callback }: any) => setTimeout(() => callback({ data: [1], totalCount: 1 }), 1);
    expect(await createSource(getData).read(request)).toEqual({ records: [1], total: 1 });
  });
});

test("the first request and the next page", async () => {
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  const grid = await loadGrid(getData);

  expect(getData.mock.calls).toEqual([[{ offset: 0, limit: 10, filter: [], sort: [], callback: expect.any(Function) }]]);
  expect(getMatrix(grid).pageCount).toBe(3);
  expect(getNames(grid)).toHaveLength(10);

  grid.setPageNumber(3);
  await settle();
  expect(getData).toHaveBeenCalledTimes(2);
  expect(lastRequest(getData)).toMatchObject({ offset: 20, limit: 10 });
  expect(getNames(grid)).toHaveLength(5);
});

test.each<[string, any]>([
  ["callback", (params: any) => { params.callback(getAnswer(params)); }],
  ["late callback", (params: any) => { setTimeout(() => params.callback(getAnswer(params)), 1); }],
  ["promise", (params: any) => Promise.resolve(getAnswer(params))],
  ["callback and promise", (params: any) => { params.callback(getAnswer(params)); return Promise.resolve(getAnswer(params)); }],
])("%s gives the rows once", async (_, getData) => {
  const grid = await loadGrid(getData);

  expect(getNames(grid)).toEqual(createResponses(10).map(({ person }) => person));
  expect(grid.getCreatedRows()).toHaveLength(10);
  expect(grid["loadedById"].size).toBe(10);
});

test("an error keeps the rows and is reported", async () => {
  let error: any;
  const grid = await loadGrid((params: any) => Promise.resolve(error ? { error } : getAnswer(params)));
  const onError = vi.fn();
  grid.gridSurvey.onDataSourceError.add((_, options) => onError(options.operation, options.error));

  error = "No connection";
  grid.setPageNumber(2);
  await settle();
  expect(onError.mock.calls).toEqual([["read", "No connection"]]);
  expect(getNames(grid)[0]).toBe("Person 0");
  expect(grid.getPageNumber()).toBe(1);
});

test("a filter that can't be sent is reported, keeps the rows and is not requested", async () => {
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  const grid = await loadGrid(getData);
  const onError = vi.fn();
  grid.gridSurvey.onDataSourceError.add((_, options) => onError(options.error.message));

  getMatrix(grid).filterExpression = "{age} = 1 or {age} = 2";
  await settle();
  expect(onError.mock.calls).toEqual([["This filter can't be sent to a data loading function. Use an IDataSource object."]]);
  expect(getData).toHaveBeenCalledTimes(1);
  expect(getNames(grid)).toHaveLength(10);
});

test("filter and sort have the column name, not the valueName", async () => {
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  const grid = await loadGrid(getData);
  grid.sortByColumn("name", "desc");
  grid.applyColumnFilter("name", "Ann");
  await settle();

  expect(lastRequest(getData)).toMatchObject({
    filter: [{ field: "name", type: "like", value: "Ann" }],
    sort: [{ field: "name", direction: "desc" }],
  });
});

test("choices are filtered by the stored value", async () => {
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  const grid = await loadGrid(getData);
  getFilter(grid).setFieldCondition("car", "equal", 1);
  getFilter(grid).setFieldCondition("colors", "anyof", ["r", "g"]);
  await settle();

  expect(lastRequest(getData).filter).toEqual([{ field: "car", type: "=", value: 1 }, { field: "colors", type: "in", value: ["r", "g"] }]);
});

test("the filter offers only what the function can get", async () => {
  const filter = getFilter(await loadGrid(vi.fn()));
  const ordered = ["equal", "notequal", "less", "lessorequal", "greater", "greaterorequal"];

  expect(filter.showSearchBar).toBe(false);
  // a range is a list, and no old condition can have it. A picture is a text column
  expect(filter.getFilterFields().map(({ name }) => name)).toEqual(["person", "age", "date", "car", "colors", "tags", "agree"]);
  expect([...filter.getFieldOperators("person")].sort()).toEqual([...ordered, "contains"].sort());
  expect([...filter.getFieldOperators("age")].sort()).toEqual([...ordered].sort());
  expect([...filter.getFieldOperators("date")].sort()).toEqual([...ordered].sort());
  expect([...filter.getFieldOperators("car")].sort()).toEqual([...ordered, "anyof"].sort());
  expect(filter.getFieldOperators("agree")).toEqual(["equal", "notequal"]);
  // "equal" compares the whole list, and an old condition can't have it
  expect(filter.getFieldOperators("colors")).toEqual(["contains", "anyof"]);
  expect(filter.getFieldOperators("tags")).toEqual(["contains", "anyof"]);
});

test("text columns can't be sorted or filtered", async () => {
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  const grid = await loadGrid(getData);
  grid.sortByColumn("photo", "asc");
  grid.applyColumnFilter("photo", "a");
  await settle();

  expect(getMatrix(grid).columns.find(({ name }) => name === "photo").allowSort).toBe(false);
  expect(getData).toHaveBeenCalledTimes(1);
});

test("applyFilter() only warns", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
    const grid = await loadGrid(getData);
    grid.applyFilter("Ann");
    await settle();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("IDataSource");
    expect(getData).toHaveBeenCalledTimes(1);
    expect(getFilter(grid).searchString).toBe("");
  } finally {
    warn.mockRestore();
  }
});

test("a search text from a saved state is not used", async () => {
  const arrayGrid = createGrid(createResponses());
  arrayGrid.applyFilter("Ann");
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  const grid = createGrid(getData);
  grid.state = arrayGrid.state;
  grid.gridSurvey;
  await settle();

  expect(getData).toHaveBeenCalledTimes(1);
  expect(lastRequest(getData).filter).toEqual([]);
  expect(getNames(grid)).toHaveLength(10);
});

test("pages are always used, as in Tabulator", async () => {
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  await loadGrid(getData, { paginationEnabled: false });

  expect(lastRequest(getData)).toMatchObject({ offset: 0, limit: 10 });
});

test("a column change sends one request", async () => {
  const getData = vi.fn(params => Promise.resolve(getAnswer(params)));
  const grid = await loadGrid(getData);
  grid.sortByColumn("age", "desc");
  await settle();
  getData.mockClear();
  grid.setColumnVisibility("car", false);
  await settle();

  expect(getData).toHaveBeenCalledTimes(1);
  expect(lastRequest(getData)).toMatchObject({ offset: 0, limit: 10, sort: [{ field: "age", direction: "desc" }] });
});

test("the function of examples/tabulator-remote.js works unchanged", async () => {
  const code = (await import("fs")).readFileSync("examples/tabulator-remote.js", "utf8");
  const source = /^function getPaginatedData[\s\S]*?^}/m.exec(code)[0];
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.useFakeTimers();
  try {
    const grid = createGrid(new Function("normalizedData", source + "; return getPaginatedData;")(createResponses()));
    grid.gridSurvey;
    await vi.advanceTimersByTimeAsync(1000);

    expect(getNames(grid)).toEqual(createResponses(10).map(({ person }) => person));
    expect(getMatrix(grid).pageCount).toBe(3);
    expect(log.mock.calls).toEqual([["[]"], ["[]"]]);
  } finally {
    vi.useRealTimers();
    log.mockRestore();
  }
});
