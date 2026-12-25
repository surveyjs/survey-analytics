import { IDataSource, QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel, toFilterTree } from "survey-core";
import { QuestionLocation } from "../../src/tables/config";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";
import { responseKey, wrapDataSource } from "../../src/tables/datagrid-data";
import { TableRow } from "../../src/tables/table";

const json = {
  elements: [
    { type: "text", name: "name", valueName: "person" },
    { type: "text", name: "age", inputType: "number" },
    { type: "dropdown", name: "car", choices: [{ value: 1, text: "BMW" }, { value: 2, text: "Audi" }], showCommentArea: true },
    { type: "imagepicker", name: "photo", choices: [{ value: "a", text: "Photo A" }] },
    { type: "matrixdynamic", name: "trips", columns: [{ name: "city", cellType: "text" }] },
  ]
};
const allCapabilities = { paging: true, filtering: true, sorting: true };
const createResponses = (count = 25): Array<any> => Array.from({ length: count }, (_, i) =>
  ({ id: i, person: "Person " + i, age: i, car: i % 2 + 1, "car-Comment": "Note " + i, photo: "a", date: new Date(2026, 0, i + 1), trips: [{ city: "City " + i }] }));

function createServer(responses = createResponses()) {
  return {
    capabilities: allCapabilities,
    read: vi.fn(({ skip, take }: any): any => Promise.resolve({ records: responses.slice(skip, take ? skip + take : undefined), total: responses.length })),
  };
}
const createGrid = (source: any, options?: IDataGridOptions, columns?: Array<any>) =>
  new DataGrid(new SurveyModel(json), source, options, columns);
const getMatrix = (grid: DataGrid) => <QuestionMatrixDynamicModel>grid.gridSurvey.getQuestionByName("grid");
const getFilter = (grid: DataGrid) => <QuestionFilterModel>grid.gridSurvey.getQuestionByName("filter");
const getNames = (grid: DataGrid) => getMatrix(grid).visibleRows.map(row => row.getValue("person"));
const getRowNames = (rows: Array<TableRow>) => rows.map(row => row.getRowData().name);
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const lastRequest = (server: any) => server.read.mock.calls[server.read.mock.calls.length - 1][0];

async function loadGrid(source: any, options?: IDataGridOptions): Promise<DataGrid> {
  const grid = createGrid(source, options);
  grid.gridSurvey;
  await settle();
  return grid;
}
async function goToPage(grid: DataGrid, page: number): Promise<void> {
  grid.setPageNumber(page);
  await settle();
}

beforeEach(() => {
  DataGrid.renderSurvey = vi.fn();
  DataGrid.unmountSurvey = vi.fn();
});

describe("wrapDataSource", () => {
  const toRecord = (response: any) => ({ value: response });
  const request = { skip: 0, take: 0, filter: "", sort: <Array<any>>[] };

  test.each([
    ["an array", [1, 2], [{ value: 1 }, { value: 2 }]],
    ["a page", { records: [1], total: 5 }, { records: [{ value: 1 }], total: 5 }],
    ["a page without total", { records: [1], hasMore: true }, { records: [{ value: 1 }], hasMore: true }],
    ["nothing", undefined, { records: [] }],
  ])("converts %s, directly and in a promise", async (_, answer: any, expected) => {
    expect(wrapDataSource({ read: () => answer }, toRecord).read(request)).toEqual(expected);
    expect(await wrapDataSource({ read: () => Promise.resolve(answer) }, toRecord).read(request)).toEqual(expected);
  });

  test("is read-only, and keeps capabilities and count", () => {
    const source: IDataSource = { capabilities: allCapabilities, keyField: "id", read: () => [], count: () => 7, insert: () => {}, update: () => {}, remove: () => {} };
    const wrapped = wrapDataSource(source, toRecord);

    expect(Object.keys(wrapped).sort()).toEqual(["capabilities", "count", "read"]);
    expect(wrapped.capabilities).toEqual(allCapabilities);
    expect(wrapped.count("")).toBe(7);
    expect("count" in wrapDataSource({ read: () => [] }, toRecord)).toBe(false);
  });

  test("calls class methods with the right this and doesn't change the object", () => {
    class Source implements IDataSource {
      private items = [1, 2];
      read() { return this.items; }
      count() { return this.items.length; }
    }
    const source = Object.freeze(new Source());
    const wrapped = wrapDataSource(source, toRecord);

    expect(wrapped.read(request)).toEqual([{ value: 1 }, { value: 2 }]);
    expect(wrapped.count("")).toBe(2);
  });
});

test("the first request and the first page", async () => {
  const server = createServer();
  const grid = await loadGrid(server);

  expect(server.read.mock.calls).toEqual([[{ skip: 0, take: 10, filter: "", sort: [] }]]);
  expect(getMatrix(grid).pageCount).toBe(3);
  expect(getNames(grid)).toHaveLength(10);
  expect(getMatrix(grid).visibleRows[1].getQuestionByName("car").displayValue).toBe("Audi");
  expect(getMatrix(grid).visibleRows[1].getQuestionByName("photo").displayValue).toBe("Photo A");
  expect(grid.getTableData()).toEqual([]);

  await goToPage(grid, 3);
  expect(lastRequest(server)).toEqual({ skip: 20, take: 10, filter: "", sort: [] });
  expect(getNames(grid)).toHaveLength(5);
});

test("a source without capabilities is read once and processed in the browser", async () => {
  const read = vi.fn(() => createResponses());
  const grid = await loadGrid({ read });
  grid.sortByColumn("age", "desc");
  grid.applyFilter("Person 1");

  expect(getNames(grid)).toEqual([19, 18, 17, 16, 15, 14, 13, 12, 11, 10].map(i => "Person " + i));
  expect(read).toHaveBeenCalledTimes(1);
});

test("sorts by valueName", async () => {
  const server = createServer();
  const grid = await loadGrid(server);
  grid.sortByColumn("name", "desc");

  expect(lastRequest(server).sort).toEqual([{ field: "person", direction: "desc" }]);
});

test("text columns can't be sorted or filtered", async () => {
  const server = createServer();
  const grid = await loadGrid(server);

  const sortable = getMatrix(grid).columns.filter(column => column.allowSort).map(column => column.name);
  expect(sortable).toEqual(["person", "age", "car"]);
  expect(getFilter(grid).getFilterFields().map(field => field.valueName)).toEqual(["person", "age", "car"]);

  const count = server.read.mock.calls.length;
  ["car-Comment", "carCommentText", "photo", "trips"].concat(grid.columns.map(c => c.name).filter(name => ["name", "age", "car"].indexOf(name) < 0))
    .forEach(name => {
      grid.sortByColumn(name, "asc");
      grid.applyColumnFilter(name, "a");
    });
  await settle();
  expect(server.read).toHaveBeenCalledTimes(count);
});

test("text columns in details can't be sorted or filtered, but show the text", async () => {
  const grid = createGrid(createServer());
  grid.setColumnLocation("photo", QuestionLocation.Row);
  grid.setColumnLocation("age", QuestionLocation.Row);
  grid.gridSurvey;
  await settle();

  expect(getMatrix(grid)["getSortFieldCandidates"]().map((item: any) => item.field)).toEqual(["person", "car", "age"]);
  expect(getFilter(grid).getFilterFields().map(field => field.valueName)).toEqual(["person", "car", "age"]);
  const row = getMatrix(grid).visibleRows[0];
  row.showDetailPanel();
  expect(row.detailPanel.getQuestionByName("photo").displayValue).toBe("Photo A");
});

test("array data can still be sorted and filtered by text", () => {
  const grid = createGrid(createResponses());

  expect(getMatrix(grid).columns.find(column => column.name === "photo").allowSort).toBe(true);
  expect(getFilter(grid).getFilterFields().map(field => field.name)).toContain("photo");
});

test("a search has no text columns", async () => {
  const server = createServer();
  const grid = await loadGrid(server);
  grid.applyFilter("BMW");
  await settle();

  const text = JSON.stringify(toFilterTree(lastRequest(server).filter));
  expect(text).toContain("person");
  expect(text).toContain("car");
  expect(text).not.toMatch(/photo|omment|trips/);
});

test("a column filter", async () => {
  const server = createServer();
  const grid = await loadGrid(server);
  grid.applyColumnFilter("name", "Ann");

  expect(lastRequest(server).filter).toBe("{person} contains 'Ann'");
});

test("a rejected read is reported and keeps the rows", async () => {
  const server = createServer();
  const grid = await loadGrid(server);
  const names = getNames(grid);
  const onError = vi.fn();
  grid.gridSurvey.onDataSourceError.add((_, { operation, error }) => onError(operation, error.message));

  server.read.mockImplementationOnce(() => Promise.reject(new Error("No connection")));
  await goToPage(grid, 2);
  expect(onError.mock.calls).toEqual([["read", "No connection"]]);
  expect(getNames(grid)).toEqual(names);

  await goToPage(grid, 2);
  expect(getNames(grid)[0]).toBe("Person 10");
});

test("a failed read shows a message, which can be turned off", async () => {
  const server = createServer();
  const grid = await loadGrid(server);
  const notify = vi.spyOn(grid.gridSurvey, "notify");
  server.read.mockImplementation(() => Promise.reject(new Error("No connection")));
  await goToPage(grid, 2);
  expect(notify.mock.calls).toEqual([["Failed to load the data.", "error"]]);

  const onError = vi.fn();
  grid.gridSurvey.onDataSourceError.clear();
  grid.gridSurvey.onDataSourceError.add(onError);
  await goToPage(grid, 2);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(notify).toHaveBeenCalledTimes(1);
});

test("a column change reads the same page with one request", async () => {
  const server = createServer();
  const grid = await loadGrid(server);
  grid.applyFilter("Person");
  grid.applyColumnFilter("age", "1");
  grid.sortByColumn("name", "desc");
  await settle();
  await goToPage(grid, 2);
  const request = lastRequest(server);
  expect(request).toMatchObject({ skip: 10, sort: [{ field: "person", direction: "desc" }] });
  server.read.mockClear();

  grid.setColumnVisibility("car", false);
  grid.gridSurvey;
  await settle();
  expect(server.read).toHaveBeenCalledTimes(1);
  expect(lastRequest(server)).toMatchObject({ skip: 10, take: 10, sort: request.sort });
  expect(lastRequest(server).filter).toContain("{age} contains '1'");
  expect(lastRequest(server).filter).toContain("{person} contains 'Person'");
  expect(grid.getPageNumber()).toBe(2);
  expect(getNames(grid)[0]).toBe("Person 10");
});

test.each(["refresh(true)", "refresh()", "resetState()", "state", "locale"])("%s reads a rendered grid once", async name => {
  const server = createServer();
  const grid = createGrid(server);
  grid.render(document.createElement("div"));
  await settle();
  server.read.mockClear();

  if(name === "refresh(true)") grid.refresh(true);
  if(name === "refresh()") grid.refresh();
  if(name === "resetState()") grid.resetState();
  if(name === "state") grid.state = { ...grid.state };
  if(name === "locale") grid.locale = "de";
  await settle();
  expect(server.read).toHaveBeenCalledTimes(1);
  expect(getNames(grid)).toHaveLength(10);
  grid.locale = "";
});

test("a loaded state doesn't sort the server by text", async () => {
  const arrayGrid = createGrid(createResponses());
  arrayGrid.sortByColumn("photo", "asc");
  const server = createServer();
  const grid = createGrid(server);
  grid.state = arrayGrid.state;
  grid.gridSurvey;

  expect(lastRequest(server).sort).toEqual([]);
});

test("a row has the texts and the response itself", async () => {
  const responses = createResponses();
  const grid = await loadGrid(createServer(responses));
  const row = grid.getCreatedRows()[1];

  expect(row.getRowData()).toMatchObject({ name: "Person 1", car: "Audi", photo: "Photo A" });
  expect(row.getRowData()[responseKey]).toBe(responses[1]);
  expect(row.getDataPosition()).toBeNull();
  row.openDetails();
  expect(getMatrix(grid).visibleRows[1].isDetailPanelShowing).toBe(true);
});

// the same as in Tabulator with a data function
test("created rows and the selection are kept on paging, a page read again has new rows", async () => {
  const grid = await loadGrid(createServer(createResponses(4)), { pageSize: 2 });
  grid.getCreatedRows()[0].toggleSelect();
  await goToPage(grid, 2);
  expect(getRowNames(grid.getCreatedRows())).toEqual(["Person 0", "Person 1", "Person 2", "Person 3"]);

  await goToPage(grid, 1);
  const rows = grid.getCreatedRows();
  expect(getRowNames(rows)).toEqual(["Person 0", "Person 1", "Person 2", "Person 3", "Person 0", "Person 1"]);
  expect(rows.map(row => !!row.getIsSelected())).toEqual([true, false, false, false, false, false]);
});

test("rows read again after a column change replace the old ones", async () => {
  const grid = await loadGrid(createServer(createResponses(2)));
  grid.getCreatedRows()[0].toggleSelect();
  grid.setColumnVisibility("car", false);
  grid.gridSurvey;
  await settle();

  expect(getRowNames(grid.getCreatedRows())).toEqual(["Person 0", "Person 1"]);
  expect(grid.getCreatedRows().some(row => row.getIsSelected())).toBe(false);
});

test("a removed row is hidden until the page is read again, nothing is sent to the server", async () => {
  const server = { ...createServer(createResponses(4)), keyField: "id", remove: vi.fn() };
  const grid = await loadGrid(server, { pageSize: 2 });
  const onRowRemoved = vi.fn();
  grid.onRowRemoved.add(onRowRemoved);

  grid.getCreatedRows()[0].remove();
  expect(getNames(grid)).toEqual(["Person 1"]);
  expect(getRowNames(grid.getCreatedRows())).toEqual(["Person 1"]);
  grid.getCreatedRows()[0].remove();
  expect(getNames(grid)).toEqual([]);
  expect(onRowRemoved).toHaveBeenCalledTimes(2);
  await settle();
  expect(server.read).toHaveBeenCalledTimes(1);
  expect(server.remove).not.toHaveBeenCalled();

  await goToPage(grid, 2);
  expect(getNames(grid)).toEqual(["Person 2", "Person 3"]);
  await goToPage(grid, 1);
  expect(getNames(grid)).toEqual(["Person 0", "Person 1"]);
});

test("a row of another page can be removed", async () => {
  const grid = await loadGrid(createServer(createResponses(4)), { pageSize: 2 });
  const row = grid.getCreatedRows()[0];
  await goToPage(grid, 2);
  row.remove();

  expect(getNames(grid)).toEqual(["Person 2", "Person 3"]);
  expect(getRowNames(grid.getCreatedRows())).toEqual(["Person 1", "Person 2", "Person 3"]);
});

test("records of pages without created rows are not kept", async () => {
  const grid = await loadGrid(createServer(createResponses(100)));
  for(let page = 2; page <= 10; page++) {
    await goToPage(grid, page);
  }

  // the current page and the one before it
  expect(grid["loadedById"].size).toBeLessThanOrEqual(20);
  expect(getRowNames(grid.getCreatedRows())[0]).toBe("Person 90");
});

describe("a late answer", () => {
  function createSlowServer() {
    const requests: Array<{ resolve: (answer: any) => void, reject: (error: any) => void }> = [];
    return { requests, capabilities: allCapabilities, read: vi.fn(() => new Promise((resolve, reject) => { requests.push({ resolve, reject }); })) };
  }
  const answer = (name: string) => ({ records: [{ person: name }], total: 1 });

  test.each(["resolved", "rejected"])("%s after a column change", async result => {
    const server = createSlowServer();
    const grid = createGrid(server);
    const onError = vi.fn();
    grid.gridSurvey.onDataSourceError.add(onError);
    grid.setColumnVisibility("car", false);
    grid.gridSurvey.onDataSourceError.add(onError);
    expect(server.requests).toHaveLength(2);

    server.requests[1].resolve(answer("New"));
    await settle();
    if(result === "resolved") {
      server.requests[0].resolve(answer("Old"));
    } else {
      server.requests[0].reject(new Error("Old"));
    }
    await settle();
    expect(getNames(grid)).toEqual(["New"]);
    expect(getRowNames(grid.getCreatedRows())).toEqual(["New"]);
    expect(onError).not.toHaveBeenCalled();
  });

  test("after destroy()", async () => {
    const server = createSlowServer();
    const grid = createGrid(server);
    grid.render(document.createElement("div"));
    grid.destroy();
    server.requests[0].resolve(answer("Late"));
    await settle();

    expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);
    grid.render(document.createElement("div"));
    expect(getNames(grid)).toEqual(["Late"]);
  });
});
