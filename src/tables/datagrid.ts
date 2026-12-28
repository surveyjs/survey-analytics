import { IDataSource, IDataSourceReadResult, ITheme, MatrixDropdownRowModelBase, mergeObjects, Question, QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { localization } from "../localizationManager";
import { placeEmbeddedLicenseBannerLast } from "../utils";
import { svgTemplate } from "../svgbundle";
import { DocumentHelper } from "../utils/documentHelper";
import { IColumn, IColumnData, ITableState, QuestionLocation } from "./config";
import { DataGridRow, getExtensionActions, getVisibleExtensions, releaseActions, searchExtension, warnAboutColumnExtensions } from "./datagrid-adapters";
import { getCsvCell, saveCsvFile, toCsv } from "./datagrid-csv";
import { getGridColumns, IGridColumn, isDetailByDefault, isTextColumn } from "./datagrid-columns";
import { createRecord, gridTextsKey, responseKey, rowIdKey, wrapDataSource } from "./datagrid-data";
import { createLegacyDataSource, getLegacyOperators } from "./datagrid-legacy-data";
import { GetDataFn, Table, TableRow } from "./table";
import { ITableOptions } from "./table-interfaces";

export interface IDataGridOptions extends ITableOptions {
  downloadButtons?: Array<string>;
}

export interface IDataGridState extends ITableState {
  sort?: Array<{ field: string, direction?: "asc" | "desc" }>;
  filter?: any;
  view?: "datagrid";
}

interface IViewState {
  sort?: Array<any>;
  filter?: any;
  columnFilter?: string;
  pageIndex?: number;
}

// Table's constructor calls initialize(), so the fields must not have initializers: they would overwrite its results
// Icons of the license banner. The table itself uses the icons of survey-core
if(typeof document !== "undefined") {
  const templateHolder = document.createElement("div");
  templateHolder.style.display = "none";
  templateHolder.innerHTML = svgTemplate;
  document.head.appendChild(templateHolder);
}

export class DataGrid extends Table {
  // Set by the bundle entry
  public static renderSurvey: (survey: SurveyModel, element: HTMLElement) => void;
  public static unmountSurvey: (element: HTMLElement) => void;

  private gridColumns: Array<IGridColumn>;
  private gridSurveyValue: SurveyModel;
  // Sort, filters and page that the matrix and the filter don't have yet
  private viewState: IViewState;
  private appliedTheme: ITheme;
  private gridContainer: HTMLElement;
  // The number of changeColumns() calls that are running
  private columnChanges: number;
  // Rows by ids. They are kept while the records exist, so that a row stays selected when another page is shown
  private rowsById: Map<number, DataGridRow>;
  // Records by row ids. Texts are display texts by column names, as in the rows of Tabulator
  private loadedById: Map<number, { record: any, texts: any }>;
  private lastRowId: number;
  // Made from the data loading function
  private functionSource: IDataSource;
  // The latest read of all records: survey-core keeps the old records if it fails
  private wholeRead: { error?: any };

  constructor(survey: SurveyModel, data: Array<any> | IDataSource | GetDataFn, options?: IDataGridOptions, columnsData: Array<IColumnData> = []) {
    super(survey, <Array<any> | GetDataFn>data, { ...options, pageSize: options?.pageSize || 10 }, columnsData);
    this.paginationSizeSelector = [5, 10, 25];
  }

  public get gridSurvey(): SurveyModel {
    if(!this.gridSurveyValue) {
      this.gridSurveyValue = this.createGridSurvey();
      this.fillGridSurvey();
    }
    return this.gridSurveyValue;
  }
  protected get matrix(): QuestionMatrixDynamicModel {
    return <QuestionMatrixDynamicModel>this.gridSurvey.getQuestionByName("grid");
  }
  protected get filter(): QuestionFilterModel {
    return <QuestionFilterModel>this.gridSurvey.getQuestionByName("filter");
  }

  protected createColumns(): Array<IColumn> {
    const columns = super.createColumns();
    columns.filter(isDetailByDefault).forEach(column => { column.location = QuestionLocation.Row; });
    return columns;
  }

  protected initTableData(data: Array<any> | GetDataFn): void {
    if(!this.isInitialized && this._columnsData.length > 0) {
      // Table applies the saved columns after the data is processed, but records depend on them
      this.updateColumnsFromData(this._columnsData);
    }
    this.gridColumns = getGridColumns(this._columns, this._survey, this.options);
    this.loadedById = new Map();
    super.initTableData(data);
    this.clearRows();
  }

  protected processLoadedDataItem(item: any): any {
    const texts = super.processLoadedDataItem(item);
    const record = createRecord(item, texts, this.gridColumns);
    this.lastRowId = (this.lastRowId || 0) + 1;
    record[rowIdKey] = this.lastRowId;
    this.loadedById.set(this.lastRowId, { record, texts });
    if(this.options.onGetQuestionValue) {
      record[gridTextsKey] = this.getChangedTexts(item, texts);
    }
    return record;
  }

  private get isDataFunction(): boolean {
    return typeof this.data === "function";
  }

  private get server(): IDataSource {
    const data: any = this.data;
    if(this.isDataFunction) {
      this.functionSource = this.functionSource || createLegacyDataSource(data, field => this.getColumnName(field));
      return this.functionSource;
    }
    return typeof data === "object" && !Array.isArray(data) && typeof data?.read === "function" ? data : undefined;
  }

  private connectServer(): void {
    const matrix = this.matrix;
    const source = wrapDataSource(this.server, response => this.processLoadedDataItem(response));
    this.wholeRead = undefined;
    matrix.dataSource = {
      ...source,
      read: request => {
        this.forgetHiddenRecords(matrix);
        // not 0 for a page, and for the count of the filter dialog
        return request.take ? source.read(request) : this.readAll(() => source.read(request));
      },
    };
  }

  // Remembers why the answer can't be exported. A replaced read writes to its own object, which is not used
  private readAll(read: () => any): any {
    const outcome: { error?: any } = this.wholeRead = {};
    const succeed = (answer: any) => {
      outcome.error = getIncompleteError(answer);
      return answer;
    };
    const fail = (error: any): never => {
      // a promise can be rejected without a reason
      outcome.error = error || new Error("DataGrid: the data source failed to read.");
      throw error;
    };
    try {
      const answer = read();
      return typeof answer?.then === "function" ? answer.then(succeed, fail) : succeed(answer);
    } catch(e) {
      return fail(e);
    }
  }

  // Created rows have their records, so only the records of the shown page are needed
  private forgetHiddenRecords(matrix: QuestionMatrixDynamicModel): void {
    const shownIds = new Set((matrix.value || []).map((record: any) => record[rowIdKey]));
    this.loadedById.forEach((_, id) => {
      if(!shownIds.has(id)) {
        this.loadedById.delete(id);
      }
    });
  }

  // The server doesn't know the texts, so it can't sort or filter by them
  private canQuery(field: string): boolean {
    return !this.server || this.gridColumns.some(gridColumn => gridColumn.field === field && !isTextColumn(gridColumn));
  }

  // Texts changed by onGetQuestionValue, by names of matrix columns
  private getChangedTexts(item: any, texts: any): any {
    const res: any = {};
    this.gridColumns.forEach(({ column, cell }) => {
      const text = texts[column.name];
      // changed rows of a nested table are already in the record as a text
      if(!Array.isArray(text) && text !== column.getCellData(this, item).displayValue) {
        res[cell.name] = text;
      }
    });
    return res;
  }

  // Created once, so that the developer's event handlers and properties stay. See fillGridSurvey
  private createGridSurvey(): SurveyModel {
    const survey = new SurveyModel({
      showNavigationButtons: false,
      showCompletedPage: false,
      width: "100%",
      readOnlyMode: "view",
      pages: [{ name: "page1" }],
    });
    if(this.options.onGetQuestionValue) {
      survey.onGetQuestionDisplayValue.add((_, options) => {
        // the data of a cell question is its matrix row
        const text = (<any>options.question).data?.value?.[gridTextsKey]?.[options.question.name];
        if(text !== undefined) {
          options.displayValue = text;
        }
      });
    }
    survey.onProcessHtml.add((_, options) => {
      // details show only answers, but the elements of a component can't be left out
      if(options.reason === "html-question") {
        options.html = "";
      }
    });
    if(this.appliedTheme) {
      survey.applyTheme(this.appliedTheme);
    }
    survey.onUpdateQuestionCssClasses.add((_, { question, cssClasses }) => {
      if(question === this.matrix) {
        // the title has the menus, its text is only for screen readers
        cssClasses.title += " sa-datagrid__title";
      }
    });
    survey.onDataSourceError.add((_, { operation }) => {
      if(operation === "read") {
        survey.notify(localization.getString("loadError"), "error");
      }
    });
    survey.onUIStateChanged.add((_, options) => {
      if(options.changedProperty === "filter") {
        this.stateChanged();
      }
    });
    survey.onAfterRenderSurvey.add((_, { htmlElement }) => {
      // render() shows the banner outside of the survey. An application can render the survey itself, without render()
      if(this.gridContainer?.contains(htmlElement) || htmlElement.querySelector(":scope > .sa-commercial, :scope > .sa-embedded-banner-host")) return;
      this.renderLicenseBanner(htmlElement);
      placeEmbeddedLicenseBannerLast(htmlElement);
    });
    this.addExtensions(survey);
    return survey;
  }

  // Creates the filter and the matrix again. The survey itself is not loaded again, this would reset its regionalFormat
  private fillGridSurvey(): void {
    const { sort = [], filter = {}, columnFilter = "", pageIndex = 0 } = this.getViewState();
    this.viewState = undefined;
    const page = this.gridSurvey.pages[0];
    const oldQuestions = [...page.questions];
    this.releaseOldActions(oldQuestions);
    if(this.server && this.matrix) {
      // the page is read again, a late answer to the old request is ignored
      this.matrix.dataSource = undefined;
      this.clearRows();
    }
    this.gridSurvey.locale = this._survey.locale;
    page.fromJSON({ elements: this.getGridElements() });
    // otherwise their handlers on the survey keep them in memory
    oldQuestions.forEach(question => question.dispose());
    // survey-core does this for the pages of a new survey, but the page was empty then
    page.onFirstRendering();
    const matrix = this.matrix;
    matrix.dataSource = this.server ?
      // never answers: sort, filters and page are restored first, and then the server gets one request
      { capabilities: this.server.capabilities, read: () => new Promise(() => {}) } :
      { read: () => this.tableData };
    // a state of a grid with other data can have a search text
    this.filter.uiState = this.isDataFunction ? { ...filter, filter: { ...filter.filter, searchString: "" } } : filter;
    matrix.filterExpression = columnFilter;
    // a field without a column can be known to the server, a text can't
    const textFields = this.server ? this.gridColumns.filter(isTextColumn).map(({ cell }) => cell.name) : [];
    matrix.sortCriteria = sort.filter(({ field }) => textFields.indexOf(field) < 0);
    matrix.pageIndex = pageIndex;
    if(this.server) {
      this.connectServer();
    }
    // attached after the restore, so that it is not reported as a change
    matrix.registerFunctionOnPropertyValueChanged("sortCriteria", () => this.stateChanged());
    warnAboutColumnExtensions();
  }

  private releaseOldActions(questions: Array<Question>): void {
    questions.filter(({ titleActions }) => titleActions.length > 0)
      .forEach(question => releaseActions(question.getTitleToolbar(), question.titleActions));
    if(!this.isRendered) return;
    this.matrix.visibleRows.map(row => row.detailPanel).filter(panel => panel?.footerActions.length > 0)
      .forEach(panel => releaseActions(panel.getFooterToolbar(), panel.footerActions));
  }

  private getGridElements(): Array<any> {
    // columns can be moved after the records are created
    const gridColumns = [...this.gridColumns].sort((a, b) => this._columns.indexOf(a.column) - this._columns.indexOf(b.column));
    const columns = gridColumns.filter(({ column }) => this.isColumnVisible(column));
    const details = gridColumns.filter(({ column }) => column.location === QuestionLocation.Row);
    // survey-core doesn't sort or filter by an expression question. Without an expression it shows the value as it is
    const detailElements = details.map(({ path, cell, detail }) =>
      path || this.canQuery(cell.name) ? detail : { ...detail, type: "expression" });
    const hasDetails = getVisibleExtensions("row").some(({ name }) => name === "details");
    if(!detailElements.length && getVisibleExtensions("details").length > 0) {
      // survey-core shows the actions of a detail panel only if there is a question in it
      detailElements.push({ type: "html", name: "surveyEmptyDetails" });
    }
    return [
      {
        type: "filter",
        name: "filter",
        titleLocation: "hidden",
        targetQuestion: "grid",
        // not by name: the developer can replace the built-in search with an own "filter" extension
        showSearchBar: !this.isDataFunction && getVisibleExtensions("header").indexOf(searchExtension) > -1,
        ...(this.server && { fields: this.getServerFields([...columns, ...details]) }),
      },
      {
        type: "matrixdynamic",
        name: "grid",
        titleLocation: "top",
        rowCount: 0,
        allowAddRows: false,
        allowRemoveRows: false,
        allowSort: this.allowSorting,
        maxSortLevel: 3,
        alternateRows: true,
        pageSize: this.isPagingEnabled ? this.currentPageSize : 0,
        columns: columns.map(({ column, cell }) => ({ ...cell, width: getCssWidth(column.width), allowSort: this.canQuery(cell.name) })),
        detailElements,
        detailPanelMode: detailElements.length > 0 && hasDetails ? "underRow" : "none",
      },
    ];
  }

  private getServerFields(gridColumns: Array<IGridColumn>): Array<any> {
    const cells = gridColumns.map(({ cell }) => cell).filter(({ name }) => this.canQuery(name));
    if(!this.isDataFunction) return cells.map(({ name }) => ({ name }));
    return cells.map(cell => ({ name: cell.name, operators: getLegacyOperators(cell) })).filter(({ operators }) => operators.length > 0);
  }

  private addExtensions(survey: SurveyModel): void {
    survey.onGetQuestionTitleActions.add((_, { question, actions }) => {
      if(question === this.matrix) {
        actions.push(...getExtensionActions(this, "header"), ...getExtensionActions(this, "footer"));
      }
    });
    survey.onGetMatrixRowActions.add((_, { question, row, actions }) => {
      if(question === this.matrix) {
        actions.push(...getExtensionActions(this, "row", { row: this.getRow(row) }));
      }
    });
    survey.onGetPanelFooterActions.add((_, { panel, actions }) => {
      const row = this.matrix.visibleRows.find(row => row.detailPanel === panel);
      if(row) {
        actions.push(...getExtensionActions(this, "details", { row: this.getRow(row) }));
      }
    });
    survey.onMatrixDetailPanelVisibleChanged.add((_, { question, row, visible }) => {
      if(question === this.matrix) {
        const tableRow = this.getRow(row);
        tableRow.onToggleDetails.fire(tableRow, { isExpanded: visible });
      }
    });
  }

  private getRow(matrixRow: MatrixDropdownRowModelBase): DataGridRow {
    const id = matrixRow.getValue(rowIdKey);
    if(!this.rowsById.has(id)) {
      this.rowsById.set(id, new DataGridRow(this, this.loadedById.get(id)));
    }
    return this.rowsById.get(id);
  }

  private clearRows(): void {
    this.rowsById?.forEach(row => row.destroy());
    this.rowsById = new Map();
  }

  // The rows shown since the data was loaded, on all pages. A server page has new rows each time it is read
  public getCreatedRows(): Array<TableRow> {
    this.matrix.visibleRows.forEach(row => this.getRow(row));
    return Array.from(this.rowsById.values());
  }

  public removeRow(row: DataGridRow): void {
    const id = row.record[rowIdKey];
    if(this.rowsById.get(id) !== row) return;
    this.rowsById.delete(id);
    if(this.server) {
      // only hidden, until the server sends the response again
      const condition = `{row.${rowIdKey}} <> ${id}`;
      this.matrix.rowsVisibleIf = [this.matrix.rowsVisibleIf, condition].filter(item => !!item).join(" and ");
    } else {
      this.tableData.splice(this.tableData.indexOf(row.record), 1);
      this.matrix.refreshDataSource();
    }
    super.removeRow(row);
  }

  private get isPagingEnabled(): boolean {
    // a data loading function always gets a limit, as in Tabulator
    return this.isDataFunction || this.options.paginationEnabled !== false;
  }

  private getViewState(): IViewState {
    const matrix = this.gridSurveyValue && this.matrix;
    if(this.viewState || !matrix) return this.viewState || {};
    return {
      sort: matrix.sortCriteria.map(({ field, direction }) => ({ field, direction })),
      filter: this.filter.uiState,
      columnFilter: matrix.filterExpression,
      pageIndex: matrix.pageIndex,
    };
  }

  protected supportSoftRefresh(): boolean {
    return true;
  }

  // Keeps the records and the rows
  protected softRefresh(): void {
    this.rebuild();
  }

  protected hardRefresh(): void {
    this.initTableData(this.data);
    this.rebuild();
  }

  private rebuild(): void {
    if(this.columnChanges > 0) return;
    if(this.gridSurveyValue) {
      this.fillGridSurvey();
    }
    if(this.isRendered) {
      this.render(this.renderResult);
    }
  }

  public get state(): IDataGridState {
    const state = super.state as IDataGridState;
    state.elements.forEach((element, index) => { element.width = this._columns[index].width; });
    state.view = "datagrid";
    // doesn't create the grid survey, because this would read the server
    const { sort, filter } = this.getViewState();
    state.sort = sort || [];
    // saved even if empty, so that loading the state clears the current filter
    state.filter = filter || {};
    return state;
  }

  public set state(newState: IDataGridState) {
    if(!newState) return;
    let { elements } = newState;
    // only a state saved by DataGrid can move answers from details to the table
    if(elements && newState.view !== "datagrid") {
      elements = elements.map(element => {
        const column = this.getColumnByName(element.name);
        return !!column && isDetailByDefault(column) ? { ...element, location: QuestionLocation.Row } : element;
      });
    }
    const { sort, filter } = newState;
    this.viewState = { ...this.getViewState(), columnFilter: "", pageIndex: 0, ...(sort && { sort }), ...(filter && { filter }) };
    this.lockStateChanged();
    try {
      super.state = { ...newState, elements };
    } finally {
      this.unlockStateChanged();
    }
  }

  public resetState(): void {
    this.viewState = {};
    super.resetState();
  }

  public applyTheme(theme: ITheme, baseTheme?: ITheme): void {
    if(!theme && !baseTheme) return;
    this.appliedTheme = baseTheme ? mergeObjects({}, baseTheme, theme) : theme;
    this.gridSurveyValue?.applyTheme(this.appliedTheme);
  }

  // Several changes, one redraw and one onStateChanged. Calls can be nested
  protected changeColumns(change: () => void): void {
    this.columnChanges = (this.columnChanges || 0) + 1;
    try {
      change();
    } finally {
      this.columnChanges--;
      this.rebuild();
      this.stateChanged();
    }
  }

  // The lock of Table can't be nested
  protected stateChanged(): void {
    if(this.columnChanges > 0) return;
    super.stateChanged();
  }

  public moveColumn(from: number, to: number): void {
    super.moveColumn(from, to);
    this.rebuild();
  }

  public setColumnVisibility(columnName: string, isVisible: boolean): void {
    super.setColumnVisibility(columnName, isVisible);
    this.rebuild();
  }

  protected setAllColumnsVisibility(isVisible: boolean): void {
    this.changeColumns(() => super.setAllColumnsVisibility(isVisible));
  }

  public setColumnLocation(columnName: string, location: QuestionLocation): void {
    super.setColumnLocation(columnName, location);
    this.rebuild();
  }

  public setColumnWidth(columnName: string, width: string | number): void {
    super.setColumnWidth(columnName, width);
    this.rebuild();
  }

  public getPageSize(): number {
    return this.matrix.pageSize;
  }

  public setPageSize(value: number): void {
    if(this.isPagingEnabled) {
      this.matrix.pageSize = value;
    }
    super.setPageSize(value);
  }

  public getPageNumber(): number {
    return this.matrix.pageIndex + 1;
  }

  public setPageNumber(value: number): void {
    this.matrix.pageIndex = value - 1;
  }

  public applyFilter(value: string): void {
    if(this.isDataFunction) {
      // eslint-disable-next-line no-console
      console.warn("DataGrid: applyFilter() doesn't work with a data loading function. Use an IDataSource object.");
      return;
    }
    this.filter.searchString = value;
  }

  public applyColumnFilter(columnName: string, value: string): void {
    const field = this.getField(columnName);
    if(!this.canQuery(field)) return;
    // as survey-core does it: only quotes have an escape, and a string can't end with a backslash
    const escaped = (value || "").replace(/\\+$/, "").replace(/(['"])/g, "\\$1");
    this.matrix.filterExpression = escaped ? `{${field}} contains '${escaped}'` : "";
  }

  public sortByColumn(columnName: string, direction: string): void {
    const field = this.getField(columnName);
    if(!this.canQuery(field)) return;
    this.matrix.sortCriteria = [{ field, direction: <"asc" | "desc">direction }];
  }

  // The record field to filter and sort by: the text of a column that is not shown with its value
  private getField(columnName: string): string {
    return this.gridColumns.find(({ column }) => column.name === columnName)?.cell.name || columnName;
  }

  private getColumnName(field: string): string {
    return this.gridColumns.find(({ cell }) => cell.name === field)?.column.name || field;
  }

  // Table columns of all responses that pass the filters, in the shown order
  public async getCsv(): Promise<string> {
    const columns = this._columns.filter(column => this.isColumnVisible(column));
    const records = await this.getFilteredRecords();
    const rows = records.map(record => {
      const response = record[responseKey];
      // The texts of loaded records are kept: making them takes seconds for thousands of responses.
      // Not this.processLoadedDataItem: it keeps records for the shown rows
      const texts = this.loadedById.get(record[rowIdKey])?.texts || super.processLoadedDataItem(response);
      return columns.map(column => getCsvCell(column, response, texts[column.name], this._survey));
    });
    return toCsv(columns.map(column => column.displayName || column.name), rows);
  }

  public async download(type: "csv"): Promise<void> {
    saveCsvFile(await this.getCsv(), "results." + type);
  }

  private async getFilteredRecords(): Promise<Array<any>> {
    const matrix = this.matrix;
    const view = matrix.getDataView();
    const server = this.server;
    const { paging, filtering, sorting } = server?.capabilities || {};
    // if the source can't do it, survey-core reads all records and filters and sorts them itself
    if(!paging || !!view.filter && !filtering || view.sort.length > 0 && !sorting) {
      if(this.wholeRead?.error) {
        matrix.refreshDataSource();
      }
      await matrix.waitForQuestionIsReady();
      // the grid was created again meanwhile
      if(this.matrix !== matrix) return this.getFilteredRecords();
      if(this.wholeRead?.error) throw this.wholeRead.error;
      return matrix.getFilteredData();
    }
    // a data loading function needs a limit, this read tells the number of responses
    if(this.isDataFunction) {
      await server.read({ skip: 0, take: 1, ...view });
    }
    const answer = await server.read({ skip: 0, take: 0, ...view });
    const error = getIncompleteError(answer);
    if(error) throw error;
    const records = Array.isArray(answer) ? answer : answer.records;
    return records.map(response => ({ [responseKey]: response }));
  }

  public render(targetNode: HTMLElement | string): void {
    if(typeof targetNode === "string") {
      targetNode = document.getElementById(targetNode);
    }
    if(this.isRendered) {
      this.destroy();
    }
    super.render(targetNode);
    // the license banner is outside of the survey: these classes give it the variables of the default theme only
    targetNode.classList.add("sd-theme-root", "sjs-theme-overrides");
    this.gridContainer = DocumentHelper.createElement("div", "sa-datagrid");
    targetNode.appendChild(this.gridContainer);
    DataGrid.renderSurvey(this.gridSurvey, this.gridContainer);
    this.renderResult = targetNode;
    placeEmbeddedLicenseBannerLast(targetNode);
  }

  public destroy(): void {
    DataGrid.unmountSurvey(this.gridContainer);
    super.destroy();
  }
}

// For an answer to take: 0. Without this check the file is incomplete and nobody notices it
function getIncompleteError(answer: Array<any> | IDataSourceReadResult): Error {
  if(Array.isArray(answer)) return undefined;
  const { records, total, hasMore } = answer;
  if(total > records.length || total === undefined && hasMore) {
    return new Error(`DataGrid can't export all responses: read() with take: 0 returned only ${records.length} of them.`);
  }
}

function getCssWidth(width: string | number): string {
  return typeof width === "number" ? width + "px" : width;
}
