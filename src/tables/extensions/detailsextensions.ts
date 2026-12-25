import { TableRow } from "../table";
import { Table } from "../table";
import { DocumentHelper } from "../../utils/documentHelper";
import { ColumnDataType, QuestionLocation } from "../config";
import { TableExtensions } from "./tableextensions";
import { localization } from "../../localizationManager";

export class Details {
  constructor(
    protected table: Table,
    private row: TableRow,
    protected targetNode: HTMLElement
  ) {
    this.detailsTable = DocumentHelper.createElement(
      "table",
      "sa-table__detail-table"
    );
    this.table.onColumnsLocationChanged.add(this.onColumnsLocationChangedCallback);
  }
  private onColumnsLocationChangedCallback = () => {
    this.close();
  };
  private detailsTable: HTMLElement;
  protected location = "details";

  public open(): void {
    this.detailsTable.innerHTML = "";
    var rows: HTMLElement[] = [];
    this.table.columns
      .filter((column) => column.location === QuestionLocation.Row && column)
      .forEach((column) => {
        var row = DocumentHelper.createElement("tr", "sa-table__detail");
        var td1 = DocumentHelper.createElement("td");
        td1.appendChild(document.createTextNode(column.displayName));
        var td2 = DocumentHelper.createElement("td");
        td2.textContent = this.row.getRowData()[column.name];
        if(column.dataType === ColumnDataType.Image) {
          const imageElement = DocumentHelper.createElement("img", "", {
            src: td2.textContent
          });
          td2.innerHTML = "";
          td2.appendChild(imageElement);
        }
        if(column.dataType === ColumnDataType.NestedTable) {
          this.row.renderNestedTable(column, td2);
        }
        var td3 = DocumentHelper.createElement("td");
        td3.appendChild(this.createShowAsColumnButton(column.name));
        row.appendChild(td3);
        row.appendChild(td1);
        row.appendChild(td2);
        rows.push(row);
      });
    var row = DocumentHelper.createElement("tr", "sa-table__detail sa-table-detail__actions");
    var td = DocumentHelper.createElement("td", "", { colSpan: 3 });
    var extensions = new TableExtensions(this.table);
    extensions.render(td, "details", { row: this.row });
    if(td.children.length != 0) {
      row.appendChild(td);
      rows.push(row);
    }

    rows.forEach((row) => {
      this.detailsTable.appendChild(row);
    });
    this.targetNode.appendChild(this.detailsTable);
  }

  protected createShowAsColumnButton = (columnName: string): HTMLElement => {
    const button = DocumentHelper.createSvgButton("movetovertical-24x24", localization.getString("showAsColumn"));
    // "button",
    // "sa-table__btn sa-table__btn--gray"
    button.onclick = (e) => {
      e.stopPropagation();
      this.table.setColumnLocation(columnName, QuestionLocation.Column);
    };

    return button;
  };

  public destroy(): void {
    this.table.onColumnsLocationChanged.remove(this.onColumnsLocationChangedCallback);
  }

  public close() {
    if(!!this.detailsTable.parentNode) {
      this.detailsTable.parentNode.removeChild(this.detailsTable);
    }
  }
}
