import { IDataSource, ITheme, mergeObjects, QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { placeEmbeddedLicenseBannerLast } from "../utils";
import { DocumentHelper } from "../utils/documentHelper";
import { IColumn, IColumnData, ITableState, QuestionLocation } from "./config";
import { getGridColumns, IGridColumn, isDetailByDefault } from "./datagrid-columns";
import { createRecord, gridTextsKey } from "./datagrid-data";
import { GetDataFn, Table } from "./table";
import { ITableOptions } from "./table-interfaces";

export interface IDataGridOptions extends ITableOptions {
  downloadButtons?: Array<string>;
}

export interface IDataGridState extends ITableState {
  sort?: Array<{ field: string, direction?: "asc" | "desc" }>;
  filter?: any;
  view?: "datagrid";
}

// Table's constructor calls initialize(), so the fields must not have initializers: they would overwrite its results
export class DataGrid extends Table {
  // Set by the bundle entry
  public static renderSurvey: (survey: SurveyModel, element: HTMLElement) => void;
  public static unmountSurvey: (element: HTMLElement) => void;

  private gridColumns: Array<IGridColumn>;
  private gridSurveyValue: SurveyModel;
  // Sort, filters and page to restore in the next grid survey
  private viewState: { sort?: Array<any>, filter?: any, columnFilter?: string, pageIndex?: number };
  private appliedTheme: ITheme;
  private gridContainer: HTMLElement;
  private isRebuildLocked: boolean;

  constructor(survey: SurveyModel, data: Array<any> | IDataSource, options?: IDataGridOptions, columnsData: Array<IColumnData> = []) {
    super(survey, <Array<any> | GetDataFn>data, { ...options, pageSize: options?.pageSize || 10 }, columnsData);
  }

  public get gridSurvey(): SurveyModel {
    if(!this.gridSurveyValue) {
      this.gridSurveyValue = this.createGridSurvey();
      this.restoreViewState();
      // attached after the restore, so that it is not reported as a change
      this.watchViewState();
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
    super.initTableData(data);
    this.resetGridSurvey();
  }

  protected processLoadedDataItem(item: any): any {
    const texts = super.processLoadedDataItem(item);
    const record = createRecord(item, texts, this.gridColumns);
    if(this.options.onGetQuestionValue) {
      record[gridTextsKey] = this.getChangedTexts(item, texts);
    }
    return record;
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

  private createGridSurvey(): SurveyModel {
    // columns can be moved after the records are created
    const gridColumns = [...this.gridColumns].sort((a, b) => this._columns.indexOf(a.column) - this._columns.indexOf(b.column));
    const columns = gridColumns.filter(({ column }) => this.isColumnVisible(column));
    const details = gridColumns.filter(({ column }) => column.location === QuestionLocation.Row);
    const survey = new SurveyModel({
      showNavigationButtons: false,
      showCompletedPage: false,
      width: "100%",
      elements: [
        { type: "filter", name: "filter", targetQuestion: "grid" },
        {
          type: "matrixdynamic",
          name: "grid",
          titleLocation: "top",
          rowCount: 0,
          readOnlyMode: "view",
          allowAddRows: false,
          allowRemoveRows: false,
          allowSort: true,
          maxSortLevel: 3,
          alternateRows: true,
          pageSize: this.isPagingEnabled ? this.currentPageSize : 0,
          columns: columns.map(({ column, cell }) => ({ ...cell, width: getCssWidth(column.width) })),
          detailElements: details.map(({ detail }) => detail),
          detailPanelMode: details.length > 0 ? "underRow" : "none",
        },
      ],
    });
    survey.locale = this._survey.locale;
    if(this.options.onGetQuestionValue) {
      survey.onGetQuestionDisplayValue.add((_, options) => {
        // the data of a cell question is its matrix row
        const text = (<any>options.question).data?.value?.[gridTextsKey]?.[options.question.name];
        if(text !== undefined) {
          options.displayValue = text;
        }
      });
    }
    if(this.appliedTheme) {
      survey.applyTheme(this.appliedTheme);
    }
    (<QuestionMatrixDynamicModel>survey.getQuestionByName("grid")).dataSource = { read: () => this.tableData };
    return survey;
  }

  private get isPagingEnabled(): boolean {
    return this.options.paginationEnabled !== false;
  }

  // The next access to gridSurvey creates it again
  private resetGridSurvey(): void {
    if(!this.gridSurveyValue) return;
    this.viewState = {
      sort: this.matrix.sortCriteria.map(({ field, direction }) => ({ field, direction })),
      filter: this.filter.uiState,
      columnFilter: this.matrix.filterExpression,
      pageIndex: this.matrix.pageIndex,
    };
    this.gridSurveyValue = undefined;
  }

  private restoreViewState(): void {
    if(!this.viewState) return;
    const { sort = [], filter = {}, columnFilter = "", pageIndex = 0 } = this.viewState;
    this.filter.uiState = filter;
    this.matrix.filterExpression = columnFilter;
    this.matrix.sortCriteria = sort;
    this.matrix.pageIndex = pageIndex;
  }

  private watchViewState(): void {
    this.gridSurveyValue.onUIStateChanged.add((_, options) => {
      if(options.changedProperty === "filter") {
        this.stateChanged();
      }
    });
    this.matrix.registerFunctionOnPropertyValueChanged("sortCriteria", () => this.stateChanged());
  }

  private rebuild(): void {
    if(this.isRebuildLocked) return;
    this.resetGridSurvey();
    if(this.isRendered) {
      this.render(this.renderResult);
    }
  }

  public get state(): IDataGridState {
    const state = super.state as IDataGridState;
    state.elements.forEach((element, index) => { element.width = this._columns[index].width; });
    state.view = "datagrid";
    state.sort = this.matrix.sortCriteria.map(({ field, direction }) => ({ field, direction }));
    // saved even if empty, so that loading the state clears the current filter
    state.filter = this.filter.uiState || {};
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
    this.resetGridSurvey();
    const { sort, filter } = newState;
    this.viewState = { ...this.viewState, ...(sort && { sort }), ...(filter && { filter }) };
    this.lockStateChanged();
    try {
      super.state = { ...newState, elements };
    } finally {
      this.unlockStateChanged();
    }
  }

  public resetState(): void {
    this.gridSurveyValue = undefined;
    this.viewState = undefined;
    super.resetState();
  }

  public applyTheme(theme: ITheme, baseTheme?: ITheme): void {
    if(!theme && !baseTheme) return;
    this.appliedTheme = baseTheme ? mergeObjects({}, baseTheme, theme) : theme;
    this.gridSurveyValue?.applyTheme(this.appliedTheme);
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
    this.isRebuildLocked = true;
    try {
      super.setAllColumnsVisibility(isVisible);
    } finally {
      this.isRebuildLocked = false;
    }
    this.rebuild();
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
    this.filter.searchString = value;
  }

  public applyColumnFilter(columnName: string, value: string): void {
    // as survey-core does it: only quotes have an escape, and a string can't end with a backslash
    const escaped = (value || "").replace(/\\+$/, "").replace(/(['"])/g, "\\$1");
    this.matrix.filterExpression = escaped ? `{${this.getField(columnName)}} contains '${escaped}'` : "";
  }

  public sortByColumn(columnName: string, direction: string): void {
    this.matrix.sortCriteria = [{ field: this.getField(columnName), direction: <"asc" | "desc">direction }];
  }

  // The record field to filter and sort by: the text of a column that is not shown with its value
  private getField(columnName: string): string {
    return this.gridColumns.find(({ column }) => column.name === columnName)?.cell.name || columnName;
  }

  public render(targetNode: HTMLElement | string): void {
    if(typeof targetNode === "string") {
      targetNode = document.getElementById(targetNode);
    }
    if(this.isRendered) {
      this.destroy();
    }
    super.render(targetNode);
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

function getCssWidth(width: string | number): string {
  return typeof width === "number" ? width + "px" : width;
}
