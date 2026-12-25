// The menus above the DataGrid, registered under the names of the Tabulator extensions
import { Action, createDropdownActionModel, IAction, ListModel, surveyLocalization } from "survey-core";
import { localization } from "../localizationManager";
import { IColumn, QuestionLocation } from "./config";
import type { DataGrid } from "./datagrid";
import { TableExtensions } from "./extensions/tableextensions";

// A column or language change draws the menus again, and the focus is lost with the old button
function focusMenu(table: DataGrid, id: string): void {
  const toolbar = table.gridSurvey.getQuestionByName("grid").getTitleToolbar();
  const button: HTMLElement = table.gridSurvey.rootElement?.querySelector(`#${toolbar.getActionById(id)?.renderedId} button`);
  button?.focus({ preventScroll: true });
}

function createMenu(table: DataGrid, name: string, getTitle: () => string, items: Array<IAction>,
  isSelected: (id: string) => boolean, onSelect: (id: string) => void): Action {
  const menu = createDropdownActionModel({ id: "sa-ext-" + name, title: getTitle() }, {
    items,
    allowSelection: true,
    onSelectionChanged: item => {
      onSelect(item.id);
      // survey-core puts the title of the chosen item into the title of the menu
      menu.title = getTitle();
      focusMenu(table, menu.id);
    },
  });
  // several items can be selected, and the table can be changed by code
  (<ListModel>menu.data).isItemSelected = item => isSelected(item.id);
  return menu;
}

TableExtensions.registerExtension({
  location: "header",
  name: "export",
  visibleIndex: 10,
  getAction: (table: DataGrid) => {
    const buttons = table.options.downloadButtons;
    if(buttons && buttons.indexOf("csv") < 0) return null;
    return {
      id: "sa-ext-export",
      title: localization.getString("csvDownloadHint"),
      action: () => {
        table.download("csv").catch(error => {
          const survey = table.gridSurvey;
          // the same event as for a failed read of a page
          survey.dataSourceError(survey.getQuestionByName("grid"), "read", error);
          survey.notify(localization.getString("exportError"), "error");
        });
      },
    };
  },
});

const columnPlaces = ["columnInTable", "columnInDetails", "columnHidden"];

function getColumnPlace(table: DataGrid, column: IColumn): string {
  if(column.location === QuestionLocation.Row) return "columnInDetails";
  return table.isColumnVisible(column) ? "columnInTable" : "columnHidden";
}

function setColumnPlace(table: DataGrid, column: IColumn, place: string): void {
  if(getColumnPlace(table, column) === place) return;
  table["changeColumns"](() => {
    const location = place === "columnInDetails" ? QuestionLocation.Row : QuestionLocation.Column;
    if(column.location !== location) {
      // a hidden column returned from details becomes visible here
      table.setColumnLocation(column.name, location);
    }
    // details show hidden columns too, so a hidden column is kept in the table
    const isVisible = place === "columnInTable";
    if(location === QuestionLocation.Column && column.isVisible !== isVisible) {
      table.setColumnVisibility(column.name, isVisible);
    }
  });
}

TableExtensions.registerExtension({
  location: "header",
  name: "showcolumn",
  visibleIndex: 20,
  getAction: (table: DataGrid) => {
    // three items for each column: submenus of survey-core can't be opened from the keyboard
    const choices: { [id: string]: { column: IColumn, place: string } } = {};
    const items: Array<IAction> = [];
    table.columns.forEach((column: IColumn, index: number) => {
      columnPlaces.forEach(place => {
        const id = place + index;
        choices[id] = { column, place };
        items.push({ id, title: `${column.displayName || column.name}: ${localization.getString(place)}` });
      });
    });
    return createMenu(table, "showcolumn", () => localization.getString("columns"), items,
      id => getColumnPlace(table, choices[id].column) === choices[id].place,
      id => setColumnPlace(table, choices[id].column, choices[id].place));
  },
});

TableExtensions.registerExtension({
  location: "footer",
  name: "showentries",
  visibleIndex: 30,
  getAction: (table: DataGrid) => {
    if(table.options.paginationEnabled === false) return null;
    const getTitle = () => `${localization.getString("entriesOnPageLabel")} ${table.getPageSize()}`;
    const getItems = () => Array.from(new Set([...table.paginationSizeSelector, table.getPageSize()]))
      .sort((a, b) => a - b)
      .map(size => ({ id: String(size), title: String(size) }));
    const menu = createMenu(table, "showentries", getTitle, getItems(),
      id => Number(id) === table.getPageSize(),
      id => table.setPageSize(Number(id)));
    table.gridSurvey.getQuestionByName("grid").registerFunctionOnPropertyValueChanged("pageSize", () => {
      menu.title = getTitle();
      (<ListModel>menu.data).setItems(getItems());
    });
    return menu;
  },
});

TableExtensions.registerExtension({
  location: "header",
  name: "changelocale",
  visibleIndex: 40,
  getAction: (table: DataGrid) => {
    const locales = table.getLocales();
    if(table.options.disableLocaleSwitch || locales.length < 2) return null;
    return createMenu(table, "changelocale", () => localization.getString("changeLocale"),
      locales.map(locale => ({ id: locale, title: localization.getLocaleName(locale) || locale })),
      id => id === (table.survey.locale || surveyLocalization.defaultLocale),
      id => { table.locale = id; });
  },
});
