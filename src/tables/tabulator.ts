import { GetDataFn, Table, TableRow } from "./table";
import { ITableOptions } from "./table-interfaces";
import { SurveyModel, Event, Question, ItemValue, ITheme, mergeObjects, surveyLocalization } from "survey-core";
import { ColumnDataType, IColumn, IColumnData, QuestionLocation } from "./config";
import { DocumentHelper } from "../utils/documentHelper";
import { placeEmbeddedLicenseBannerLast, stripHtml } from "../utils";
import { localization } from "../localizationManager";
import { ARIAL_FONT } from "./custom_jspdf_font";
import { svgTemplate } from "../svgbundle";
import type { DownloadType, SortDirection, TabulatorFull, RowComponent } from "tabulator-tables";
import { TableExtensions } from "./extensions/tableextensions";
import { DashboardTheme } from "../theme";
import { createActionDropdown } from "../utils/dropdownActionWidget";

import "./tabulator.scss";

if(!!document) {
  const templateHolder = document.createElement("div");
  templateHolder.style.display = "none";
  templateHolder.innerHTML = svgTemplate;
  document.head.appendChild(templateHolder);
}
interface ITabulatorOptions extends ITableOptions {
  tabulatorOptions?: any;
  downloadHiddenColumns?: boolean;
  actionsColumnWidth?: number;
  columnMinWidth?: number;
  downloadButtons?: Array<string>;
  downloadOptions?: { [type: string]: any };
  /*
   *use  to change options dynamically
   */
  onDownloadCallbacks?: {
    [type: string]: (tabulator: Tabulator, options: any) => void,
  };
  xlsx?: any;
  jspdf?: any;
}

export const defaultDownloadOptions = {
  fileName: "results",
  pdf: {
    orientation: "landscape",
    autoTable: function (doc: any) {
      doc.addFileToVFS("custom_helvetica.ttf", ARIAL_FONT);
      doc.addFont("custom_helvetica.ttf", "custom_helvetica", "normal");
      return {
        styles: {
          font: "custom_helvetica",
          fontStyle: "normal",
          minCellWidth: 100,
        },
        margin: { top: 10, right: 10, bottom: 10, left: 10 },
      };
    },
  },
  csv: { delimiter: "," },
  xlsx: { sheetName: "results" },
};

export const defaultOptions: ITabulatorOptions = {
  tabulatorOptions: {},
  actionsColumnWidth: 56,
  columnMinWidth: 384,
  downloadHiddenColumns: false,
  downloadButtons: ["csv"],
  downloadOptions: defaultDownloadOptions,
  onDownloadCallbacks: {
    pdf: (tabulator: Tabulator, options) => {
      const minWidth =
        (tabulator.tabulatorTables
          .getColumns(true)
          .filter((col: any) => col.isVisible()).length -
          1) *
        186.72;
      if(minWidth > 841.89) {
        options.jsPDF = { format: [595.28, minWidth] };
      }
    },
  },
};

const rtlLanguages = ["ar", "fa", "he"];

// survey-core records direction only for locales registered with rtl: true.
// Fall back to the language code so ar/fa/he still enable RTL when that pack is not loaded,
// and so regional codes such as "ar-SA" follow their base language.
const isRtlLocale = (locale: string): boolean => {
  if(!locale) return false;
  const normalized = locale.toLowerCase();
  const language = normalized.split("-")[0];
  const directions = surveyLocalization.localeDirections;
  if(directions[normalized] === "rtl" || directions[language] === "rtl") return true;
  return rtlLanguages.indexOf(language) !== -1;
};

const escapeCellFormula = (field: string) => {
  const formulaPrefix = ["=", "+", "-", "@", String.fromCharCode(0x09), String.fromCharCode(0x0d)];
  if(formulaPrefix.some(prefix => field.startsWith(prefix))) {
    return "'" + field;
  } else {
    return field;
  }
};

const decodeHtmlEntities = (text: string): string => {
  if(typeof text !== "string") return text;
  const entityMap: { [key: string]: string } = {
    // eslint-disable-next-line surveyjs/eslint-plugin-i18n/only-english-or-code
    "&#10004;": "+",
    // eslint-disable-next-line surveyjs/eslint-plugin-i18n/only-english-or-code
    "&check;": "✓",
    // eslint-disable-next-line surveyjs/eslint-plugin-i18n/only-english-or-code
    "&checkmark;": "✓",
    // eslint-disable-next-line surveyjs/eslint-plugin-i18n/only-english-or-code
    "&#x2713;": "✓",
    // eslint-disable-next-line surveyjs/eslint-plugin-i18n/only-english-or-code
    "&#9745;": "☑",
    // eslint-disable-next-line surveyjs/eslint-plugin-i18n/only-english-or-code
    "&#x2611;": "☑",
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&apos;": "'"
  };

  let decoded = text;
  for(const entity in entityMap) {
    decoded = decoded.replace(new RegExp(entity, "g"), entityMap[entity]);
  }
  return decoded;
};

// Tabulator keeps a filter with an empty value active, although it does not narrow the results.
// Filters can be nested arrays; applyFilter passes a function as "field" and its parameters as "type".
const isFilterApplied = (filter: any): boolean => {
  if(Array.isArray(filter)) return filter.some(isFilterApplied);
  const value = typeof filter.field === "function" && filter.type ? filter.type.value : filter.value;
  return value !== undefined && value !== null && value !== "";
};

type TabulatorParameters = ConstructorParameters<typeof TabulatorFull>;
type TabulatorConstuctor = { new (...args: TabulatorParameters): TabulatorFull };
export class Tabulator extends Table {
  private _appliedTheme: DashboardTheme;
  private _theme = new DashboardTheme();

  private static tabulatorTablesConstructor: TabulatorConstuctor;
  public static initTabulatorConstructor(tabulatorTablesConstructor: TabulatorConstuctor): void {
    this.tabulatorTablesConstructor = tabulatorTablesConstructor;
  }
  public static set haveCommercialLicense(val: boolean) {
    Table.haveCommercialLicense = val;
  }

  public onAfterRender: Event<(sender: Table, options: any) => any, Table, any> = new Event<(sender: Table, options: any) => any, Table, any>();

  protected afterRender(contentContainer: HTMLElement) {
    this.onAfterRender.fire(this, { htmlElement: contentContainer });
  }

  constructor(
    survey: SurveyModel,
    data: Array<Object> | GetDataFn,
    options?: ITabulatorOptions,
    _columnsData: Array<IColumnData> = []
  ) {
    super(survey, data, options, _columnsData);
    if(((options && options.xlsx) || (!!window && window["XLSX"] !== undefined)) && defaultOptions.downloadButtons.indexOf("xlsx") === -1) {
      defaultOptions.downloadButtons.unshift("xlsx");
    }
    if(((options && options.jspdf) || (!!window && window["jspdf"] !== undefined)) && defaultOptions.downloadButtons.indexOf("pdf") === -1) {
      defaultOptions.downloadButtons.unshift("pdf");
    }
    this._options = Object.assign({}, defaultOptions, this._options);
  }

  private readonly COLUMN_MIN_WIDTH = 155;
  public tabulatorTables: TabulatorFull = null;
  private tableContainer: HTMLElement = null;
  private noVisibleColumnsBanner: HTMLElement = null;
  private resizeObserver: ResizeObserver = null;
  private resizeFrame: number = 0;
  private currentDownloadType: string = "";
  private isRemoteDataLoaded: boolean = false;

  protected supportSoftRefresh() {
    return true;
  }

  private isRtlLanguage(): boolean {
    return isRtlLocale(this._survey.rootLang) || isRtlLocale(localization.currentLocale);
  }

  protected softRefresh() {
    if(!this.isRendered) return;
    this.layout(true);
  }

  public render(targetNode: HTMLElement | string): void {
    super.render(targetNode);
    // A new Tabulator instance and filter editors start without filters
    this.nestedRowsFilter = null;
    if(typeof targetNode === "string") {
      targetNode = document.getElementById(targetNode);
    }
    targetNode.className += " sa-table sa-tabulator";
    if(this.isRtlLanguage()) {
      targetNode.setAttribute("dir", "rtl");
    } else {
      targetNode.removeAttribute("dir");
    }
    if(!this._appliedTheme) {
      this._appliedTheme = this.theme;
    }
    if(this._appliedTheme) {
      this._appliedTheme.applyThemeToElement(targetNode);
    }

    const columns = this.getColumns();
    const data = this.tableData;

    var wrapper = DocumentHelper.createElement("div", "sa-tabulator__wrapper");
    var container = DocumentHelper.createElement("div", "sa-tabulator__container");
    var header = DocumentHelper.createElement("div", "sa-tabulator__header");
    var footer = DocumentHelper.createElement("div", "sa-tabulator__footer");
    var paginationElement = DocumentHelper.createElement("div", "sa-tabulator__pagination-container");
    this.tableContainer = DocumentHelper.createElement("div", "sa-tabulator__table-container");

    container.appendChild(header);
    container.appendChild(this.tableContainer);
    container.appendChild(footer);
    wrapper.appendChild(container);
    targetNode.appendChild(wrapper);
    this.noVisibleColumnsBanner = null;
    placeEmbeddedLicenseBannerLast(targetNode);

    const isRemoteData = data === undefined && typeof this.data === "function";
    this.isRemoteDataLoaded = false;
    var config: any = {};
    Object.assign(
      config,
      {
        data,
        layout: "fitColumns",
        pagination: this.options.paginationEnabled !== false,
        paginationMode: "local",
        paginationSize: this.currentPageSize,
        movableColumns: true,
        maxHeight: "50vw",
        autoResize: false,
        columns,
        rowFormatter: this.rowFormatter,
        paginationElement: paginationElement,
        tooltipsHeader: true,
        downloadRowRange: "all",
        columnMinWidth: (this.options as ITabulatorOptions).columnMinWidth,
        paginationButtonCount: 3,
        nestedFieldSeparator: false,
        // Tabulator calls this function each time it shows an empty table
        placeholder: () => this.getPlaceholder(isRemoteData),
        dependencies: {
          jspdf: this._options.jspdf,
          XLSX: this._options.xlsx
        },
        textDirection: this.isRtlLanguage() ? "rtl" : "auto",
        columnDefaults: {
          tooltip: (_: MouseEvent, cell: any) => {
            const span = document.createElement("span");
            span.innerText = cell.getValue();
            return span.innerHTML;
          }
        },
      },
      this._options.tabulatorOptions
    );
    if(isRemoteData) {
      delete config.data;
      config.pagination = true;
      config.paginationMode = "remote";
      config.paginationSize = this.currentPageSize,
      config.ajaxFiltering = true; // Tabulator v4.8
      config.filterMode = "remote"; // Tabulator v6.2
      config.ajaxSorting = true; // Tabulator v4.8
      config.sortMode = "remote"; // Tabulator v6.2
      config.ajaxURL = "function",
      config.ajaxRequestFunc = (url, config, params) => {
        return new Promise<{ data: Array<Object>, last_page: number }>((resolve, reject) => {
          const dataLoadingCallback = (loadedData: { data: Array<Object>, totalCount: number, error?: any }) => {
            if(!loadedData.error && Array.isArray(loadedData.data)) {
              this.isRemoteDataLoaded = true;
              resolve({ data: loadedData.data.map(item => this.processLoadedDataItem(item)), last_page: Math.ceil(loadedData.totalCount / params.size) });
            } else {
              reject();
            }
          };
          const dataLoadingPromise = (this.data as GetDataFn)({
            offset: (params.page - 1) * params.size,
            limit: params.size,
            filter: this.tabulatorTables?.getFilters(false),
            sort: this.tabulatorTables?.getSorters().map(s => ({ field: s.field, direction: s.dir })),
            callback: dataLoadingCallback
          });
          if(dataLoadingPromise) {
            dataLoadingPromise.then(dataLoadingCallback);
          }
        });
      };
    }

    this.tabulatorTables = new Tabulator.tabulatorTablesConstructor(this.tableContainer, config);
    this.observeContainerResize();
    // Tabulator re-renders its page buttons ("First Page", "Show Page 2", ...) on every page change.
    this.stopObservingPaginationTitles?.();
    this.stopObservingPaginationTitles = DocumentHelper.observeNativeTitles(paginationElement);
    this.tabulatorTables.on("columnResized", this.columnResizedCallback);
    this.tabulatorTables.on("columnMoved", this.columnMovedCallback);
    this.tabulatorTables.on("tableBuilt", () => {
      this.renderResult = targetNode;
      this.updateNoVisibleColumnsBanner();
      this.afterRender(targetNode);
    });

    const extensionsContainer = DocumentHelper.createElement("div", "sa-table__header-extensions");
    this.extensions.render(extensionsContainer, "header");
    header.appendChild(extensionsContainer);
    header.appendChild(this.createDownloadsBar());
    this.extensions.render(footer, "footer");
    footer.appendChild(paginationElement);
    this.renderResult = targetNode;
    this.updateNoVisibleColumnsBanner();
  }

  private hasDisplayedColumns(): boolean {
    // Row action columns have no field. Tabulator has no columns at all until it is built.
    const gridColumns = this.tabulatorTables.getColumns().filter(column => !!column.getField());
    if(gridColumns.length > 0) return gridColumns.some(column => column.isVisible());
    return this._columns.some(column => this.isColumnVisible(column));
  }

  private updateNoVisibleColumnsBanner(): void {
    const showBanner = !this.hasDisplayedColumns();
    if(showBanner === !!this.noVisibleColumnsBanner) return;
    if(showBanner) {
      this.noVisibleColumnsBanner = DocumentHelper.createElement("div", "sa-tabulator__no-visible-columns", {
        textContent: localization.getString("noVisibleColumns"),
      });
      this.tableContainer.parentElement.insertBefore(this.noVisibleColumnsBanner, this.tableContainer);
      this.tableContainer.style.display = "none";
    } else {
      this.noVisibleColumnsBanner.remove();
      this.noVisibleColumnsBanner = null;
      this.tableContainer.style.display = "";
    }
  }

  private getPlaceholder(isRemoteData: boolean): string {
    // Tabulator ignores later values if the first one is empty, so reserve the space while the first page is loading
    if(isRemoteData && !this.isRemoteDataLoaded) return "&nbsp;";
    const hasHiddenRows = isRemoteData
      ? this.tabulatorTables.getFilters(false).some(isFilterApplied)
      : this.tabulatorTables?.getDataCount() > 0;
    return localization.getString(hasHiddenRows ? "noMatchingResponses" : "noDataToDisplay");
  }

  private createDownloadsBar(): HTMLElement {
    /*
    var createDownloadButton = (type: DownloadType, caption: string): HTMLElement => {
      const btn = DocumentHelper.createElement(
        "button",
        "sa-table__btn sa-table__btn--small sa-table__btn--gray",
        {
          innerText: caption,
          onclick: () => {
            this.download(type);
          },
        }
      );
      return btn;
    };

    var container = DocumentHelper.createElement(
      "div",
      "sa-tabulator__downloads-bar"
    );

    this._options.downloadButtons.forEach((type: DownloadType) => {
      container.appendChild(
        createDownloadButton(
          type,
          localization.getString(`${type}DownloadCaption`)
        )
      );
    });
    return container;
    */

    const values = this._options.downloadButtons.map(val => { return { value: val, text: localization.getString(`${val}DownloadCaption`), title: localization.getString(`${val}DownloadHint`) }; });
    const exportAsAction = createActionDropdown({
      options: values,
      isSelected: (option: any) => false,
      handler: (e: any) => {
        if(!!e) {
          this.download(e);
        }
        return true;
      },
      title: localization.getString("exportAs"),
      showArrow: false
    });
    exportAsAction.className += " sa-tabulator__downloads-bar sa-button-brand-secondary";
    return exportAsAction;
  }

  // Tabulator's own autoResize redraws synchronously inside its ResizeObserver callback,
  // which makes browsers report "ResizeObserver loop completed with undelivered notifications".
  private observeContainerResize(): void {
    this.stopObservingContainerResize();
    if(typeof ResizeObserver === "undefined") return;
    const container = this.tableContainer;
    let lastWidth = container.clientWidth;
    this.resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => {
        const width = container.clientWidth;
        if(!width || width === lastWidth) return;
        lastWidth = width;
        this.tabulatorTables?.redraw();
      });
    });
    this.resizeObserver.observe(container);
  }

  private stopObservingContainerResize(): void {
    if(!this.resizeObserver) return;
    this.resizeObserver.disconnect();
    this.resizeObserver = null;
    cancelAnimationFrame(this.resizeFrame);
  }

  private stopObservingPaginationTitles: () => void;

  public destroy = () => {
    this.stopObservingContainerResize();
    this.stopObservingPaginationTitles?.();
    this.stopObservingPaginationTitles = undefined;
    this.tabulatorTables.destroy();
    super.destroy();
  };

  private columnMovedCallback = (column: any, columns: any[]) => {
    var from = this._columns.indexOf(this.getColumnByName(column.getField()));
    const rowExtensions = TableExtensions.getExtensions("row").filter(e => e.visibleIndex >= 0);
    var to = columns.indexOf(column) - rowExtensions.length;
    this.moveColumn(from, to);
    this.disableColumnReorder();
  };

  private columnResizedCallback = (column: any) => {
    this.setColumnWidth(column.getField(), column.getWidth());
    this.layout();
  };

  private rowFormatter = (row: RowComponent): void => {
    const tableRow = new TabulatorRow(
      this,
      row.getCells()[0].getElement(),
      row.getElement(),
      row
    );
    tableRow.onToggleDetails.add(() => {
      row.normalizeHeight();
      this.layout();
    });
    tableRow.render();
    this._rows.push(tableRow);
  };

  private getNestedCellDisplayValue(question: Question, field: string, value: any): any {
    if(value === undefined || value === null) return value;
    let choices: any[];
    const questionType = question.getType();
    if(questionType === "paneldynamic") {
      const panelQuestion = question as any;
      const templateQuestion = panelQuestion.template.questions.find((q: any) => q.name === field);
      if(templateQuestion) {
        choices = templateQuestion.choices;
      }
    } else if(questionType === "matrixdynamic" || questionType === "matrixdropdown") {
      const matrixQuestion = question as any;
      const column = matrixQuestion.columns.find((col: any) => col.name === field);
      if(column) {
        choices = column.choices;
      }
    }
    if(choices && choices.length > 0) {
      if(Array.isArray(value)) {
        return value.map((v: any) => {
          const item = ItemValue.getItemByValue(choices, v);
          return item ? item.locText.textOrHtml : v;
        });
      }
      const item = ItemValue.getItemByValue(choices, value);
      if(item) {
        return item.locText.textOrHtml;
      }
    }
    return value;
  }

  // Text of a nested table cell as it is rendered: choice texts instead of values, objects as JSON
  private getNestedCellText(question: Question, field: string, rawValue: any): string {
    const value = question ? this.getNestedCellDisplayValue(question, field, rawValue) : rawValue;
    return value !== undefined && value !== null ? (typeof value === "object" ? JSON.stringify(value) : String(value)) : "";
  }

  private getNestedTableColumns(question: Question): Array<{ title: string, field: string }> {
    let items: any[] = [];
    if(question.getType() === "matrixdynamic") {
      items = (question as any).columns;
    } else if(question.getType() === "paneldynamic") {
      items = (question as any).template.questions;
    }
    return items.map((item: any) => ({
      title: this.processTitle(item.title || item.name),
      field: item.name,
    }));
  }

  private isNestedTableColumn(columnName: string): boolean {
    const column = this.getColumnByName(columnName);
    return !!column && column.dataType === ColumnDataType.NestedTable;
  }

  // Matches the rendered text of nested table entries, so that users find what they see in the nested table
  private filterNestedEntries(columnName: string, entries: Array<any>, text: string): Array<any> {
    const question = this._survey.getQuestionByName(columnName);
    if(!question) return [];
    const lowerText = text.toLowerCase();
    const nestedColumns = this.getNestedTableColumns(question);
    return entries.filter(entry => !!entry && nestedColumns.some(col =>
      this.getNestedCellText(question, col.field, entry[col.field]).toLowerCase().includes(lowerText)
    ));
  }

  private nestedEntriesContainText(columnName: string, entries: any, text: string): boolean {
    return Array.isArray(entries) && this.filterNestedEntries(columnName, entries, text).length > 0;
  }

  // Nested tables show only their rows that match the active filter:
  // { columnName, text } for a column filter, { text } for the search
  private nestedRowsFilter: { columnName?: string, text: string } = null;

  private setNestedRowsFilter(columnName: string, text: string): void {
    this.nestedRowsFilter = text ? { columnName, text } : null;
    if(!this.isRendered) return;
    // Tabulator caches formatted cells: re-run formatters to update nested tables
    this.tabulatorTables.getRows().forEach(row => row.reformat());
  }

  // If no entry matches (e.g. the search matched another cell of the response), all entries are displayed
  private getDisplayedNestedEntries(columnName: string, entries: any): any {
    const filter = this.nestedRowsFilter;
    if(!filter || !Array.isArray(entries)) return entries;
    if(!!filter.columnName && filter.columnName !== columnName) return entries;
    const matchingEntries = this.filterNestedEntries(columnName, entries, filter.text);
    return matchingEntries.length > 0 ? matchingEntries : entries;
  }

  private createNestedTable(nestedTableColumns: any[], cellData: any, question?: Question): HTMLElement {
    const container = document.createElement("div");
    container.className = "sa-nested-table-container";
    const table = document.createElement("table");
    table.className = "sa-nested-table";

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    nestedTableColumns.forEach((col: any) => {
      const th = document.createElement("th");
      th.textContent = col.title;
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    cellData.forEach((row: any) => {
      const tr = document.createElement("tr");
      nestedTableColumns.forEach((col: any) => {
        const td = document.createElement("td");
        td.textContent = this.getNestedCellText(question, col.field, row[col.field]);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    container.appendChild(table);
    return container;
  }

  private createNestedTableFormatter(column: IColumn) {
    return (cell: any, formatterParams: any, onRendered: any) => {
      const cellData = this.getDisplayedNestedEntries(column.name, cell.getValue());

      if(!Array.isArray(cellData) || cellData.length === 0) {
        return "<span>No data</span>";
      }

      const question = this._survey.getQuestionByName(column.name);
      if(!question) {
        return "<span>Error: Question not found</span>";
      }

      const nestedTableColumns = this.getNestedTableColumns(question);

      if(this.options.useNestedTables === true) {
        return this.createNestedTable(nestedTableColumns, cellData, question);
      }

      const tableEl = document.createElement("div");
      tableEl.classList.add("sa-nested-table");

      // Defer nested Tabulator initialization to onRendered so that it
      // runs once per cell and can be properly cleaned up.
      onRendered(() => {
        const el: any = tableEl as any;

        // Avoid creating multiple nested tables for the same cell element.
        if(el._nestedTabulator) {
          return;
        }

        const displayData = cellData.map((row: any) => {
          const transformedRow: any = {};
          nestedTableColumns.forEach((col: any) => {
            transformedRow[col.field] = this.getNestedCellDisplayValue(question, col.field, row[col.field]);
          });
          return transformedRow;
        });

        const nestedTable = new (Tabulator as any).tabulatorTablesConstructor(tableEl, {
          // layout: "fitDataFill",
          data: displayData,
          columns: nestedTableColumns,
          pagination: false,
          textDirection: this.isRtlLanguage() ? "rtl" : "auto",
        });

        // Cache instance on the element for reuse / potential future teardown.
        el._nestedTabulator = nestedTable;

        nestedTable.on("tableBuilt", () => {
          // cell.getRow().normalizeHeight();
          this.layout(false);
        });

        // Ensure nested table is destroyed when the parent row is deleted.
        try {
          const row = cell.getRow && cell.getRow();
          const parentTable = row && row.getTable && row.getTable();
          if(parentTable && parentTable.on) {
            parentTable.on("rowDeleted", (deletedRow: any) => {
              if(deletedRow === row && el._nestedTabulator) {
                // Destroy nested Tabulator and clear cache.
                el._nestedTabulator.destroy();
                el._nestedTabulator = null;
              }
            });
          }
        } catch(e) {
          // Fail-safe: if lifecycle hooks are unavailable, we still avoid
          // multiple instances per cell via the cached _nestedTabulator.
        }
      });

      return tableEl;
    };
  }

  private formatNestedDataForExport(nestedData: any[], column: IColumn): string {
    if(!Array.isArray(nestedData) || nestedData.length === 0) {
      return "";
    }

    const question = this._survey.getQuestionByName(column.name);
    if(!question) {
      return "";
    }

    const nestedColumns = this.getNestedTableColumns(question);

    const header = nestedColumns.map(col => col.title).join(" | ");
    const rows = nestedData.map(rowData => {
      return nestedColumns.map(col => this.getNestedCellText(question, col.field, rowData[col.field])).join(" | ");
    });

    return `[${header}]\n${rows.join("\n")}`;
  }

  private accessorDownload = (cellData: any, rowData: any, reason: string, _: any, columnComponent: any, rowComponent: any) => {
    if(Array.isArray(this.data)) {
      const columnDefinition = columnComponent.getDefinition();
      const questionName = columnDefinition.field;
      const column = this.getColumnByName(questionName);
      if(!!column && rowComponent) {
        const dataRow = rowComponent.getData().surveyOriginalData;
        const dataCell = dataRow[questionName];
        if(column.dataType === ColumnDataType.Image) {
          return questionName;
        }
        if(column.dataType === ColumnDataType.FileLink && Array.isArray(dataCell)) {
          return (dataCell || []).map(f => f.name).join(", ");
        }
        if(column.dataType === ColumnDataType.Html) {
          return decodeHtmlEntities(cellData);
        }
        if(column.dataType === ColumnDataType.NestedTable && Array.isArray(cellData)) {
          return this.formatNestedDataForExport(this.getDisplayedNestedEntries(questionName, cellData), column);
        }
      }
    }
    if(this.currentDownloadType === "csv" || this.currentDownloadType === "xlsx") {
      return escapeCellFormula(cellData);
    }
    return cellData;
  };

  private processTitle(title: string): string {
    if(!this.options || this.options.stripHtmlFromTitles !== false) {
      return stripHtml(title);
    }
    return title;
  }

  private getTitleFormatter(
    cell: any,
    formatterParams: any,
    onRendered: any,
    columnName: any
  ): HTMLElement {
    var container = DocumentHelper.createElement("div", "sa-tabulator-column-header");
    var title = DocumentHelper.createElement("span", "sa-tabulator-column-title-text", {
      innerText: cell.getValue(),
    });
    const actionContainer = this.getHeaderActions(columnName);
    const containerFilter = DocumentHelper.createElement("div", "sa-table__filter-container");
    this.extensions.render(containerFilter, "columnfilter", { columnName: columnName });

    container.appendChild(actionContainer);
    container.appendChild(title);
    container.appendChild(containerFilter);
    ["mousemove", "mousedown"].forEach(eventName => actionContainer.addEventListener(eventName, (event) => {
      if(!this.isColumnReorderEnabled) {
        event.stopPropagation();
      }
    }));
    return container;
  }

  private getHeaderActions(columnName: string): HTMLElement {
    const container = DocumentHelper.createElement("div", "sa-table__action-container");
    this.extensions.render(container, "column", { columnName: columnName });
    return container;
  }

  public getColumns(): Array<any> {
    const columns: any = this.columns.map((column, index) => {
      let formatter = "plaintext";
      if(column.dataType == ColumnDataType.FileLink || column.dataType == ColumnDataType.Html) {
        formatter = "html";
      }
      if(column.dataType == ColumnDataType.Image) {
        formatter = "image";
      }

      const columnDef: any = {
        field: column.name,
        title: column.displayName || column.name,
        width: column.width,
        widthShrink: !column.width ? 1 : 0,
        visible: this.isColumnVisible(column),
        headerSort: false,
        minWidth: this._options.columnMinWidth,
        download: this.options.downloadHiddenColumns ? true : undefined,
        formatter,
        // Tabulator injects tooltip content via innerHTML, so the title must be escaped
        headerTooltip: (_: MouseEvent, columnComponent: any) => {
          const span = document.createElement("span");
          span.textContent = columnComponent.getDefinition().title || "";
          return span.innerHTML;
        },
        headerWordWrap: true,
        accessorDownload: this.accessorDownload,
        titleFormatter: (cell: any, formatterParams: any, onRendered: any) => {
          return this.getTitleFormatter(
            cell,
            formatterParams,
            onRendered,
            column.name
          );
        },
      };

      if(column.dataType == ColumnDataType.NestedTable) {
        columnDef.formatter = this.createNestedTableFormatter(column);
        columnDef.tooltip = (_: MouseEvent, cell: any) => {
          const cellData = this.getDisplayedNestedEntries(column.name, cell.getValue());
          if(Array.isArray(cellData) && cellData.length > 0) {
            return this.formatNestedDataForExport(cellData, column);
          }
          return "";
        };
      }

      return columnDef;
    });
    const rowExtensions = TableExtensions.getExtensions("row").filter(e => e.visibleIndex >= 0);
    // const detailsExtension = TableExtensions.getExtensions("details").filter(e => e.visibleIndex >= 0);
    // const hasRowColumns = this.columns.some(c => c.location === QuestionLocation.Row);
    // if(rowExtensions.length > 1 || detailsExtension.length > 0
    //       || rowExtensions.length == 1 && (rowExtensions[0].name == "details" && hasRowColumns || rowExtensions[0].name != "details")) {
    rowExtensions.forEach(ext => {
      columns.unshift({
        download: false,
        resizable: false,
        headerSort: false,
        minWidth: this._options.actionsColumnWidth,
        width: this._options.actionsColumnWidth,
        tooltip: (_: MouseEvent, cell: any) => {
          return undefined;
        }
      });
    });
    // }

    return columns;
  }

  public setColumnVisibility(columnName: string, isVisible: boolean): void {
    super.setColumnVisibility(columnName, isVisible);
    this.applyColumnVisibility(columnName);
    if(this.isRendered) {
      this.updateNoVisibleColumnsBanner();
      this.updateSearchResults();
      this.layout();
    }
  }

  protected setAllColumnsVisibility(isVisible: boolean): void {
    this.lockStateChanged();
    try {
      this._columns.forEach((column) => {
        if(column.isVisible !== isVisible) {
          super.setColumnVisibility(column.name, isVisible);
          this.applyColumnVisibility(column.name);
        }
      });
    } finally {
      this.unlockStateChanged();
    }
    this.stateChanged();
    if(this.isRendered) {
      this.updateNoVisibleColumnsBanner();
      this.updateSearchResults();
      this.layout();
    }
  }

  private applyColumnVisibility(columnName: string): void {
    if(!this.isRendered) return;
    const column = this.getColumnByName(columnName);
    if(this.isColumnVisible(column)) {
      this.tabulatorTables.showColumn(columnName);
    } else {
      this.tabulatorTables.hideColumn(columnName);
    }
  }

  public setColumnLocation(columnName: string, location: QuestionLocation): void {
    super.setColumnLocation(columnName, location);
    if(this.isRendered) {
      if(location == QuestionLocation.Row)
        this.tabulatorTables.hideColumn(columnName);
      else this.tabulatorTables.showColumn(columnName);
      this.updateNoVisibleColumnsBanner();
      this.updateSearchResults();
      this.layout();
    }
  }

  public setColumnWidth(columnName: string, width: number): void {
    super.setColumnWidth(columnName, width);
    if(this.isRendered) {
      const column = this.tabulatorTables.getColumn(columnName);
      if(!!column) {
        const definition = column.getDefinition();
        definition.width = width;
        definition.widthShrink = !!width ? 0 : 1;
        column.setWidth(width);
      }
    }
  }

  public sortByColumn(columnName: string, direction: SortDirection): void {
    // Remote data is sorted by the server, which may support nested table columns
    if(Array.isArray(this.data) && !this.isColumnSortable(columnName)) return;
    this.tabulatorTables.setSort(columnName, direction);
  }

  public applyColumnFilter(columnName: string, value: string): void {
    // Tabulator's "like" can't look into an array of nested entries; remote data keeps the field filter for the server
    if(Array.isArray(this.data) && this.isNestedTableColumn(columnName)) {
      const nestedFilter = (data: any, filterParams: any) => {
        return !filterParams.value || this.nestedEntriesContainText(columnName, data[columnName], filterParams.value);
      };
      this.tabulatorTables.setFilter(nestedFilter, { value: value });
    } else {
      this.tabulatorTables.setFilter(columnName, "like", value);
    }
    this.setNestedRowsFilter(columnName, value);
  }

  // Users see grid columns and, when they expand a row, columns located in the detail row (regardless of isVisible)
  private isColumnSearchable(column: IColumn): boolean {
    return column.location === QuestionLocation.Row || this.isColumnVisible(column);
  }

  private searchFilter = (data: any, filterParams: any): boolean => {
    if(!filterParams.value) return true;
    const text = filterParams.value.toLowerCase();
    return this._columns.some(column => {
      if(!this.isColumnSearchable(column)) return false;
      const cellData = data[column.name];
      if(typeof cellData === "string") return cellData.toLowerCase().includes(text);
      return this.isNestedTableColumn(column.name) && this.nestedEntriesContainText(column.name, cellData, filterParams.value);
    });
  };

  public applyFilter(value: string): void {
    this.tabulatorTables.setFilter(this.searchFilter, {
      value: value,
    });
    this.setNestedRowsFilter(undefined, value);
  }

  // Results of an active search depend on the set of searchable columns. Remote data is filtered by the server.
  private updateSearchResults(): void {
    if(!Array.isArray(this.data)) return;
    const isSearchActive = this.tabulatorTables.getFilters(false).some((filter: any) => filter.field === this.searchFilter && !!filter.type.value);
    if(isSearchActive) {
      this.tabulatorTables.refreshFilter();
    }
  }

  public getPageNumber(): number {
    if(!this.isRendered) {
      return 1;
    }
    const pageNumber = this.tabulatorTables.getPage();
    return pageNumber ? pageNumber : -1;
  }

  public setPageNumber(value: number): void {
    super.setPageNumber(value);
    if(this.isRendered) {
      this.tabulatorTables.setPage(value);
    }
  }

  public setPageSize(value: number): void {
    super.setPageSize(value);
    if(this.isRendered) {
      this.tabulatorTables.setPageSize(value);
    }
  }

  private getDownloadOptions(type: string): any {
    const options = Object.assign(
      {},
      this._options.downloadOptions[type] || defaultOptions.downloadOptions[type]
    );
    const onDownloadCallback = this._options.onDownloadCallbacks[type];
    if(!!onDownloadCallback) onDownloadCallback(this, options);
    return options;
  }

  public download(type: DownloadType): void {
    this.currentDownloadType = type;
    this.tabulatorTables.download(
      type,
      `${this._options.downloadOptions.fileName}.${type}`,
      this.getDownloadOptions(type)
    );
  }

  public layout(hard: boolean = false): void {
    this.tabulatorTables.redraw(hard);
  }
  protected processLoadedDataItem(item: any) {
    const dataItem = super.processLoadedDataItem(item);
    dataItem["surveyOriginalData"] = item;
    return dataItem;
  }

  get theme() : DashboardTheme {
    return this._theme;
  }
  set theme(theme: DashboardTheme) {
    this._theme = theme;
    this._appliedTheme = undefined;
  }

  /**
   * Applies a theme to the Dashboard.
   * @param theme An [`ITheme`](https://surveyjs.io/form-library/documentation/api-reference/itheme) object with theme settings.
   * @param baseTheme An optional [`ITheme`](https://surveyjs.io/form-library/documentation/api-reference/itheme) object used as the base theme. When specified, it is deep-merged with `theme`, and the merged result is applied.
   * @since 3.0.0
   */
  public applyTheme(theme: ITheme, baseTheme?: ITheme): void {
    if(!theme && !baseTheme) return;
    const themeToApply = baseTheme ? mergeObjects({}, baseTheme, theme) : theme;
    this.theme.setTheme(themeToApply);
    this._appliedTheme = this.theme;
    if(this.renderResult) {
      this._appliedTheme.applyThemeToElement(this.renderResult);
    }
  }
}

export class TabulatorRow extends TableRow {
  constructor(
    protected table: Table,
    protected extensionsContainer: HTMLElement,
    protected detailsContainer: HTMLElement,
    protected innerRow: any,
  ) {
    super(table, extensionsContainer, detailsContainer);
  }

  public getElement(): HTMLElement {
    return this.innerRow.getElement();
  }

  public getRowData(): HTMLElement {
    return this.innerRow.getData();
  }

  public getDataPosition(): number {
    const data = this.table.getData();
    if(Array.isArray(data)) {
      return data.indexOf(this.innerRow.getData().surveyOriginalData);
    }
    return null;
  }

  public render() {
    let rowExtensions = TableExtensions.getExtensions("row").filter(e => e.visibleIndex >= 0);
    rowExtensions = this.extensions.sortExtensions(rowExtensions);
    rowExtensions.forEach((rowExt, index) => {
      const cellAction = this.innerRow.getCells()[index].getElement();
      cellAction.innerHTML = "";
      this.extensions.renderExtension(rowExt, cellAction, { row: this });
      cellAction.classList.add("sa-tabulator-cell__action");
      cellAction.classList.add("sa-tabulator-cell__action-" + rowExt.name.toLowerCase());
    });
  }

  // Nested tables in the detail row: callbacks to run once the detail row is attached, and created elements
  private nestedTableCallbacks: Array<() => void> = [];
  private nestedTableElements: Array<any> = [];

  // Internal: reuses the grid cell formatter, so that the detail row shows the same content as the cell
  public renderNestedTable(column: IColumn, container: HTMLElement): void {
    const cell = { getValue: () => this.getRowData()[column.name] };
    const formatter = (this.table as Tabulator)["createNestedTableFormatter"](column);
    const content = formatter(cell, {}, (callback: () => void) => this.nestedTableCallbacks.push(callback));
    container.classList.add("sa-table__detail-nested-table");
    if(typeof content === "string") {
      container.innerHTML = content;
    } else {
      container.innerHTML = "";
      container.appendChild(content);
      this.nestedTableElements.push(content);
    }
  }

  private destroyNestedTables(): void {
    this.nestedTableElements.forEach(element => {
      if(element._nestedTabulator) {
        element._nestedTabulator.destroy();
        element._nestedTabulator = null;
      }
    });
    this.nestedTableElements = [];
    this.nestedTableCallbacks = [];
  }

  public openDetails(): void {
    this.destroyNestedTables();
    super.openDetails();
    this.nestedTableCallbacks.splice(0).forEach(callback => callback());
  }

  public closeDetails(): void {
    this.destroyNestedTables();
    super.closeDetails();
  }

  public destroy(): void {
    this.destroyNestedTables();
    super.destroy();
  }

  public remove(): void {
    this.innerRow.delete();
    super.remove();
  }
}
