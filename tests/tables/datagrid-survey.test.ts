import { Action, QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { QuestionLocation } from "../../src/tables/config";
import { DataGrid, IDataGridOptions } from "../../src/tables/datagrid";
import { detailsExtension, searchExtension } from "../../src/tables/datagrid-adapters";
import { ITableExtension, TableExtensions } from "../../src/tables/extensions/tableextensions";
import "../../src/tables/datagrid-extensions";
import { DocumentHelper } from "../../src/utils/documentHelper";

const json = {
  elements: [
    { type: "text", name: "name" },
    { type: "dropdown", name: "car", title: { default: "Car", de: "Auto" }, choices: [1, 2] },
    { type: "imagepicker", name: "photo", choices: [{ value: "a", text: "Photo A" }] },
    { type: "matrixdynamic", name: "trips", columns: [{ name: "city", cellType: "text" }] },
  ]
};
const createResponses = (): Array<any> => Array.from({ length: 5 }, (_, i) => ({ name: "Person " + i, car: i % 2 + 1, photo: "a", trips: [{ city: "Rome" }] }));
function createServer() {
  const responses = createResponses();
  return {
    capabilities: { paging: true, filtering: true, sorting: true },
    read: vi.fn(({ skip, take }: any): any => Promise.resolve({ records: responses.slice(skip, take ? skip + take : undefined), total: responses.length })),
  };
}
const createGrid = (source: any = createResponses(), options?: IDataGridOptions) => new DataGrid(new SurveyModel(json), source, options);
const getMatrix = (survey: SurveyModel) => <QuestionMatrixDynamicModel>survey.getQuestionByName("grid");
const getFilter = (survey: SurveyModel) => <QuestionFilterModel>survey.getQuestionByName("filter");
const getNames = (survey: SurveyModel) => getMatrix(survey).visibleRows.map(row => row.getValue("name"));
const settle = () => new Promise(resolve => setTimeout(resolve, 5));

const changes: { [name: string]: (grid: DataGrid) => void } = {
  hide: grid => grid.setColumnVisibility("car", false),
  show: grid => grid.setColumnVisibility("car", true),
  "hide all": grid => { grid.hideAllColumns(); grid.showAllColumns(); },
  move: grid => grid.moveColumn(0, 1),
  location: grid => grid.setColumnLocation("car", QuestionLocation.Row),
  width: grid => grid.setColumnWidth("name", 100),
  locale: grid => { grid.locale = "de"; },
  columns: grid => { grid.columns = [...grid.columns]; },
  "refresh()": grid => grid.refresh(),
  "refresh(true)": grid => grid.refresh(true),
  "resetState()": grid => grid.resetState(),
  state: grid => { grid.state = { ...grid.state }; },
  "destroy() and render()": grid => {
    if(grid.isRendered) grid.destroy();
    grid.render(document.createElement("div"));
  },
};
const changeNames = Object.keys(changes);
const sources: Array<[string, () => any]> = [["array", createResponses], ["server", createServer]];
const cases: Array<[string, string, string, () => any]> = [];
sources.forEach(([source, create]) => changeNames.forEach(name => ["not rendered", "rendered"].forEach(mode => cases.push([name, source, mode, create]))));

let registry: { [location: string]: Array<ITableExtension> };
beforeEach(() => {
  registry = (<any>TableExtensions).extensions;
  (<any>TableExtensions).extensions = {};
  [searchExtension, detailsExtension].forEach(extension => TableExtensions.registerExtension(extension));
  ["header", "row", "details"].forEach(location => TableExtensions.registerExtension({
    location, name: "own", visibleIndex: 1, render: () => DocumentHelper.createButton(() => { }, "Own", "sa-button") }));
  DataGrid.renderSurvey = vi.fn();
  DataGrid.unmountSurvey = vi.fn();
});
afterEach(() => {
  (<any>TableExtensions).extensions = registry;
});

test.each(cases)("%s, %s data, %s: the survey, its handlers and properties stay", async (name, _, mode, createSource) => {
  const grid = createGrid(createSource());
  const survey = grid.gridSurvey;
  if(mode === "rendered") grid.render(document.createElement("div"));
  const css = { root: "own-root" };
  survey.css = css;
  survey.showTitle = false;
  survey.width = "500px";
  survey.regionalFormat.decimalSeparator = ",";
  survey.onGetMatrixRowActions.add((_, { question, actions }) => {
    if(question.name === "grid") actions.push({ id: "mine", title: "Mine" });
  });
  survey.onGetQuestionDisplayValue.add((_, options) => {
    if(options.question.name === "name") options.displayValue = "Mr. " + options.displayValue;
  });

  changes[name](grid);
  await settle();

  expect(grid.gridSurvey).toBe(survey);
  expect(survey.getAllQuestions().map(question => question.name)).toEqual(["filter", "grid"]);
  // the renderer draws the rows of the page
  expect(survey.activePage.visibleRows.map((row: any) => row.elements[0].name)).toEqual(["filter", "grid"]);
  expect(survey.css.root).toBe("own-root");
  expect(survey.showTitle).toBe(false);
  expect(survey.width).toBe("500px");
  expect(survey.regionalFormat.decimalSeparator).toBe(",");
  const matrix = getMatrix(survey);
  const row = matrix.visibleRows[0];
  expect(matrix.renderedTable.getRowAction(row, "mine")).toBeTruthy();
  expect(row.getQuestionByName("name").displayValue).toBe("Mr. Person 0");
  grid.locale = "";
});

test.each(sources)("%s data: the own handlers of the grid are added once", async (_, createSource) => {
  const grid = createGrid(createSource(), { pageSize: 2, onGetQuestionValue: () => { } });
  grid.render(document.createElement("div"));
  const survey = grid.gridSurvey;
  const events = ["onGetQuestionTitleActions", "onGetMatrixRowActions", "onGetPanelFooterActions", "onMatrixDetailPanelVisibleChanged",
    "onUIStateChanged", "onUpdateQuestionCssClasses", "onGetQuestionDisplayValue"];
  const getCounts = () => events.map(name => (<any>survey)[name].length);
  const counts = getCounts();
  changeNames.forEach(name => changes[name](grid));
  grid.locale = "";
  await settle();
  expect(getCounts()).toEqual(counts);

  const matrix = getMatrix(survey);
  const row = matrix.visibleRows[0];
  const getOwn = (actions: Array<any>) => actions.filter(({ id }) => id === "sa-ext-own");
  expect(getOwn(matrix.getTitleToolbar().actions)).toHaveLength(1);
  const onToggleDetails = vi.fn();
  grid.getCreatedRows()[0].onToggleDetails.add(onToggleDetails);
  row.showDetailPanel();
  expect(onToggleDetails).toHaveBeenCalledTimes(1);
  expect(getOwn(row.detailPanel.getFooterToolbar().actions)).toHaveLength(1);

  const onStateChanged = vi.fn();
  grid.onStateChanged.add(onStateChanged);
  matrix.toggleSort("name");
  expect(onStateChanged).toHaveBeenCalledTimes(1);
  getFilter(survey).searchString = "Person";
  expect(onStateChanged).toHaveBeenCalledTimes(2);
});

test.each(cases.filter(([name]) => name !== "resetState()" && name !== "state"))(
  "%s, %s data, %s: sort, filters and page stay", async (name, _, mode, createSource) => {
    const grid = createGrid(createSource(), { pageSize: 2 });
    if(mode === "rendered") grid.render(document.createElement("div"));
    grid.sortByColumn("name", "desc");
    grid.applyFilter("Person");
    grid.applyColumnFilter("name", "e");
    await settle();
    grid.setPageNumber(2);
    await settle();
    const names = getNames(grid.gridSurvey);
    const onStateChanged = vi.fn();
    grid.gridSurvey.onUIStateChanged.add(onStateChanged);
    changes[name](grid);
    await settle();

    const matrix = getMatrix(grid.gridSurvey);
    expect(matrix.sortCriteria.map(({ field, direction }) => ({ field, direction }))).toEqual([{ field: "name", direction: "desc" }]);
    expect(getFilter(grid.gridSurvey).searchString).toBe("Person");
    expect(matrix.filterExpression).toBe("{name} contains 'e'");
    expect(grid.getPageNumber()).toBe(2);
    expect(getNames(grid.gridSurvey)).toEqual(names);
    expect(onStateChanged).not.toHaveBeenCalled();
    grid.locale = "";
  });

test.each(changeNames.filter(name => name !== "destroy() and render()" && name !== "hide all"))("%s: one request, late answers change nothing", async name => {
  const requests: Array<(answer: any) => void> = [];
  const grid = createGrid({ ...createServer(), read: () => new Promise(resolve => { requests.push(resolve); }) });
  const survey = grid.gridSurvey;
  grid.render(document.createElement("div"));
  changes[name](grid);
  expect(requests).toHaveLength(2);

  requests[1]({ records: [{ name: "New" }], total: 1 });
  await settle();
  requests[0]({ records: [{ name: "Old" }], total: 1 });
  await settle();
  expect(getNames(survey)).toEqual(["New"]);
  expect(grid.getCreatedRows().map(row => row.getRowData().name)).toEqual(["New"]);
  grid.locale = "";
});

test.each(sources)("%s data: replaced questions are disposed", async (_, createSource) => {
  const grid = createGrid(createSource());
  grid.render(document.createElement("div"));
  await settle();
  for(const name of changeNames.filter(name => name !== "destroy() and render()")) {
    const questions = grid.gridSurvey.getAllQuestions();
    getMatrix(grid.gridSurvey).visibleRows[0].showDetailPanel();
    changes[name](grid);
    expect([name, ...questions.map(question => question.isDisposed)]).toEqual([name, true, true]);
    expect(grid.gridSurvey.getAllQuestions().map(question => question.isDisposed)).toEqual([false, false]);
    await settle();
  }
  grid.locale = "";
});

describe("an action that the developer uses again", () => {
  const change = (grid: DataGrid) => ["hide", "show", "locale", "refresh(true)", "refresh()"].forEach(name => changes[name](grid));
  const openDetails = (grid: DataGrid) => {
    const row = getMatrix(grid.gridSurvey).visibleRows[0];
    row.showDetailPanel();
    return row.detailPanel.getFooterToolbar();
  };
  const places: { [name: string]: (grid: DataGrid) => { actions: Array<Action> } } = {
    header: grid => getMatrix(grid.gridSurvey).getTitleToolbar(),
    footer: grid => getMatrix(grid.gridSurvey).getTitleToolbar(),
    "title of grid": grid => getMatrix(grid.gridSurvey).getTitleToolbar(),
    "title of filter": grid => getFilter(grid.gridSurvey).getTitleToolbar(),
    row: grid => {
      const matrix = getMatrix(grid.gridSurvey);
      return { actions: [matrix.renderedTable.getRowAction(matrix.visibleRows[0], "cached")] };
    },
    details: openDetails,
  };
  const createCached = () => {
    const onClick = vi.fn();
    return { onClick, cached: new Action({ id: "cached", title: "Cached", action: onClick }) };
  };
  const createGridWith = (place: string, cached: Action, source: any) => {
    const isTitle = place.indexOf("title of ") === 0;
    if(!isTitle) TableExtensions.registerExtension({ location: place, name: "cached", visibleIndex: 2, getAction: () => cached });
    const grid = createGrid(source);
    if(isTitle) {
      grid.gridSurvey.onGetQuestionTitleActions.add((_, { question, actions }) => {
        if("title of " + question.name === place) actions.push(cached);
      });
    }
    grid.render(document.createElement("div"));
    return grid;
  };

  test.each(Object.keys(places).flatMap(place => sources.map(([source, create]) => <[string, string, () => any]>[place, source, create])))(
    "%s, %s data: works after changes and doesn't keep the old questions", async (place, _, createSource) => {
      const { cached, onClick } = createCached();
      const grid = createGridWith(place, cached, createSource());
      await settle();
      expect(places[place](grid).actions).toContain(cached);
      const listenerCount = cached.onPropertyChanged.length;
      for(let i = 0; i < 2; i++) {
        change(grid);
        await settle();
        expect(places[place](grid).actions).toContain(cached);
      }

      expect(cached.isDisposed).toBe(false);
      cached.action(cached);
      expect(onClick).toHaveBeenCalledTimes(1);
      // a row action is in the toolbars of all rows
      expect(cached.onPropertyChanged.length).toBe(listenerCount);
      if(place !== "row") expect(cached.owner).toBe(places[place](grid));
      grid.locale = "";
    });

  test("a change in one grid doesn't take it from another grid", () => {
    const { cached } = createCached();
    const grid = createGridWith("header", cached, createResponses());
    places.header(grid);
    const other = createGrid();
    const toolbar = places.header(other);
    grid.setColumnVisibility("car", false);

    expect(toolbar.actions).toContain(cached);
    expect(cached.owner).toBe(toolbar);
  });
});

test("a stored survey shows the change before the next access to gridSurvey", () => {
  const grid = createGrid();
  const survey = grid.gridSurvey;
  grid.setColumnVisibility("car", false);
  expect(getMatrix(survey).columns.map(column => column.name)).toEqual(["name", "photo"]);

  grid.locale = "de";
  grid.setColumnVisibility("car", true);
  expect(getMatrix(survey).columns.map(column => column.title)).toContain("Auto");
  grid.locale = "";
});

test("column changes and the state don't read the server before the first render", async () => {
  const server = createServer();
  const grid = createGrid(server);
  grid.onStateChanged.add(() => { });
  grid.setColumnVisibility("car", false);
  grid.moveColumn(0, 1);
  grid.state = { ...grid.state, sort: [{ field: "name", direction: "desc" }] };
  expect(grid.state.sort).toEqual([{ field: "name", direction: "desc" }]);
  expect(server.read).not.toHaveBeenCalled();

  grid.render(document.createElement("div"));
  await settle();
  expect(server.read).toHaveBeenCalledTimes(1);
  expect(server.read.mock.calls[0][0].sort).toEqual([{ field: "name", direction: "desc" }]);
});

test("a sort by a server field without a column stays, a sort by text doesn't", () => {
  const server = createServer();
  const grid = createGrid(server);
  getMatrix(grid.gridSurvey).sortCriteria = [{ field: "createdAt", direction: "desc" }, { field: "photo", direction: "asc" }, { field: "trips_text", direction: "asc" }];
  grid.setColumnVisibility("car", false);

  expect(server.read.mock.lastCall[0].sort).toEqual([{ field: "createdAt", direction: "desc" }]);
});

test("the focus returns to the menu after a column change", () => {
  (<any>TableExtensions).extensions = registry;
  const target = document.body.appendChild(document.createElement("div"));
  // as the renderer does it: the root element of an action has its renderedId
  DataGrid.renderSurvey = vi.fn((survey, element) => {
    survey.rootElement = element;
    getMatrix(survey).getTitleToolbar().actions.forEach(({ id, renderedId }) => {
      element.insertAdjacentHTML("beforeend", `<div id="${renderedId}"><button name="${id}"></button></div>`);
    });
  });
  const grid = createGrid();
  grid.render(target);
  const menu = getMatrix(grid.gridSurvey).getTitleToolbar().getActionById("sa-ext-showcolumn");
  const { actions } = <any>menu.data;
  menu.data.onItemClick(actions.find((item: any) => item.id === "columnHidden1"));

  expect(getMatrix(grid.gridSurvey).columns.map(column => column.name)).toEqual(["name", "photo"]);
  expect((<HTMLButtonElement>document.activeElement).name).toBe("sa-ext-showcolumn");
  target.remove();
});
