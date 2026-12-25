import { Action, IAction, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { QuestionLocation } from "../../src/tables/config";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";
import { DataGridRow, detailsExtension, getExtensionActions, htmlElementComponent, searchExtension } from "../../src/tables/datagrid-adapters";
import "../../src/tables/extensions/columnextensions";
import { ITableExtension, TableExtensions } from "../../src/tables/extensions/tableextensions";
import { Table } from "../../src/tables/table";
import { Tabulator } from "../../src/tables/tabulator";
import { DocumentHelper } from "../../src/utils/documentHelper";

const json = {
  elements: [
    { type: "text", name: "name" },
    { type: "dropdown", name: "car", choices: [{ value: 1, text: "Audi" }, { value: 2, text: "BMW" }] },
    { type: "matrixdynamic", name: "trips", columns: [{ name: "city", cellType: "text" }] },
  ]
};
// without questions that are in details by default
const flatJson = { elements: json.elements.slice(0, 2) };
const getData = (): Array<any> => [
  { name: "Ann", car: 1, trips: [{ city: "Rome" }] },
  { name: "Bob", car: 2 },
  { name: "Cid", car: 1 },
];

function createGrid(options?: IDataGridOptions, data = getData(), surveyJson: any = json): DataGrid {
  return new DataGrid(new SurveyModel(surveyJson), data, options);
}
const getMatrix = (grid: DataGrid) => <QuestionMatrixDynamicModel>grid.gridSurvey.getQuestionByName("grid");
const getNames = (grid: DataGrid) => getMatrix(grid).visibleRows.map(row => row.getQuestionByName("name").value);
const getRows = (grid: DataGrid) => <Array<DataGridRow>>grid.getCreatedRows();
const getHeaderActions = (grid: DataGrid): Array<Action> => getMatrix(grid).getTitleToolbar().actions;
const getRowAction = (grid: DataGrid, index: number, id: string) => {
  const matrix = getMatrix(grid);
  return matrix.renderedTable.getRowAction(matrix.visibleRows[index], id);
};
const getDetailActions = (grid: DataGrid, index: number): Array<Action> => {
  const row = getMatrix(grid).visibleRows[index];
  row.showDetailPanel();
  return row.detailPanel.getFooterToolbar().actions;
};
const click = (action: IAction) => action.action(action);

// the registry can already have the extensions of Tabulator
let registry: { [location: string]: Array<ITableExtension> };
const register = (extension: any) => TableExtensions.registerExtension({ visibleIndex: 0, ...extension });
const createButton = (text: string, onClick: (e: any) => void = () => { }) => DocumentHelper.createButton(onClick, text, "sa-button");

beforeEach(() => {
  registry = (<any>TableExtensions).extensions;
  (<any>TableExtensions).extensions = {};
  // the grid always has its own extensions
  [searchExtension, detailsExtension].forEach(extension => TableExtensions.registerExtension(extension));
  DataGrid.renderSurvey = vi.fn((_, element) => { element.innerHTML = "<table></table>"; });
  DataGrid.unmountSurvey = vi.fn(element => { element.innerHTML = ""; });
});
afterEach(() => {
  (<any>TableExtensions).extensions = registry;
  vi.restoreAllMocks();
});

// as in examples/custom_tabulator.js
function registerDetailButtons(): void {
  register({
    location: "details", name: "showinsurvey", visibleIndex: 0,
    render: () => createButton("Show in Survey", e => e.stopPropagation()),
  });
  register({
    location: "details", name: "delete", visibleIndex: 1,
    render: (_: Table, opt: any) => createButton("Delete Result", e => { e.stopPropagation(); opt.row.remove(); }),
  });
}

test("buttons under the details, one removes the row", () => {
  registerDetailButtons();
  const data = getData();
  const grid = createGrid({}, data);
  const onRowRemoved = vi.fn();
  grid.onRowRemoved.add(onRowRemoved);
  const row = getRows(grid)[1];
  const actions = getDetailActions(grid, 1);
  expect(actions.map(({ id, title }) => ({ id, title }))).toEqual([
    { id: "sa-ext-showinsurvey", title: "Show in Survey" }, { id: "sa-ext-delete", title: "Delete Result" }]);

  click(actions[1]);
  expect(getNames(grid)).toEqual(["Ann", "Cid"]);
  expect(onRowRemoved).toHaveBeenCalledTimes(1);
  expect(onRowRemoved.mock.lastCall[1].row).toBe(row);
  expect(data).toHaveLength(3);

  // a second click on the same button
  click(actions[1]);
  expect(getNames(grid)).toEqual(["Ann", "Cid"]);
  expect(onRowRemoved).toHaveBeenCalledTimes(1);
});

test("a removed row and the selection are kept on column changes and refresh(), as in Tabulator", () => {
  const grid = createGrid();
  grid.render(document.createElement("div"));
  const [ann, bob] = getRows(grid);
  ann.remove();
  bob.toggleSelect();
  [() => grid.setColumnVisibility("car", false), () => grid.refresh()].forEach(change => {
    change();
    expect(getNames(grid)).toEqual(["Bob", "Cid"]);
    expect(getRows(grid)[0]).toBe(bob);
    expect(bob.getIsSelected()).toBe(true);
  });
});

test("refresh(true) reads the data again", () => {
  const grid = createGrid();
  grid.render(document.createElement("div"));
  getRows(grid)[0].remove();
  grid.refresh(true);

  expect(getNames(grid)).toEqual(["Ann", "Bob", "Cid"]);
});

test("refresh() draws a rendered grid once and works before the first render", () => {
  const grid = createGrid();
  grid.refresh();
  expect(DataGrid.renderSurvey).not.toHaveBeenCalled();
  expect(getNames(grid)).toHaveLength(3);

  grid.render(document.createElement("div"));
  grid.refresh();
  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(2);
});

test("a bulk action gets the rows selected on all pages", () => {
  // as the removerows extension
  register({
    location: "header", name: "removeselected",
    render: (table: Table) => createButton("Remove", () => {
      table.getCreatedRows().forEach(row => { if(row.getIsSelected()) row.remove(); });
    }),
  });
  const grid = createGrid({ pageSize: 2 });
  getRows(grid)[0].toggleSelect();
  grid.setPageNumber(2);
  getRows(grid)[2].toggleSelect();
  click(getHeaderActions(grid)[0]);

  expect(getNames(grid)).toEqual(["Bob"]);
});

test("destroyed rows leave no listeners", () => {
  const grid = createGrid();
  getRows(grid);
  const count = grid.onColumnsLocationChanged.length;
  for(let i = 0; i < 3; i++) {
    grid.refresh(true);
    getRows(grid);
  }

  expect(grid.onColumnsLocationChanged.length).toBe(count);
});

test("remove the only row of the last page", () => {
  const grid = createGrid({ pageSize: 2 });
  grid.setPageNumber(2);
  getRows(grid)[0].remove();

  expect(grid.getPageNumber()).toBe(1);
  expect(getNames(grid)).toEqual(["Ann", "Bob"]);
});

test("detail buttons are shown without detail columns", () => {
  expect(getMatrix(createGrid({}, getData(), flatJson)).detailPanelMode).toBe("none");

  registerDetailButtons();
  const grid = createGrid({}, getData(), flatJson);
  expect(getMatrix(grid).detailPanelMode).toBe("underRow");
  expect(getRowAction(grid, 0, "show-detail")).toBeTruthy();
  expect(getDetailActions(grid, 0).map(a => a.title)).toEqual(["Show in Survey", "Delete Result"]);
  // survey-js-ui doesn't draw a panel, and its actions, without visible content
  expect(getMatrix(grid).visibleRows[0].detailPanel.renderedIsContentVisible).toBe(true);
});

test("header and footer buttons are title actions, a click calls the handler once", () => {
  const onClick = vi.fn();
  register({ location: "footer", name: "f", render: () => createButton("Footer") });
  register({ location: "header", name: "second", visibleIndex: 2, render: () => createButton("Second") });
  register({ location: "header", name: "first", visibleIndex: 1, render: () => createButton("First", onClick) });
  register({ location: "header", name: "hidden", visibleIndex: -1, render: () => createButton("Hidden") });
  register({ location: "header", name: "nothing", render: () => null });
  const actions = getHeaderActions(createGrid());
  expect(actions.map(a => a.id)).toEqual(["sa-ext-first", "sa-ext-second", "sa-ext-f"]);

  click(actions[0]);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test("title is the text, aria-label or title and is updated on click", () => {
  register({ location: "header", name: "icon", render: () => DocumentHelper.createSvgButton("check-24x24", "Check") });
  register({
    location: "header", name: "toggle", visibleIndex: 1, render: () => {
      const button = document.createElement("button");
      button.textContent = "On";
      button.onclick = () => { button.textContent = "Off"; };
      return button;
    }
  });
  register({
    location: "header", name: "titled", visibleIndex: 2, render: () => {
      const button = document.createElement("button");
      button.title = "Print";
      return button;
    }
  });
  const actions = getHeaderActions(createGrid());
  expect(actions.map(a => a.title)).toEqual(["Check", "On", "Print"]);

  click(actions[1]);
  expect(actions[1].title).toBe("Off");
});

test("an input is shown as it is", () => {
  const input = document.createElement("input");
  register({ location: "header", name: "input", render: () => input });
  const [action] = getHeaderActions(createGrid());

  expect(htmlElementComponent).toBe("sa-html-element");
  expect(action.id).toBe("sa-ext-input");
  expect(action.component).toBe("sa-html-element");
  expect(action.data).toBe(input);
});

test("getAction wins over render with the same name", () => {
  const action = new Action({ id: "own", title: "New" });
  const getAction = vi.fn(() => action);
  register({ location: "header", name: "b", getAction });
  register({ location: "header", name: "b", render: () => createButton("Old") });
  const grid = createGrid();

  expect(getExtensionActions(grid, "header", { a: 1 })).toEqual([action]);
  expect(getAction).toHaveBeenCalledWith(grid, { a: 1 });
  expect(getHeaderActions(grid)[0]).toBe(action);
  expect(getHeaderActions(grid)).toHaveLength(1);
});

test("a hidden getAction doesn't bring the old render back", () => {
  register({ location: "header", name: "b", visibleIndex: -1, getAction: () => ({ title: "New" }) });
  register({ location: "header", name: "b", render: () => createButton("Old") });

  expect(getHeaderActions(createGrid())).toHaveLength(0);
});

test("allowExtension always gets the row of row and details extensions", () => {
  registerDetailButtons();
  const grid = createGrid({}, getData(), flatJson);
  grid.allowExtension = ({ name }, options) => name !== "delete" || options.row.getRowData().name === "Bob";

  expect(getDetailActions(grid, 0).map(a => a.id)).toEqual(["sa-ext-showinsurvey"]);
  expect(getDetailActions(grid, 1).map(a => a.id)).toEqual(["sa-ext-showinsurvey", "sa-ext-delete"]);
});

test("allowExtension can forbid an extension", () => {
  register({ location: "header", name: "b", render: () => createButton("B") });
  const grid = createGrid();
  grid.allowExtension = () => false;

  expect(getExtensionActions(grid, "header")).toEqual([]);
});

test("row buttons get the row, the details button is the one of the matrix", () => {
  const onClick = vi.fn();
  register({ location: "row", name: "details", render: () => createButton("Details") });
  register({ location: "row", name: "b", visibleIndex: 1, render: (_: Table, { row }: any) => createButton("B", () => onClick(row)) });
  const grid = createGrid();

  expect(getRowAction(grid, 1, "show-detail")).toBeTruthy();
  expect(getRowAction(grid, 1, "sa-ext-details")).toBeUndefined();
  click(getRowAction(grid, 1, "sa-ext-b"));
  expect(onClick.mock.lastCall[0]).toBe(getRows(grid)[1]);

  // without details the matrix keeps its rows and gives them other records
  const flat = createGrid({ pageSize: 1 }, getData(), flatJson);
  getRowAction(flat, 0, "sa-ext-b");
  flat.setPageNumber(2);
  click(getRowAction(flat, 0, "sa-ext-b"));
  expect(onClick.mock.lastCall[0].getRowData().name).toBe("Bob");
});

test("unregisterExtension removes the action after refresh", () => {
  registerDetailButtons();
  register({ location: "header", name: "b", render: () => createButton("B") });
  const grid = createGrid({}, getData(), flatJson);
  expect(getHeaderActions(grid)).toHaveLength(1);

  TableExtensions.unregisterExtension("header", "b");
  TableExtensions.unregisterExtension("details", "delete");
  grid.refresh();
  expect(getHeaderActions(grid)).toHaveLength(0);
  expect(getDetailActions(grid, 0).map(a => a.id)).toEqual(["sa-ext-showinsurvey"]);

  TableExtensions.unregisterExtension("details", "showinsurvey");
  grid.refresh();
  expect(getMatrix(grid).detailPanelMode).toBe("none");
});

test("column extensions give one warning for each name", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => { });
  register({ location: "column", name: "pin", render: () => createButton("Pin") });
  register({ location: "columnfilter", name: "range", render: () => createButton("Range") });
  register({ location: "column", name: "off", visibleIndex: -1, render: () => createButton("Off") });
  const grid = createGrid();
  getRows(grid);
  grid.refresh();
  getRows(grid);

  expect(warn).toHaveBeenCalledTimes(2);
  expect(warn.mock.calls[0][0]).toContain("pin");
  expect(warn.mock.calls[1][0]).toContain("range");
});

test("no warning about the column buttons of Tabulator", () => {
  const { column, columnfilter } = registry;
  expect(column.length).toBeGreaterThan(0);
  Object.assign((<any>TableExtensions).extensions, { column, columnfilter });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => { });
  getRows(createGrid());

  expect(warn).not.toHaveBeenCalled();
});

test("row data and position", () => {
  const data = getData();
  const grid = createGrid({ onGetQuestionValue: options => { if(options.displayValue === "Bob") options.displayValue = "Bobby"; } }, data);
  grid.sortByColumn("name", "desc");
  const row = getRows(grid)[1];

  expect(row.getRowData()).toMatchObject({ name: "Bobby", car: "BMW" });
  expect(row.getRowData().surveyOriginalData).toBe(data[1]);
  expect(row.getDataPosition()).toBe(1);

  (<any>grid).data = () => { };
  expect(row.getDataPosition()).toBeNull();
});

test("row data doesn't change the developer's survey and doesn't call onGetQuestionValue", () => {
  const onGetQuestionValue = vi.fn();
  const survey = new SurveyModel(json);
  const grid = new DataGrid(survey, getData(), { onGetQuestionValue });
  const [row] = getRows(grid);
  survey.data = { name: "Own" };
  onGetQuestionValue.mockClear();

  expect(row.getRowData().name).toBe("Ann");
  expect(survey.data).toEqual({ name: "Own" });
  expect(onGetQuestionValue).not.toHaveBeenCalled();
});

test("row data is the same as in Tabulator", () => {
  const survey = new SurveyModel(json);
  const data = getData();
  const tabulator = new Tabulator(survey, data, <any>{});

  expect(getRows(new DataGrid(survey, data)).map(row => row.getRowData())).toEqual(tabulator.getTableData());
});

test("open and close details", () => {
  const grid = createGrid();
  const row = getRows(grid)[1];
  const matrixRow = getMatrix(grid).visibleRows[1];
  const onToggleDetails = vi.fn();
  row.onToggleDetails.add(onToggleDetails);

  row.openDetails();
  expect(matrixRow.isDetailPanelShowing).toBe(true);
  expect(onToggleDetails.mock.lastCall).toEqual([row, { isExpanded: true }]);
  row.closeDetails();
  expect(matrixRow.isDetailPanelShowing).toBe(false);
  expect(onToggleDetails.mock.lastCall).toEqual([row, { isExpanded: false }]);
  expect(onToggleDetails).toHaveBeenCalledTimes(2);

  // the button of the matrix
  click(getRowAction(grid, 1, "show-detail"));
  expect(onToggleDetails).toHaveBeenCalledTimes(3);
  row.toggleDetails();
  expect(matrixRow.isDetailPanelShowing).toBe(false);
});

test("selection survives a page change and a column change", () => {
  const grid = createGrid({ pageSize: 2 });
  grid.render(document.createElement("div"));
  const rows = getRows(grid);
  expect(rows).toHaveLength(2);
  rows[1].toggleSelect();
  grid.setPageNumber(2);
  expect(getRows(grid).map(row => row.getIsSelected())).toEqual([undefined, true, undefined]);

  grid.setPageNumber(1);
  expect(getRows(grid)[1]).toBe(rows[1]);
  grid.setColumnLocation("car", QuestionLocation.Row);
  expect(getRows(grid)[1]).toBe(rows[1]);
  expect(rows[1].getIsSelected()).toBe(true);
});

test("row element", () => {
  const grid = createGrid({ pageSize: 2 });
  const row = getRows(grid)[1];
  const tr = document.createElement("tr");
  const matrix = getMatrix(grid);
  matrix.renderedTable.rows.find(r => r.row === matrix.visibleRows[1] && !r.isErrorsRow).setRootElement(tr);
  expect(row.getElement()).toBe(tr);

  grid.setPageNumber(2);
  expect(row.getElement()).toBeUndefined();
});

test("Tabulator ignores an extension that has only getAction", () => {
  register({ location: "header", name: "h", getAction: () => ({ title: "H" }) });
  register({ location: "row", name: "r", getAction: () => ({ title: "R" }) });
  const tabulator = new Tabulator(new SurveyModel(flatJson), [], <any>{});
  const header = document.createElement("div");
  (<any>tabulator).extensions.render(header, "header");

  expect(header.children).toHaveLength(0);
  expect((<any>tabulator).getColumns().map((c: any) => c.field)).toEqual(["name", "car"]);
});

test("unregisterExtension removes one of the Tabulator extensions with the same name", () => {
  const first = { location: "header", name: "b", render: () => createButton("First") };
  const second = { location: "header", name: "b", render: () => createButton("Second") };
  [first, second].forEach(extension => TableExtensions.registerExtension(<ITableExtension>extension));
  TableExtensions.unregisterExtension("header", "b");

  expect(TableExtensions.findExtension("header", "b")).toBe(second);
  // without a location
  TableExtensions.unregisterExtension("", "b");
  expect(TableExtensions.findExtension("header", "b")).toBeNull();
});
