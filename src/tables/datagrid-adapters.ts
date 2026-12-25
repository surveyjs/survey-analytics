// Lets the interfaces of the Tabulator view (table extensions, table rows) work with the SurveyJS objects of DataGrid
import { Action, IAction, MatrixDropdownRowModelBase, QuestionMatrixDynamicModel } from "survey-core";
import type { DataGrid } from "./datagrid";
import { responseKey, rowIdKey } from "./datagrid-data";
import { ITableExtension, TableExtensions } from "./extensions/tableextensions";
import { Table, TableRow } from "./table";

// The component that shows the HTML element from action.data
export const htmlElementComponent = "sa-html-element";

const warnedNames = new Set<string>();

export function getVisibleExtensions(table: Table, location: string, options?: any): Array<ITableExtension> {
  const extensions: Array<ITableExtension> = new TableExtensions(table).sortExtensions(TableExtensions.getExtensions(location));
  // in ES modules Tabulator and DataGrid share the registry
  const isReplaced = (extension: ITableExtension) => !extension.getAction &&
    extensions.some(({ name, getAction }) => name === extension.name && !!getAction);
  return extensions.filter(extension => !isReplaced(extension) && table.allowExtension(extension, options));
}

export function getExtensionActions(table: Table, location: string, options?: any): Array<IAction> {
  return getVisibleExtensions(table, location, options)
    // the matrix has its own details button
    .filter(({ name }) => location !== "row" || name !== "details")
    .map(extension => extension.getAction ? extension.getAction(table, options) : createAction(extension, table, options))
    .filter(action => !!action);
}

function createAction(extension: ITableExtension, table: Table, options: any): IAction {
  const element = extension.render?.(table, options);
  if(!element) return null;
  const id = "sa-ext-" + extension.name;
  if(element.tagName !== "BUTTON" && element.getAttribute("role") !== "button") {
    return { id, component: htmlElementComponent, data: element };
  }
  const getTitle = () => element.textContent.trim() || element.getAttribute("aria-label") || "";
  const action = new Action({
    id,
    title: getTitle(),
    action: () => {
      element.click();
      action.title = getTitle();
    },
  });
  return action;
}

export function warnAboutColumnExtensions(table: Table): void {
  [...getVisibleExtensions(table, "column"), ...getVisibleExtensions(table, "columnfilter")].forEach(({ name }) => {
    if(warnedNames.has(name)) return;
    warnedNames.add(name);
    // eslint-disable-next-line no-console
    console.warn(`DataGrid doesn't support table extensions in column headers. The "${name}" extension is ignored.`);
  });
}

export class DataGridRow extends TableRow {
  public readonly record: any;

  constructor(private grid: DataGrid, matrixRow: MatrixDropdownRowModelBase) {
    super(grid, undefined, undefined);
    const id = matrixRow.getValue(rowIdKey);
    this.record = grid.getTableData().find(record => record[rowIdKey] === id);
  }

  private get matrix(): QuestionMatrixDynamicModel {
    return <QuestionMatrixDynamicModel>this.grid.gridSurvey.getQuestionByName("grid");
  }
  // Undefined if the row is on another page. Not stored, because sorting and paging can give a matrix row another record
  private get matrixRow(): MatrixDropdownRowModelBase {
    return this.matrix.visibleRows.find(row => this.isShownIn(row));
  }
  private isShownIn(matrixRow: MatrixDropdownRowModelBase): boolean {
    return matrixRow.getValue(rowIdKey) === this.record[rowIdKey];
  }

  public getElement(): HTMLElement {
    const matrixRow = this.matrixRow;
    return matrixRow && this.matrix.renderedTable.rows
      .find(({ row, isErrorsRow, isDetailRow }) => row === matrixRow && !isErrorsRow && !isDetailRow)?.getRootElement();
  }

  public getRowData(): any {
    const response = this.record[responseKey];
    return { ...this.grid.getDisplayTexts(response), [responseKey]: response };
  }

  public getDataPosition(): number {
    const data = this.grid.getData();
    return Array.isArray(data) ? data.indexOf(this.record[responseKey]) : null;
  }

  // DataGrid fires onToggleDetails for these methods and for the details button of the matrix
  public openDetails(): void {
    this.matrixRow?.showDetailPanel();
  }

  public closeDetails(): void {
    // called for every created row when a column is moved, so check first what is cheap
    this.matrix.visibleRows.find(row => row.isDetailPanelShowing && this.isShownIn(row))?.hideDetailPanel();
  }

  public toggleDetails(): void {
    if(this.matrixRow?.isDetailPanelShowing) {
      this.closeDetails();
    } else {
      this.openDetails();
    }
  }
}
