import { ComponentCollection, QuestionFilterModel, QuestionMatrixDynamicModel, QuestionPanelDynamicModel, SurveyModel } from "survey-core";
import { QuestionLocation } from "../../src/tables/config";
import { responseKey } from "../../src/tables/datagrid-data";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";

const json = {
  elements: [
    { type: "text", name: "age", inputType: "number" },
    { type: "dropdown", name: "car", title: { default: "Car", de: "Auto" }, choices: [{ value: 1, text: "BMW" }, { value: 2, text: { default: "Other", de: "Andere" } }] },
    { type: "matrixdynamic", name: "trips", columns: [{ name: "city", title: "City", cellType: "text" }, { name: "days", cellType: "text" }] },
    { type: "file", name: "photos" },
    { type: "signaturepad", name: "sign" },
  ]
};
const getData = (): Array<any> => [
  { age: 25, car: 1, trips: [{ city: "Rome", days: 2 }, { city: "Oslo", days: 5 }], photos: [{ name: "a.png", content: "data:a" }, { name: "b.png", content: "data:b" }], sign: "data:sign" },
  { age: 100, car: 2 },
  { age: 9, car: 1 },
];

function createGrid(options?: IDataGridOptions, data = getData(), surveyJson: any = json): DataGrid {
  return new DataGrid(new SurveyModel(surveyJson), data, options);
}
const getMatrix = (grid: DataGrid) => <QuestionMatrixDynamicModel>grid.gridSurvey.getQuestionByName("grid");
const getFilter = (grid: DataGrid) => <QuestionFilterModel>grid.gridSurvey.getQuestionByName("filter");
const getCell = (grid: DataGrid, row: number, name: string) => getMatrix(grid).visibleRows[row].getQuestionByName(name);
const getValues = (grid: DataGrid, name: string) => getMatrix(grid).visibleRows.map(row => row.getQuestionByName(name).value);
const getColumnNames = (grid: DataGrid) => getMatrix(grid).columns.map(c => c.name);
const getDetailNames = (grid: DataGrid) => getMatrix(grid).detailPanel.questions.map(q => q.name);
const sortBy = (grid: DataGrid, field: string) => { getMatrix(grid).sortCriteria = [{ field, direction: "asc" }]; };

beforeEach(() => {
  DataGrid.renderSurvey = vi.fn((_, element) => { element.innerHTML = "<table></table>"; });
  DataGrid.unmountSurvey = vi.fn(element => { element.innerHTML = ""; });
});

test("shows real values and texts", () => {
  const grid = createGrid();

  expect(getCell(grid, 0, "age").value).toBe(25);
  expect(getCell(grid, 0, "car").value).toBe(1);
  expect(getCell(grid, 0, "car").displayValue).toBe("BMW");
});

test("numbers sort as numbers", () => {
  const grid = createGrid();
  sortBy(grid, "age");

  expect(getValues(grid, "age")).toEqual([9, 25, 100]);
});

test("allowSorting: false turns off sorting for users, but not in code", () => {
  expect(getMatrix(createGrid()).allowSort).toBe(true);
  expect(getMatrix(createGrid({ allowSorting: true })).allowSort).toBe(true);

  const grid = createGrid({ allowSorting: false });
  expect(getMatrix(grid).allowSort).toBe(false);
  grid.setColumnVisibility("car", false);
  expect(getMatrix(grid).allowSort).toBe(false);

  grid.sortByColumn("age", "asc");
  expect(getValues(grid, "age")).toEqual([9, 25, 100]);
});

test("nested matrix is in details by default", () => {
  const grid = createGrid();
  expect(getColumnNames(grid)).toEqual(["age", "car"]);

  const row = getMatrix(grid).visibleRows[0];
  row.showDetailPanel();
  const trips = <QuestionMatrixDynamicModel>row.detailPanel.getQuestionByName("trips");
  expect(trips.getType()).toBe("matrixdynamic");
  expect(trips.visibleRows).toHaveLength(2);
  expect(trips.visibleRows[1].getQuestionByName("city").value).toBe("Oslo");
  expect(row.detailPanel.getQuestionByName("photos").value).toHaveLength(2);
  expect(row.detailPanel.getQuestionByName("sign").value).toBe("data:sign");
});

test("no details panel without columns in details", () => {
  const grid = createGrid({}, [{ q: "a" }], { elements: [{ type: "text", name: "q" }] });

  expect(getMatrix(grid).detailPanelMode).toBe("none");
});

test("page size is 10 by default", () => {
  const grid = createGrid({}, Array.from({ length: 25 }, (_, i) => ({ age: i })));
  expect(getMatrix(grid).visibleRows).toHaveLength(10);
  expect(grid.getPageSize()).toBe(10);
  expect(grid.getPageNumber()).toBe(1);

  grid.setPageNumber(3);
  expect(getMatrix(grid).pageIndex).toBe(2);
  expect(getValues(grid, "age")).toEqual([20, 21, 22, 23, 24]);

  const onStateChanged = vi.fn();
  grid.onStateChanged.add(onStateChanged);
  grid.setPageSize(5);
  expect(getMatrix(grid).visibleRows).toHaveLength(5);
  expect(onStateChanged).toHaveBeenCalledTimes(1);
  expect(grid.state.pageSize).toBe(5);
});

test("all rows without paging", () => {
  const data = Array.from({ length: 1200 }, (_, i) => ({ q: i }));
  const grid = createGrid({ paginationEnabled: false }, data, { elements: [{ type: "text", name: "q" }] });

  expect(getMatrix(grid).visibleRows).toHaveLength(1200);
  grid.setPageSize(5);
  expect(getMatrix(grid).pageSize).toBe(0);
});

test("hide a column, sort is kept", () => {
  const grid = createGrid({ pageSize: 2 });
  sortBy(grid, "age");
  getFilter(grid).searchString = "BMW";
  grid.setPageNumber(1);
  expect(getValues(grid, "age")).toEqual([9, 25]);

  grid.setColumnVisibility("car", false);
  expect(getColumnNames(grid)).toEqual(["age"]);
  expect(getMatrix(grid).sortCriteria.map(s => s.field)).toEqual(["age"]);
  expect(getFilter(grid).searchString).toBe("BMW");

  getFilter(grid).searchString = "";
  grid.setPageNumber(2);
  grid.setColumnVisibility("car", true);
  expect(getColumnNames(grid)).toEqual(["age", "car"]);
  expect(getValues(grid, "age")).toEqual([100]);
  expect(grid.getPageNumber()).toBe(2);
});

test("hide and show all columns draws the grid once", () => {
  const grid = createGrid();
  grid.render(document.createElement("div"));
  vi.mocked(DataGrid.renderSurvey).mockClear();

  grid.hideAllColumns();
  expect(getColumnNames(grid)).toEqual([]);
  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(1);

  grid.showAllColumns();
  expect(getColumnNames(grid)).toEqual(["age", "car"]);
  expect(DataGrid.renderSurvey).toHaveBeenCalledTimes(2);
});

test("column width", () => {
  const grid = createGrid();
  grid.setColumnWidth("age", 120);
  grid.setColumnWidth("car", "20%");

  expect(getMatrix(grid).columns.map(c => c.width)).toEqual(["120px", "20%"]);
});

test("move a column to details and back", () => {
  const grid = createGrid();

  grid.setColumnLocation("age", QuestionLocation.Row);
  expect(getColumnNames(grid)).toEqual(["car"]);
  expect(getDetailNames(grid)).toEqual(["age", "trips", "photos", "sign"]);
  const row = getMatrix(grid).visibleRows[0];
  row.showDetailPanel();
  expect(row.detailPanel.getQuestionByName("age").value).toBe(25);

  grid.setColumnLocation("age", QuestionLocation.Column);
  expect(getColumnNames(grid)).toEqual(["age", "car"]);
  expect(getDetailNames(grid)).toEqual(["trips", "photos", "sign"]);
});

test("nested answers, files and signatures are texts in the table", () => {
  const grid = createGrid();
  ["trips", "photos", "sign"].forEach(name => grid.setColumnLocation(name, QuestionLocation.Column));

  expect(getMatrix(grid).detailPanelMode).toBe("none");
  const cells = getMatrix(grid).visibleRows[0].cells.map(c => c.question);
  expect(cells.slice(2).map(q => q.getType())).toEqual(["text", "text", "text"]);
  expect(cells[2].displayValue).toBe("[City | days]\nRome | 2\nOslo | 5");
  expect(cells[3].displayValue).toBe("a.png, b.png");
  expect(cells[4].isEmpty()).toBe(true);
});

test("nested answers are texts with useNestedTables: false and useValuesAsLabels", () => {
  [{ useNestedTables: false }, { useValuesAsLabels: true }].forEach(options => {
    const grid = createGrid(options);
    ["trips", "photos", "sign"].forEach(name => grid.setColumnLocation(name, QuestionLocation.Column));

    const cells = getMatrix(grid).visibleRows[0].cells.map(c => c.question);
    expect(cells[2].displayValue).toBe("[City | days]\nRome | 2\nOslo | 5");
    expect(cells[3].displayValue).toBe("a.png, b.png");
    expect(cells[4].isEmpty()).toBe(true);
  });
});

test("check mark in split multi-select columns", () => {
  const grid = createGrid({ splitMultiSelectIntoColumns: true }, [{ q: ["a"] }], { elements: [{ type: "checkbox", name: "q", choices: ["a", "b"] }] });

  expect(getMatrix(grid).visibleRows[0].cells.map(c => c.question.displayValue || "")).toEqual(["\u2714", ""]);
});

test("a row keeps its response", () => {
  const data = getData();
  const grid = createGrid({}, data);

  expect(grid.getTableData()[0][responseKey]).toBe(data[0]);
});

test("changing the locale changes texts", () => {
  const grid = createGrid();
  sortBy(grid, "age");
  expect(getMatrix(grid).columns[1].title).toBe("Car");

  grid.locale = "de";
  expect(grid.gridSurvey.locale).toBe("de");
  expect(getMatrix(grid).columns[1].title).toBe("Auto");
  expect(getCell(grid, 2, "car").displayValue).toBe("Andere");
  grid.locale = "";
});

test("onGetQuestionValue changes the text, not the sort", () => {
  const grid = createGrid({
    onGetQuestionValue: options => {
      if(options.question.name === "age") options.displayValue = "Age " + options.displayValue;
      if(options.question.name === "photos") options.displayValue = "Photos";
    }
  });
  grid.setColumnLocation("photos", QuestionLocation.Column);
  sortBy(grid, "age");

  expect(getValues(grid, "age")).toEqual([9, 25, 100]);
  expect([0, 1, 2].map(row => getCell(grid, row, "age").displayValue)).toEqual(["Age 9", "Age 25", "Age 100"]);
  expect(getCell(grid, 0, "car").displayValue).toBe("BMW");
  expect(getMatrix(grid).visibleRows[1].cells[2].question.displayValue).toBe("Photos");
});

test("saved columns are applied in the constructor", () => {
  const { elements } = createGrid().state;
  const [age, car, ...rest] = elements;
  const extra: any = { ...age, name: "id", displayName: "Id" };
  const data = getData().map((item, index) => ({ ...item, id: "r" + index }));
  const grid = new DataGrid(new SurveyModel(json), data, {}, [{ ...car, displayName: "My car" }, { ...age, isVisible: false }, extra, ...rest]);

  expect(getMatrix(grid).columns.map(c => c.title)).toEqual(["My car", "Id"]);
  expect(getCell(grid, 1, "id").value).toBe("r1");
});

test("hard refresh takes the current choices", () => {
  const survey = new SurveyModel(json);
  const grid = new DataGrid(survey, getData());
  expect(getCell(grid, 0, "car").displayValue).toBe("BMW");

  (<any>survey.getQuestionByName("car")).choices = [{ value: 1, text: "Audi" }];
  grid.refresh(true);
  expect(getCell(grid, 0, "car").displayValue).toBe("Audi");
});

test("render and destroy", () => {
  const grid = createGrid();
  const target = document.createElement("div");
  grid.render(target);
  const container = <HTMLElement>target.querySelector(".sa-datagrid");

  expect(DataGrid.renderSurvey).toHaveBeenCalledWith(grid.gridSurvey, container);
  expect(grid.isRendered).toBe(true);

  sortBy(grid, "age");
  grid.setPageSize(2);
  grid.setPageNumber(2);
  grid.refresh(true);
  expect(DataGrid.unmountSurvey).toHaveBeenCalledWith(container);
  expect(target.querySelectorAll(".sa-datagrid")).toHaveLength(1);
  expect(vi.mocked(DataGrid.renderSurvey).mock.lastCall[0]).toBe(grid.gridSurvey);
  expect(getValues(grid, "age")).toEqual([100]);

  const lastContainer = target.querySelector(".sa-datagrid");
  grid.destroy();
  expect(DataGrid.unmountSurvey).toHaveBeenLastCalledWith(lastContainer);
  expect(lastContainer.innerHTML).toBe("");
  expect(target.innerHTML).toBe("");
  expect(grid.isRendered).toBe(false);
});

test("developer's responses are not changed", () => {
  const data = getData();
  const grid = createGrid({}, data);
  sortBy(grid, "age");
  getFilter(grid).searchString = "BMW";
  expect(getValues(grid, "age")).toEqual([9, 25]);
  getMatrix(grid).visibleRows.forEach(row => row.showDetailPanel());

  expect(data).toEqual(getData());
});

test("hides the names of the filter and the matrix, but keeps the menus and accessible names", () => {
  const grid = createGrid();
  const matrix = getMatrix(grid);

  expect(getFilter(grid).hasTitle).toBe(false);
  expect(getFilter(grid).ariaLabel).toBe("filter");
  expect(matrix.hasTitle).toBe(true);
  expect(matrix.cssTitle).toContain("sa-datagrid__title");
  expect(getFilter(grid).cssClasses.title).not.toContain("sa-datagrid__title");
});

test("the license banner gets the variables of the SurveyJS theme", () => {
  const element = document.createElement("div");
  createGrid().render(element);

  expect(element.classList.contains("sd-theme-root")).toBe(true);
});

test("answers in details are shown as text, not as disabled inputs", () => {
  const grid = createGrid(undefined, [{ age: 25, car: 1 }]);
  grid.setColumnLocation("car", QuestionLocation.Row);
  const row = getMatrix(grid).visibleRows[0];
  row.showDetailPanel();
  const car = row.detailPanel.getQuestionByName("car");

  expect(car.isReadOnly).toBe(true);
  expect(car.getReadOnlyMode()).toBe("view");
  expect(car.displayValue).toBe("BMW");
  expect(getCell(grid, 0, "age").getReadOnlyMode()).toBe("view");
});

test("nested questions in details get the choices of another question", () => {
  const grid = createGrid(undefined, [{ people: [{ color: "r" }] }], {
    elements: [
      { type: "checkbox", name: "colors", choices: [{ value: "r", text: "Red" }] },
      { type: "paneldynamic", name: "people", templateElements: [{ type: "dropdown", name: "color", choicesFromQuestion: "colors" }] },
    ]
  });
  const row = getMatrix(grid).visibleRows[0];
  row.showDetailPanel();
  const people = <QuestionPanelDynamicModel>row.detailPanel.getQuestionByName("people");

  expect(people.panels[0].getQuestionByName("color").displayValue).toBe("Red");
});

test("markup inside components is not shown in details", () => {
  ComponentCollection.Instance.add({ name: "gridaddress", elementsJSON: [{ type: "text", name: "city" }, { type: "html", name: "note", html: "<b>{composite.city}</b>" }] });
  ComponentCollection.Instance.add({ name: "gridnote", questionJSON: { type: "html", html: "<b>{panel.name}</b>" } });
  try {
    const grid = createGrid(undefined, [{ people: [{ name: "Ann", address: { city: "Rome" } }] }], {
      elements: [{
        type: "paneldynamic", name: "people",
        templateElements: [{ type: "text", name: "name" }, { type: "gridaddress", name: "address" }, { type: "gridnote", name: "note" }],
      }]
    });
    const row = getMatrix(grid).visibleRows[0];
    row.showDetailPanel();
    const panel = (<QuestionPanelDynamicModel>row.detailPanel.getQuestionByName("people")).panels[0];
    const address = (<any>panel.getQuestionByName("address")).contentPanel;

    expect(address.getQuestionByName("city").value).toBe("Rome");
    expect(address.getQuestionByName("note").renderedHtml).toBe("");
    expect((<any>panel.getQuestionByName("note")).contentQuestion.renderedHtml).toBe("");
  } finally {
    ComponentCollection.Instance.clear();
  }
});
