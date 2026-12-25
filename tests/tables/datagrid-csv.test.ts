import { Action, QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { QuestionLocation } from "../../src/tables/config";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";
import { escapeCellFormula, toCsv } from "../../src/tables/datagrid-csv";
import "../../src/tables/datagrid-extensions";
import { createLegacyDataSource } from "../../src/tables/datagrid-legacy-data";
import { TableExtensions } from "../../src/tables/extensions/tableextensions";
// eslint-disable-next-line surveyjs/no-imports-from-entries
import { Tabulator } from "../../src/entries/tabulator-umd";

vi.mock("tabulator-tables", async () => {
  const tabulatorModule = await vi.importActual<any>("tabulator-tables");
  return { default: tabulatorModule.TabulatorFull || tabulatorModule.Tabulator };
});

const json = {
  elements: [
    { type: "text", name: "name", title: "Name" },
    { type: "text", name: "age", inputType: "number" },
    { type: "dropdown", name: "car", choices: [{ value: 1, text: "Audi" }, { value: 2, text: "BMW" }] },
  ]
};
const names = ["Kim", "Ann", "Bob", "Eve", "Cid", "Dan", "Fay"];
const getData = (): Array<any> => names.map((name, i) => ({ name, age: 20 + i, car: i % 2 + 1 }));

const createGrid = (data: any = getData(), options?: IDataGridOptions, surveyJson: any = json) =>
  new DataGrid(new SurveyModel(surveyJson), data, options);
const getMatrix = (grid: DataGrid) => <QuestionMatrixDynamicModel>grid.gridSurvey.getQuestionByName("grid");
const getFilter = (grid: DataGrid) => <QuestionFilterModel>grid.gridSurvey.getQuestionByName("filter");
const getExportAction = (grid: DataGrid) => <Action>getMatrix(grid).getTitleToolbar().getActionById("sa-ext-export");
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
// for texts without line breaks
const parse = (csv: string) => csv.split("\r\n").map(line => line.slice(1, -1).split("\",\""));
const firstCells = async (grid: DataGrid) => parse(await grid.getCsv()).slice(1).map(row => row[0]);

beforeEach(() => {
  DataGrid.renderSurvey = vi.fn();
  DataGrid.unmountSurvey = vi.fn();
});
afterEach(() => { vi.restoreAllMocks(); });

test("toCsv quotes every value and ends rows with CRLF", () => {
  expect(toCsv(["A"], [["say \"hi\""], ["x\ny"]])).toBe("\"A\"\r\n\"say \"\"hi\"\"\"\r\n\"x\ny\"");
  expect(toCsv(["A", "B"], [["1", ""]], ";")).toBe("\"A\";\"B\"\r\n\"1\";\"\"");
});

test("formulas are escaped", async () => {
  expect(escapeCellFormula("=1+1")).toBe("'=1+1");
  expect(escapeCellFormula("a=1")).toBe("a=1");
  const grid = createGrid([{ name: "=1+1" }, { name: "-2" }, { name: "@x" }]);
  expect(await firstCells(grid)).toEqual(["'=1+1", "'-2", "'@x"]);
});

test("all matching rows from all pages, in the shown order; nothing is changed", async () => {
  // the file question is in details
  const grid = createGrid(getData(), { pageSize: 2 }, { elements: [...json.elements, { type: "file", name: "photo" }] });
  grid.sortByColumn("name", "asc");
  grid.applyColumnFilter("name", "a");
  grid.setPageNumber(2);
  const matrix = getMatrix(grid);
  const rows = grid.getCreatedRows();
  rows[0].toggleSelect();
  matrix.visibleRows[0].showDetailPanel();
  const loaded = grid["loadedById"].size;

  expect(await firstCells(grid)).toEqual(["Ann", "Dan", "Fay"]);
  expect(grid.getPageNumber()).toBe(2);
  expect(grid.getCreatedRows()).toEqual(rows);
  expect(rows[0].getIsSelected()).toBe(true);
  expect(matrix.visibleRows[0].isDetailPanelShowing).toBe(true);
  expect(grid["loadedById"].size).toBe(loaded);
  expect(grid["rowsById"].size).toBe(rows.length);
});

test("the search of the filter is applied", async () => {
  const grid = createGrid(getData(), { pageSize: 2 });
  grid.applyFilter("Bob");
  expect(await firstCells(grid)).toEqual(["Bob"]);
});

test("table columns only, in their order; removed rows are left out", async () => {
  const grid = createGrid(getData().slice(0, 2));
  grid.setColumnVisibility("age", false);
  grid.moveColumn(2, 0);
  expect(await grid.getCsv()).toBe(toCsv(["car", "Name"], [["Audi", "Kim"], ["BMW", "Ann"]]));
  grid.setColumnLocation("car", QuestionLocation.Row);
  grid.getCreatedRows()[0].remove();
  expect(await grid.getCsv()).toBe(toCsv(["Name"], [["Ann"]]));
});

test("onGetQuestionValue changes the exported texts", async () => {
  const grid = createGrid(getData().slice(0, 1), {
    onGetQuestionValue: opt => {
      if(opt.question?.name === "name") opt.displayValue = "Mr. " + opt.displayValue;
      if(opt.question?.name === "age") opt.displayValue = null;
    }
  });
  expect(parse(await grid.getCsv())[1]).toEqual(["Mr. Kim", "", "Audi"]);
});

test("the texts of loaded responses are not made again", async () => {
  const onGetQuestionValue = vi.fn();
  const grid = createGrid(getData(), { onGetQuestionValue });
  onGetQuestionValue.mockClear();
  await grid.getCsv();
  expect(onGetQuestionValue).not.toHaveBeenCalled();
});

describe("server", () => {
  const createSource = (answer?: (request: any) => any, capabilities: any = { paging: true, filtering: true, sorting: true }) => ({
    capabilities,
    read: vi.fn(answer || (({ skip, take }) => Promise.resolve({ records: getData().slice(skip, take ? skip + take : undefined), total: 7 }))),
  });

  test("the filter, the sort and take: 0 are sent", async () => {
    const source = createSource();
    const grid = createGrid(source, { pageSize: 2 });
    grid.sortByColumn("age", "desc");
    grid.applyColumnFilter("name", "a");
    await settle();
    const loaded = grid["loadedById"].size;

    expect((await firstCells(grid)).length).toBe(7);
    expect(source.read.mock.lastCall[0]).toEqual({ skip: 0, take: 0, filter: "{name} contains 'a'", sort: [{ field: "age", direction: "desc" }] });
    expect(grid["loadedById"].size).toBe(loaded);
  });

  test("restored sort and filter are sent before the first page is shown", async () => {
    const source = createSource();
    const grid = createGrid(source);
    grid.state = { sort: [{ field: "age", direction: "asc" }] };
    await grid.getCsv();
    expect(source.read.mock.lastCall[0]).toMatchObject({ take: 0, sort: [{ field: "age", direction: "asc" }] });
  });

  test("a source that doesn't page is filtered and sorted by the grid", async () => {
    const source = createSource(() => Promise.resolve(getData()), {});
    const grid = createGrid(source, { pageSize: 2 });
    grid.sortByColumn("name", "asc");
    grid.applyColumnFilter("name", "a");
    expect(await firstCells(grid)).toEqual(["Ann", "Dan", "Fay"]);
  });

  test("a source that can't sort is read whole", async () => {
    const source = createSource(({ take }) => Promise.resolve({ records: getData().slice(0, take || undefined), total: 7 }), { paging: true, filtering: true });
    const grid = createGrid(source, { pageSize: 2 });
    grid.sortByColumn("name", "asc");
    expect(await firstCells(grid)).toEqual([...names].sort());
  });

  test.each<[string, any]>([
    ["fewer records than total", { records: getData().slice(0, 2), total: 7 }],
    ["hasMore without total", { records: getData().slice(0, 2), hasMore: true }],
  ])("%s rejects", async (_, answer) => {
    const grid = createGrid(createSource(() => answer));
    await expect(grid.getCsv()).rejects.toThrow("take: 0");
  });

  // survey-core reads all records of these sources and keeps what it has if a read fails
  describe("a source that is read whole", () => {
    const page = () => ({ records: getData().slice(0, 2), total: 7 });
    const createUnsorted = (whole: () => any) => {
      const grid = createGrid(createSource(({ take }) => take ? page() : whole(), { paging: true }), { pageSize: 2 });
      grid.sortByColumn("name", "asc");
      return grid;
    };

    test.each<[string, () => DataGrid]>([
      ["doesn't page", () => createGrid(createSource(() => Promise.reject("Failed"), {}), { pageSize: 2 })],
      ["can't sort", () => createUnsorted(() => Promise.reject("Failed"))],
    ])("a failed read rejects: the source %s", async (_, create) => {
      const grid = create();
      await expect(grid.getCsv()).rejects.toBe("Failed");
      await expect(grid.getCsv()).rejects.toBe("Failed");
    });

    test.each<[string, () => DataGrid]>([
      ["doesn't page", () => createGrid(createSource(() => Promise.resolve(page()), {}))],
      ["can't sort", () => createUnsorted(() => Promise.resolve(page()))],
      ["answers with hasMore", () => createGrid(createSource(() => ({ records: getData(), hasMore: true }), {}))],
    ])("an incomplete read rejects: the source %s", async (_, create) => {
      await expect(create().getCsv()).rejects.toThrow("take: 0");
    });

    test("the data is read again after a failed read", async () => {
      let isBroken = true;
      const grid = createUnsorted(() => isBroken ? Promise.reject("Failed") : Promise.resolve(getData()));
      await expect(grid.getCsv()).rejects.toBe("Failed");
      isBroken = false;
      expect(await firstCells(grid)).toEqual([...names].sort());
    });

    test("a column change while the export waits", async () => {
      const answers: Array<(value: any) => void> = [];
      const grid = createGrid(createSource(() => new Promise(resolve => { answers.push(resolve); }), {}));
      grid.gridSurvey;
      const csv = grid.getCsv();
      grid.setColumnVisibility("age", false);
      answers.forEach(answer => answer(getData()));
      expect(parse(await csv).slice(1).map(row => row[0])).toEqual(names);
    });

    test("a late failure of a replaced read is ignored", async () => {
      let fail: (error: any) => void;
      const source = createSource(() => new Promise((_, reject) => { fail = reject; }), {});
      const grid = createGrid(source);
      grid.gridSurvey;
      const failFirst = fail;
      source.read.mockImplementation(() => Promise.resolve(getData()));
      grid.refresh(true);
      failFirst("Late");
      await settle();
      expect(await firstCells(grid)).toEqual(names);
      expect(source.read).toHaveBeenCalledTimes(2);
    });
  });

  test("an array answer is exported", async () => {
    const grid = createGrid(createSource(() => getData()));
    expect(await firstCells(grid)).toEqual(names);
  });
});

describe("data loading function", () => {
  const createFunction = (totalCount = 7) => vi.fn(({ offset, limit }: any) =>
    Promise.resolve({ data: getData().slice(0, totalCount).slice(offset, offset + limit), totalCount }));

  test("the export asks for all responses, also before the first page is read", async () => {
    const load = createFunction();
    const grid = createGrid(load, { pageSize: 2 });
    expect(await firstCells(grid)).toEqual(names);
    expect(load.mock.lastCall[0]).toMatchObject({ offset: 0, limit: 7 });
  });

  test("no responses: the function is not asked for all of them", async () => {
    const load = createFunction(0);
    const grid = createGrid(load);
    expect(await firstCells(grid)).toEqual([]);
    expect(load.mock.calls.every(([request]) => request.limit > 0)).toBe(true);
  });

  test("take: 0 with a known total of 0 returns nothing", async () => {
    const load = createFunction(0);
    const source = createLegacyDataSource(load, field => field);
    await source.read({ skip: 0, take: 10, filter: "", sort: [] });
    await expect(source.read({ skip: 0, take: 0, filter: "", sort: [] })).resolves.toEqual({ records: [], total: 0 });
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("without totalCount the export fails", async () => {
    const grid = createGrid(() => Promise.resolve({ data: getData() }));
    await expect(grid.getCsv()).rejects.toThrow("totalCount");
  });
});

describe("download", () => {
  let files: Array<{ name: string, blob: Blob }>;
  beforeEach(() => {
    files = [];
    let blob: Blob;
    window.URL.createObjectURL = vi.fn((value: Blob) => { blob = value; return "blob:x"; });
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      files.push({ name: this.download, blob });
    });
  });
  const readBytes = (blob: Blob) => new Promise<Uint8Array>(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(<ArrayBuffer>reader.result));
    reader.readAsArrayBuffer(blob);
  });

  test("results.csv with a byte order mark, getCsv() without it", async () => {
    const grid = createGrid();
    const csv = await grid.getCsv();
    expect(csv[0]).toBe("\"");
    await grid.download("csv");
    expect(files.map(file => file.name)).toEqual(["results.csv"]);
    const bytes = await readBytes(files[0].blob);
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(Buffer.from(bytes.slice(3)).toString("utf8")).toBe(csv);
  });

  test("the file address is valid for a minute", async () => {
    vi.useFakeTimers();
    try {
      await createGrid().download("csv");
      vi.advanceTimersByTime(59999);
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:x");
    } finally {
      vi.useRealTimers();
    }
  });

  test("the button downloads the file", async () => {
    const grid = createGrid();
    const action = getExportAction(grid);
    expect(action.title).toBe("Export as CSV");
    action.action(action);
    await settle();
    expect(files).toHaveLength(1);
  });

  test("no button without csv in downloadButtons, or after unregisterExtension", () => {
    expect(getExportAction(createGrid(getData(), { downloadButtons: ["xlsx"] }))).toBeNull();
    expect(getExportAction(createGrid(getData(), { downloadButtons: ["xlsx", "csv"] }))).toBeDefined();
    const extension = TableExtensions.findExtension("header", "export");
    TableExtensions.unregisterExtension("header", "export");
    try {
      expect(getExportAction(createGrid())).toBeNull();
    } finally {
      TableExtensions.registerExtension(extension);
    }
  });

  test("a failed export rejects and downloads nothing", async () => {
    const grid = createGrid(() => Promise.resolve({ error: "Failed" }));
    await expect(grid.download("csv")).rejects.toBe("Failed");
    expect(files).toHaveLength(0);
  });

  test("a failure of the button is reported by the grid survey", async () => {
    const grid = createGrid({ capabilities: { paging: true }, read: ({ take }: any) => take ? { records: [], total: 0 } : Promise.reject("Failed") });
    const onError = vi.fn();
    grid.gridSurvey.onDataSourceError.add((_, options) => onError(options.operation, options.error));
    const notify = vi.spyOn(grid.gridSurvey, "notify");
    const action = getExportAction(grid);
    action.action(action);
    await settle();
    expect(onError.mock.calls).toEqual([["read", "Failed"]]);
    expect(notify).toHaveBeenLastCalledWith("The export failed.", "error");
    expect(files).toHaveLength(0);
  });
});

describe("the same texts as in Tabulator", () => {
  const surveyJson = {
    elements: [
      { type: "text", name: "text", title: "<b>Text</b>" },
      { type: "text", name: "date", inputType: "date" },
      { type: "comment", name: "comment" },
      { type: "boolean", name: "bool", labelTrue: "Yep", labelFalse: "Nope" },
      { type: "rating", name: "rating" },
      { type: "radiogroup", name: "radio", choices: [{ value: "a", text: "Apple" }], showOtherItem: true, showCommentArea: true },
      { type: "checkbox", name: "check", choices: [{ value: 1, text: "One" }, { value: 2, text: "Two" }] },
      { type: "ranking", name: "rank", choices: ["x", "y"] },
      { type: "matrix", name: "matrix", columns: [{ value: 1, text: "Good" }], rows: ["Row"] },
      { type: "matrixdropdown", name: "dropdowns", columns: [{ name: "col", cellType: "text" }], rows: ["r1"] },
      { type: "multipletext", name: "multi", items: [{ name: "first" }] },
      { type: "expression", name: "expression", expression: "{rating} + 1" },
      { type: "image", name: "picture" },
      { type: "file", name: "photo" },
      { type: "signaturepad", name: "sign" },
      { type: "matrixdynamic", name: "trips", columns: [{ name: "city", title: "City", cellType: "dropdown", choices: [{ value: 1, text: "Rome" }] }] },
      { type: "paneldynamic", name: "panel", templateElements: [{ type: "text", name: "note" }] },
    ]
  };
  const responses = [
    {
      // eslint-disable-next-line surveyjs/eslint-plugin-i18n/only-english-or-code
      text: "=SUM(1)", date: "2026-01-31", comment: "Привет, \"мир\"\nline", bool: true, rating: 3, radio: "other", "radio-Comment": "Own",
      check: [1, 2], rank: ["y", "x"], matrix: { Row: 1 }, dropdowns: { r1: { col: "+1" } }, multi: { first: "a" },
      photo: [{ name: "a.png", content: "data:," }, { name: "b.png", content: "data:," }], sign: "data:,", trips: [{ city: 1 }], panel: [{ note: "n" }],
    },
    {},
    { bool: false, radio: "a", check: [] },
  ];

  async function getTabulatorCsv(options: any): Promise<string> {
    const tabulator = new Tabulator(new SurveyModel(surveyJson), responses, options);
    tabulator.render(document.body.appendChild(document.createElement("div")));
    await new Promise(resolve => setTimeout(resolve, 100));
    let contents: string;
    tabulator.tabulatorTables.options.downloadEncoder = (value: any) => { contents = value; return false; };
    tabulator.download("csv");
    await settle();
    tabulator.destroy();
    return contents;
  }

  // Tabulator quotes the same way, but ends rows with LF
  test.each<[string, any]>([
    ["default options", {}],
    ["split multi-select columns", { splitMultiSelectIntoColumns: true }],
    ["without nested tables, with values", { useNestedTables: false, useValuesAsLabels: true }],
  ])("%s", async (_, options) => {
    const grid = createGrid(responses, { ...options }, surveyJson);
    // Tabulator has all of them in the table
    grid.columns.forEach(column => grid.setColumnLocation(column.name, QuestionLocation.Column));
    const tabulatorCsv = await getTabulatorCsv({ ...options });
    const csv = await grid.getCsv();
    expect(csv.replace(/\r\n/g, "\n")).toBe(tabulatorCsv);
  });
});
