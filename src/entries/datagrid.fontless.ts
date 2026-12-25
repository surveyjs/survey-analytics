import { createElement, ReactElementFactory, renderSurvey, unmountComponentAtNode } from "survey-js-ui";
import { DataGrid } from "../tables/datagrid";
import { htmlElementComponent } from "../tables/datagrid-adapters";

export * from "../localizationManager";

//localization
import "../analytics-localization/farsi";
import "../analytics-localization/french";
import "../analytics-localization/german";
import "../analytics-localization/norwegian";
import "../analytics-localization/portuguese";
import "../analytics-localization/russian";
import "../analytics-localization/dutch";
import "../analytics-localization/spanish";
import "../analytics-localization/italian";
import "../analytics-localization/arabic";
import "../analytics-localization/japanese";
import "../analytics-localization/polish";
import "../analytics-localization/finnish";
import "../analytics-localization/swedish";

//extensions
import "../tables/datagrid-extensions";

export * from "../tables/table";
export * from "../tables/datagrid";
export * from "../tables/columnbuilder";
export * from "../tables/columns";
export { TableExtensions } from "../tables/extensions/tableextensions";
export { DocumentHelper } from "../utils/documentHelper";

DataGrid.renderSurvey = renderSurvey;
DataGrid.unmountSurvey = unmountComponentAtNode;

ReactElementFactory.Instance.registerElement(htmlElementComponent, ({ item }) => createElement("div", {
  ref: node => {
    // called on each redraw, and moving the element again would take the focus from it
    if(node && item.data.parentNode !== node) {
      node.replaceChildren(item.data);
    }
  }
}));
