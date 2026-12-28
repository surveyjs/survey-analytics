// Lets the interfaces of the Tabulator view (table extensions, table rows) work with the SurveyJS objects of DataGrid
import { Action, ActionContainer, IAction, MatrixDropdownRowModelBase, QuestionMatrixDynamicModel } from "survey-core";
import type { DataGrid } from "./datagrid";
import { responseKey, rowIdKey } from "./datagrid-data";
import { ITableExtension, TableExtensions } from "./extensions/tableextensions";
import { Table, TableRow } from "./table";

// The component that shows the HTML element from action.data
export const htmlElementComponent = "sa-html-element";

// The search box and the details button are parts of the grid itself. These extensions have no actions,
// they are registered so that the parts can be removed by name, as in Tabulator
export const searchExtension: ITableExtension = { location: "header", name: "filter", visibleIndex: 1, getAction: () => null };
export const detailsExtension: ITableExtension = { location: "row", name: "details", visibleIndex: 0, getAction: () => null };
TableExtensions.registerExtension(searchExtension);
TableExtensions.registerExtension(detailsExtension);

// in ES modules Tabulator and DataGrid share the registry. DataGrid has its own way to do what these buttons do
const tabulatorColumnExtensions = ["drag", "sort", "hide", "movetodetails", "filter"];
const warnedNames = new Set<string>();

export function getVisibleExtensions(location: string): Array<ITableExtension> {
  const extensions = TableExtensions.getExtensions(location);
  // in ES modules Tabulator and DataGrid share the registry
  const isReplaced = (extension: ITableExtension) => !extension.getAction &&
    extensions.some(({ name, getAction }) => name === extension.name && !!getAction);
  return new TableExtensions(null).sortExtensions(extensions.filter(extension => !isReplaced(extension)));
}

export function getExtensionActions(table: Table, location: string, options?: any): Array<IAction> {
  return getVisibleExtensions(location)
    // the matrix has its own details button
    .filter(({ name }) => location !== "row" || name !== "details")
    .filter(extension => table.allowExtension(extension, options))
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
  const getTitle = () => element.textContent.trim() || element.getAttribute("aria-label") || element.title;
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

// An extension or an event handler can return the same Action object each time. The old toolbar would dispose it,
// or stay in memory as its listener
export function releaseActions(toolbar: ActionContainer, suppliedActions: Array<IAction>): void {
  toolbar.actions.filter(action => suppliedActions.indexOf(action) > -1).forEach(action => {
    const owner = action.owner;
    toolbar.actions.splice(toolbar.actions.indexOf(action), 1);
    if(owner !== toolbar) {
      // the action is already in a toolbar of another grid
      action.owner = owner;
    }
  });
}

export function warnAboutColumnExtensions(): void {
  [...getVisibleExtensions("column"), ...getVisibleExtensions("columnfilter")].forEach(({ name }) => {
    if(warnedNames.has(name) || tabulatorColumnExtensions.indexOf(name) > -1) return;
    warnedNames.add(name);
    // eslint-disable-next-line no-console
    console.warn(`DataGrid doesn't support table extensions in column headers. The "${name}" extension is ignored.`);
  });
}

export class DataGridRow extends TableRow {
  public readonly record: any;
  private rowData: any;

  constructor(private grid: DataGrid, { record, texts }: { record: any, texts: any }) {
    super(grid, undefined, undefined);
    this.record = record;
    this.rowData = { ...texts, [responseKey]: record[responseKey] };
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
    return this.rowData;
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
