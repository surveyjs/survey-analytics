import { IDataSource, QuestionFilterModel, QuestionMatrixDynamicModel, SurveyModel } from "survey-core";
import { placeEmbeddedLicenseBannerLast } from "../utils";
import { DocumentHelper } from "../utils/documentHelper";
import { IColumn, IColumnData, QuestionLocation } from "./config";
import { getGridColumns, IGridColumn, isDetailByDefault } from "./datagrid-columns";
import { createRecord } from "./datagrid-data";
import { GetDataFn, Table } from "./table";
import { ITableOptions } from "./table-interfaces";

export interface IDataGridOptions extends ITableOptions {
  downloadButtons?: Array<string>;
}

// Table's constructor calls initialize(), so the fields must not have initializers: they would overwrite its results
export class DataGrid extends Table {
  // Set by the bundle entry
  public static renderSurvey: (survey: SurveyModel, element: HTMLElement) => void;
  public static unmountSurvey: (element: HTMLElement) => void;

  private gridColumns: Array<IGridColumn>;
  private gridSurveyValue: SurveyModel;
  // Sort, filter and page of the previous grid survey, restored in the next one
  private viewState: { sort: Array<any>, filter: any, pageIndex: number };
  private gridContainer: HTMLElement;
  private isRebuildLocked: boolean;

  constructor(survey: SurveyModel, data: Array<any> | IDataSource, options?: IDataGridOptions, columnsData: Array<IColumnData> = []) {
    super(survey, <Array<any> | GetDataFn>data, { pageSize: 10, ...options }, columnsData);
  }

  public get gridSurvey(): SurveyModel {
    if(!this.gridSurveyValue) {
      this.gridSurveyValue = this.createGridSurvey();
      this.restoreViewState();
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
      record.gridTexts = this.getChangedTexts(item, texts);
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
    const columns = this.gridColumns.filter(({ column }) => this.isColumnVisible(column));
    const details = this.gridColumns.filter(({ column }) => column.location === QuestionLocation.Row);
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
        const text = (<any>options.question).data?.value?.gridTexts?.[options.question.name];
        if(text !== undefined) {
          options.displayValue = text;
        }
      });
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
      pageIndex: this.matrix.pageIndex,
    };
    this.gridSurveyValue = undefined;
  }

  private restoreViewState(): void {
    if(!this.viewState) return;
    this.filter.uiState = this.viewState.filter;
    this.matrix.sortCriteria = this.viewState.sort;
    this.matrix.pageIndex = this.viewState.pageIndex;
  }

  private rebuild(): void {
    if(this.isRebuildLocked) return;
    this.resetGridSurvey();
    if(this.isRendered) {
      const targetNode = this.renderResult;
      this.destroy();
      this.render(targetNode);
    }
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
    throw new Error("Not implemented");
  }

  public applyColumnFilter(columnName: string, value: string): void {
    throw new Error("Not implemented");
  }

  public sortByColumn(columnName: string, direction: string): void {
    throw new Error("Not implemented");
  }

  public render(targetNode: HTMLElement | string): void {
    if(typeof targetNode === "string") {
      targetNode = document.getElementById(targetNode);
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
