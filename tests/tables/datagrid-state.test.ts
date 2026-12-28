import { QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { QuestionLocation } from "../../src/tables/config";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";

const json = {
  elements: [
    { type: "text", name: "name" },
    { type: "dropdown", name: "car", choices: [{ value: 1, text: "Audi" }, { value: 2, text: "BMW" }] },
    { type: "matrixdynamic", name: "trips", columns: [{ name: "city", cellType: "text" }] },
  ]
};
const getData = (): Array<any> => [
  { name: "O'Neil", car: 1, trips: [{ city: "Rome" }] },
  { name: "Smith \\ Co", car: 2, trips: [{ city: "Oslo" }] },
  { name: "Adams", car: 1 },
];

function createGrid(options?: IDataGridOptions, data = getData(), surveyJson: any = json): DataGrid {
  return new DataGrid(new SurveyModel(surveyJson), data, options);
}
const getMatrix = (grid: DataGrid) => <QuestionMatrixDynamicModel>grid.gridSurvey.getQuestionByName("grid");
const getFilter = (grid: DataGrid) => <QuestionFilterModel>grid.gridSurvey.getQuestionByName("filter");
const getValues = (grid: DataGrid, name: string) => getMatrix(grid).visibleRows.map(row => row.getQuestionByName(name).value);
const getColumnNames = (grid: DataGrid) => getMatrix(grid).columns.map(c => c.name);
const getSort = (grid: DataGrid) => getMatrix(grid).sortCriteria.map(({ field, direction }) => ({ field, direction }));
const save = (grid: DataGrid) => JSON.parse(JSON.stringify(grid.state));
const watchState = (grid: DataGrid) => {
  const onStateChanged = vi.fn();
  grid.onStateChanged.add(onStateChanged);
  return onStateChanged;
};

beforeEach(() => {
  DataGrid.renderSurvey = vi.fn((_, element) => { element.innerHTML = "<table></table>"; });
  DataGrid.unmountSurvey = vi.fn(element => { element.innerHTML = ""; });
});

test("search by choice text", () => {
  const grid = createGrid();
  grid.applyFilter("BMW");

  expect(getValues(grid, "car")).toEqual([2]);
});

test("column filter escapes quotes, backslashes are literal", () => {
  const grid = createGrid();
  grid.applyColumnFilter("name", "O'Neil");
  expect(getValues(grid, "name")).toEqual(["O'Neil"]);

  grid.applyColumnFilter("name", "h \\ C");
  expect(getValues(grid, "name")).toEqual(["Smith \\ Co"]);

  // survey-core can't parse a string that ends with a backslash
  grid.applyColumnFilter("name", "Smith \\");
  expect(getValues(grid, "name")).toEqual(["Smith \\ Co"]);

  grid.applyColumnFilter("name", "");
  expect(getValues(grid, "name")).toHaveLength(3);
});

test("a column in details is filtered and sorted by its text", () => {
  const grid = createGrid();
  grid.applyColumnFilter("trips", "Oslo");
  expect(getValues(grid, "name")).toEqual(["Smith \\ Co"]);

  grid.applyColumnFilter("trips", "");
  grid.sortByColumn("trips", "desc");
  expect(getSort(grid)).toEqual([{ field: "trips_text", direction: "desc" }]);
});

test("sort by column name", () => {
  const grid = createGrid({}, [{ m: { r: "b" } }, { m: { r: "a" } }],
    { elements: [{ type: "matrix", name: "m", rows: ["r"], columns: ["a", "b"] }] });
  grid.sortByColumn("m.r", "asc");

  expect(getSort(grid)).toEqual([{ field: "m.r", direction: "asc" }]);
  expect(getValues(grid, "m.r")).toEqual(["a", "b"]);
});

test("sort and filters are kept on rebuild", () => {
  const grid = createGrid();
  grid.sortByColumn("name", "desc");
  grid.applyColumnFilter("name", "m");
  grid.setColumnVisibility("car", false);

  expect(getSort(grid)).toEqual([{ field: "name", direction: "desc" }]);
  expect(getValues(grid, "name")).toEqual(["Smith \\ Co", "Adams"]);
});

test("save and load the state", () => {
  const grid = createGrid({ pageSize: 2 });
  grid.sortByColumn("name", "desc");
  grid.applyFilter("m");
  grid.setColumnWidth("name", 120);
  grid.setColumnVisibility("car", false);
  grid.setColumnLocation("trips", QuestionLocation.Column);
  const state = save(grid);
  expect(state.view).toBe("datagrid");

  const other = createGrid();
  other.state = state;

  expect(getSort(other)).toEqual([{ field: "name", direction: "desc" }]);
  expect(getFilter(other).searchString).toBe("m");
  expect(getMatrix(other).columns.map(c => c.width)).toEqual(["120px", ""]);
  expect(getColumnNames(other)).toEqual(["name", "trips_text"]);
  expect(getValues(other, "name")).toEqual(["Smith \\ Co", "O'Neil"]);
  expect(other.getPageSize()).toBe(2);
  expect(save(other)).toEqual(state);
});

test("load a state into a rendered grid", () => {
  const source = createGrid();
  source.sortByColumn("name", "asc");
  const state = save(source);

  const grid = createGrid();
  grid.render(document.createElement("div"));
  grid.applyFilter("BMW");
  const onStateChanged = watchState(grid);
  vi.mocked(DataGrid.renderSurvey).mockClear();
  grid.state = state;

  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);
  expect(vi.mocked(DataGrid.renderSurvey).mock.lastCall[0]).toBe(grid.gridSurvey);
  expect(getFilter(grid).searchString).toBe("");
  expect(getValues(grid, "name")).toEqual(["Adams", "O'Neil", "Smith \\ Co"]);
  expect(onStateChanged).not.toHaveBeenCalled();
});

test("a partial state keeps the sort and the search", () => {
  const grid = createGrid();
  grid.sortByColumn("name", "asc");
  grid.applyFilter("Audi");
  grid.state = { pageSize: 5 };

  expect(getSort(grid)).toEqual([{ field: "name", direction: "asc" }]);
  expect(getFilter(grid).searchString).toBe("Audi");
});

test("a loaded state clears the column filter and goes to the first page", () => {
  [false, true].forEach(isRendered => {
    const grid = createGrid({ pageSize: 1 });
    if(isRendered) grid.render(document.createElement("div"));
    grid.applyColumnFilter("name", "m");
    grid.setPageNumber(2);
    grid.state = { pageSize: 1 };

    expect(getMatrix(grid).filterExpression).toBe("");
    expect(grid.getPageNumber()).toBe(1);
    expect(getValues(grid, "name")).toEqual(["O'Neil"]);
  });
});

test("a state with an unknown sort field is loaded", () => {
  const grid = createGrid();
  grid.state = { view: "datagrid", sort: [{ field: "gone", direction: "asc" }] };

  expect(getValues(grid, "name")).toHaveLength(3);
});

test("a Tabulator state leaves nested answers in details", () => {
  const { elements } = createGrid().state;
  elements.forEach(element => { element.location = QuestionLocation.Column; });

  const grid = createGrid();
  grid.state = { elements };
  expect(getColumnNames(grid)).toEqual(["name", "car"]);

  grid.state = { elements, view: "datagrid" };
  expect(getColumnNames(grid)).toEqual(["name", "car", "trips_text"]);
});

test("reset clears sort, filters and page", () => {
  [false, true].forEach(isRendered => {
    const grid = createGrid({ pageSize: 1 });
    if(isRendered) grid.render(document.createElement("div"));
    grid.sortByColumn("name", "asc");
    grid.applyFilter("Audi");
    grid.applyColumnFilter("name", "a");
    grid.setPageNumber(2);
    grid.resetState();

    expect(getSort(grid)).toEqual([]);
    expect(getFilter(grid).searchString).toBe("");
    expect(getMatrix(grid).filterExpression).toBe("");
    expect(grid.getPageNumber()).toBe(1);
  });
});

test("onStateChanged fires once for a sort, a search and hiding a column", () => {
  const grid = createGrid();
  grid.render(document.createElement("div"));
  grid.gridSurvey.getAllQuestions();
  const onStateChanged = watchState(grid);

  // a click on a column header
  getMatrix(grid).toggleSort("name");
  expect(onStateChanged).toHaveBeenCalledTimes(1);
  expect(onStateChanged.mock.lastCall[1].sort).toEqual([{ field: "name", direction: "asc" }]);

  getFilter(grid).searchString = "Audi";
  expect(onStateChanged).toHaveBeenCalledTimes(2);
  expect(onStateChanged.mock.lastCall[1].filter.filter.searchString).toBe("Audi");

  grid.setColumnVisibility("car", false);
  expect(onStateChanged).toHaveBeenCalledTimes(3);

  // the survey created by the rebuild is watched too
  getMatrix(grid).toggleSort("name");
  expect(onStateChanged).toHaveBeenCalledTimes(4);
});

test("moving a column draws the grid once", () => {
  const grid = createGrid();
  grid.render(document.createElement("div"));
  vi.mocked(DataGrid.renderSurvey).mockClear();
  grid.moveColumn(0, 1);

  expect(getColumnNames(grid)).toEqual(["car", "name"]);
  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);
});

test("render again unmounts the previous rendering", () => {
  const grid = createGrid();
  const first = document.createElement("div");
  grid.render(first);
  const container = first.querySelector(".sa-datagrid");
  grid.render(document.createElement("div"));

  expect(DataGrid.unmountSurvey).toHaveBeenCalledWith(container);
  expect(first.innerHTML).toBe("");
});

test("undefined page size is 10", () => {
  expect(createGrid({ pageSize: undefined }).getPageSize()).toBe(10);
});

test("a question can be named gridTexts", () => {
  const grid = createGrid({ onGetQuestionValue: () => { } }, [{ gridTexts: "a" }], { elements: [{ type: "text", name: "gridTexts" }] });

  expect(getMatrix(grid).visibleRows[0].getQuestionByName("gridTexts").displayValue).toBe("a");
});

test("theme before and after render", () => {
  const theme = { cssVariables: { "--sjs2-base-unit-radius": "1px" } };
  const baseTheme = { cssVariables: { "--sjs2-base-unit-size": "2px" } };
  const grid = createGrid();
  grid.applyTheme(theme, baseTheme);
  grid.render(document.createElement("div"));
  expect(grid.gridSurvey.themeVariables).toMatchObject({ "--sjs2-base-unit-radius": "1px", "--sjs2-base-unit-size": "2px" });

  grid.applyTheme({ cssVariables: { "--sjs2-base-unit-radius": "3px" } });
  expect(grid.gridSurvey.themeVariables["--sjs2-base-unit-radius"]).toBe("3px");

  grid.setColumnVisibility("car", false);
  expect(grid.gridSurvey.themeVariables["--sjs2-base-unit-radius"]).toBe("3px");
});

describe("several column changes at once", () => {
  function watch(grid: DataGrid) {
    grid.render(document.createElement("div"));
    vi.mocked(DataGrid.renderSurvey).mockClear();
    return watchState(grid);
  }

  test("nested changes give one redraw and one event", () => {
    const grid = createGrid();
    const onStateChanged = watch(grid);
    grid["changeColumns"](() => {
      grid["changeColumns"](() => grid.setColumnVisibility("car", false));
      grid.hideAllColumns();
      grid.setColumnVisibility("name", true);
    });

    expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);
    expect(onStateChanged).toHaveBeenCalledTimes(1);
    expect(getColumnNames(grid)).toEqual(["name"]);
  });

  test("the grid is drawn again after an error", () => {
    const grid = createGrid();
    const onStateChanged = watch(grid);
    expect(() => grid["changeColumns"](() => {
      grid.setColumnVisibility("car", false);
      throw new Error("Failed");
    })).toThrow("Failed");

    expect(getColumnNames(grid)).not.toContain("car");
    expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);
    expect(onStateChanged).toHaveBeenCalledTimes(1);
  });
});
