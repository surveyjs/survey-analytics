import { Action, ListModel, QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { QuestionLocation } from "../../src/tables/config";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";
import "../../src/tables/datagrid-extensions";
import { ITableExtension, TableExtensions } from "../../src/tables/extensions/tableextensions";

const json = {
  elements: [
    { type: "text", name: "name" },
    { type: "dropdown", name: "car", choices: ["Audi", "BMW"] },
  ]
};
const localizedJson = { elements: [{ type: "text", name: "name", title: { default: "Name", de: "Vorname" } }] };
const getData = (): Array<any> => [{ name: "Ann", car: "Audi" }, { name: "Bob", car: "BMW" }];

function createGrid(options?: IDataGridOptions, surveyJson: any = json): DataGrid {
  return new DataGrid(new SurveyModel(surveyJson), getData(), options);
}
function renderGrid(options?: IDataGridOptions, surveyJson: any = json): DataGrid {
  const grid = createGrid(options, surveyJson);
  grid.render(document.createElement("div"));
  return grid;
}
const getMatrix = (grid: DataGrid) => <QuestionMatrixDynamicModel>grid.gridSurvey.getQuestionByName("grid");
const getFilter = (grid: DataGrid) => <QuestionFilterModel>grid.gridSurvey.getQuestionByName("filter");
const getActions = (grid: DataGrid): Array<Action> => getMatrix(grid).getTitleToolbar().actions;
const getMenu = (grid: DataGrid, name: string) => getActions(grid).find(action => action.id === "sa-ext-" + name);
const getList = (grid: DataGrid, name: string) => <ListModel>getMenu(grid, name).data;
const getItems = (grid: DataGrid, name: string) => <Array<Action>>getList(grid, name).actions;
const getSelected = (grid: DataGrid, name: string) => getItems(grid, name)
  .filter(item => getList(grid, name).isItemSelected(item)).map(item => item.title);
// as a click on the menu item
const choose = (grid: DataGrid, name: string, title: string) => getList(grid, name).onItemClick(getItems(grid, name).find(item => item.title === title));
const getColumnNames = (grid: DataGrid) => getMatrix(grid).columns.map(column => column.name);
const getDetailNames = (grid: DataGrid) => getMatrix(grid).detailPanel.questions.map(question => question.name);

let registry: { [location: string]: Array<ITableExtension> };
beforeEach(() => {
  registry = (<any>TableExtensions).extensions;
  // unregisterExtension changes the arrays
  const copy: any = {};
  Object.keys(registry).forEach(location => { copy[location] = registry[location].slice(); });
  (<any>TableExtensions).extensions = copy;
  DataGrid.renderSurvey = vi.fn();
  DataGrid.unmountSurvey = vi.fn();
});
afterEach(() => {
  (<any>TableExtensions).extensions = registry;
});

test("menus for one and two languages", () => {
  expect(getActions(createGrid()).map(a => a.id)).toEqual(["sa-ext-export", "sa-ext-showcolumn", "sa-ext-showentries"]);
  expect(getActions(createGrid({}, localizedJson)).map(a => a.id)).toEqual(["sa-ext-export", "sa-ext-showcolumn", "sa-ext-changelocale", "sa-ext-showentries"]);
  expect(getActions(createGrid({ disableLocaleSwitch: true }, localizedJson)).map(a => a.id)).toEqual(["sa-ext-export", "sa-ext-showcolumn", "sa-ext-showentries"]);
});

test("a menu can be removed", () => {
  TableExtensions.unregisterExtension("header", "changelocale");

  expect(getMenu(createGrid({}, localizedJson), "changelocale")).toBeUndefined();
});

test("columns menu: three items for each column, the current ones are selected", () => {
  const grid = createGrid();

  expect(getMenu(grid, "showcolumn").title).toBe("Columns");
  expect(getItems(grid, "showcolumn").map(item => item.title)).toEqual([
    "name: In the table", "name: In details", "name: Hidden",
    "car: In the table", "car: In details", "car: Hidden",
  ]);
  expect(getSelected(grid, "showcolumn")).toEqual(["name: In the table", "car: In the table"]);
});

test.each([
  ["In the table", "In details", true, QuestionLocation.Row],
  ["In the table", "Hidden", false, QuestionLocation.Column],
  ["In details", "In the table", true, QuestionLocation.Column],
  ["In details", "Hidden", false, QuestionLocation.Column],
  ["Hidden", "In the table", true, QuestionLocation.Column],
  ["Hidden", "In details", false, QuestionLocation.Row],
])("columns menu: from '%s' to '%s'", (from, to, isVisible, location) => {
  const grid = renderGrid();
  choose(grid, "showcolumn", "car: " + from);
  const onStateChanged = vi.fn();
  grid.onStateChanged.add(onStateChanged);
  vi.mocked(DataGrid.renderSurvey).mockClear();

  choose(grid, "showcolumn", "car: " + to);
  const column = grid.getColumnByName("car");
  expect({ isVisible: column.isVisible, location: column.location }).toEqual({ isVisible, location });
  expect(onStateChanged).toHaveBeenCalledTimes(1);
  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);
  expect(getColumnNames(grid).includes("car")).toBe(to === "In the table");
  expect(getDetailNames(grid).includes("car")).toBe(to === "In details");
  expect(getSelected(grid, "showcolumn")).toContain("car: " + to);
  expect(getMenu(grid, "showcolumn").title).toBe("Columns");
});

test("columns menu: the current item changes nothing", () => {
  const grid = renderGrid();
  const onStateChanged = vi.fn();
  grid.onStateChanged.add(onStateChanged);
  const menu = getMenu(grid, "showcolumn");

  choose(grid, "showcolumn", "car: In the table");
  expect(onStateChanged).not.toHaveBeenCalled();
  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);
  expect(menu.title).toBe("Columns");
});

test.each(["Hidden", "In details"])("columns menu returns a column when all are '%s'", place => {
  const grid = createGrid();
  choose(grid, "showcolumn", "name: " + place);
  choose(grid, "showcolumn", "car: " + place);
  expect(getColumnNames(grid)).toEqual([]);

  choose(grid, "showcolumn", "car: In the table");
  expect(getColumnNames(grid)).toEqual(["car"]);
});

test("page size menu", () => {
  const grid = createGrid();
  const menu = getMenu(grid, "showentries");
  expect(menu.title).toBe("Entries on Page: 10");
  expect(getItems(grid, "showentries").map(item => item.title)).toEqual(["5", "10", "25", "50"]);
  expect(getSelected(grid, "showentries")).toEqual(["10"]);

  choose(grid, "showentries", "25");
  expect(grid.getPageSize()).toBe(25);
  expect(getMatrix(grid).pageSize).toBe(25);
  expect(getSelected(grid, "showentries")).toEqual(["25"]);
  expect(menu.title).toBe("Entries on Page: 25");

  choose(grid, "showentries", "25");
  expect(menu.title).toBe("Entries on Page: 25");

  // the size is not lost when the grid is created again
  grid.setColumnVisibility("car", false);
  expect(getMatrix(grid).pageSize).toBe(25);
  expect(getMenu(grid, "showentries").title).toBe("Entries on Page: 25");
});

test("page size menu follows setPageSize", () => {
  const grid = createGrid();
  const menu = getMenu(grid, "showentries");
  grid.setPageSize(7);

  expect(menu.title).toBe("Entries on Page: 7");
  expect(getItems(grid, "showentries").map(item => item.title)).toEqual(["5", "7", "10", "25", "50"]);
  expect(getSelected(grid, "showentries")).toEqual(["7"]);
});

test("page size menu has the current size and the list of the developer", () => {
  expect(getItems(createGrid({ pageSize: 75 }), "showentries").map(item => item.title)).toEqual(["5", "10", "25", "50", "75"]);

  const grid = createGrid();
  grid.paginationSizeSelector = [20, 1];
  expect(getItems(grid, "showentries").map(item => item.title)).toEqual(["1", "10", "20"]);
});

test("no page size menu without paging", () => {
  expect(getMenu(createGrid({ paginationEnabled: false }), "showentries")).toBeUndefined();
});

test("language menu", () => {
  const grid = renderGrid({}, localizedJson);
  expect(getMenu(grid, "changelocale").title).toBe("Change Locale");
  expect(getSelected(grid, "changelocale")).toEqual(["English"]);

  choose(grid, "changelocale", "de");
  expect(grid.survey.locale).toBe("de");
  expect(getMatrix(grid).columns[0].title).toBe("Vorname");
  expect(getSelected(grid, "changelocale")).toEqual(["de"]);
  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(2);

  choose(grid, "changelocale", "English");
  expect(getSelected(grid, "changelocale")).toEqual(["English"]);
});

test("search box and details can be removed", () => {
  const rowJson = { elements: [...json.elements, { type: "file", name: "photo" }] };
  expect(getFilter(createGrid()).showSearchBar).toBe(true);
  expect(getMatrix(createGrid({}, rowJson)).detailPanelMode).toBe("underRow");

  TableExtensions.unregisterExtension("header", "filter");
  TableExtensions.unregisterExtension("row", "details");
  const grid = createGrid({}, rowJson);
  expect(getFilter(grid).showSearchBar).toBe(false);
  expect(getMatrix(grid).detailPanelMode).toBe("none");

  // applyFilter() works without the search box
  grid.applyFilter("BMW");
  grid.setColumnVisibility("name", false);
  expect(getFilter(grid).searchString).toBe("BMW");
  expect(getMatrix(grid).visibleRows).toHaveLength(1);
});

test("a search box of the developer replaces the built-in one", () => {
  TableExtensions.unregisterExtension("header", "filter");
  TableExtensions.registerExtension({ location: "header", name: "filter", visibleIndex: 0, render: () => document.createElement("input") });
  const grid = createGrid();

  expect(getFilter(grid).showSearchBar).toBe(false);
  expect(getMenu(grid, "filter")).toBeTruthy();
});

// in ES modules both table views register their extensions in one registry
describe.each(["Tabulator", "DataGrid"])("unregisterExtension when %s is imported first", first => {
  function registerTabulatorExtension(name: string, element: string): void {
    const extension = { location: "header", name, visibleIndex: 0, render: () => document.createElement(element) };
    const header = TableExtensions.getExtensions("header");
    (<any>TableExtensions).extensions.header = first === "Tabulator" ? [extension, ...header] : [...header, extension];
  }
  const count = (name: string) => TableExtensions.getExtensions("header").filter(extension => extension.name === name).length;

  test("removes a menu from both views", () => {
    registerTabulatorExtension("showcolumn", "div");
    TableExtensions.unregisterExtension("header", "showcolumn");

    expect(getMenu(createGrid(), "showcolumn")).toBeUndefined();
    expect(count("showcolumn")).toBe(0);
  });

  test("removes the search box from both views", () => {
    registerTabulatorExtension("filter", "input");
    TableExtensions.unregisterExtension("header", "filter");
    const grid = createGrid();

    expect(getFilter(grid).showSearchBar).toBe(false);
    expect(getMenu(grid, "filter")).toBeUndefined();
    expect(count("filter")).toBe(0);
  });
});
