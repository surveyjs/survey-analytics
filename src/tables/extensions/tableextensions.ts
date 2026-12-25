import { IAction } from "survey-core";
import { Table } from "../table";

export interface ITableExtension {
  location: string;
  name: string;
  visibleIndex: number;
  render?: (table: Table, opt: any) => HTMLElement;
  // Used by DataGrid instead of render, Tabulator ignores it
  getAction?: (table: Table, opt: any) => IAction;
  destroy?: () => void;
}

export class TableExtensions {
  constructor(private table: Table) {}
  private static extensions: { [location: string]: Array<ITableExtension> } = {};
  private renderedExtensions: Array<ITableExtension> = [];

  public render(targetNode: HTMLElement, location: string, options?: any) {
    var extensions = TableExtensions.extensions[location];
    if(!!extensions) {
      extensions = this.sortExtensions(extensions);
      extensions.forEach((extension) => {
        this.renderExtension(extension, targetNode, options);
      });
    }
  }

  public renderExtension(extension: ITableExtension, targetNode: HTMLElement, options?: any) {
    if(!!extension.render && this.table.allowExtension(extension, options)) {
      var action = extension.render(this.table, options);
      if(!!action) {
        targetNode.appendChild(action);
        this.renderedExtensions.push(extension);
      }
    }
  }

  public destroy() {
    this.renderedExtensions.forEach((extension) => {
      if(!!extension.destroy) extension.destroy();
    });
    this.renderedExtensions = [];
  }

  public static registerExtension(extension: ITableExtension) {
    if(!this.extensions[extension.location])
      this.extensions[extension.location] = [];
    this.extensions[extension.location].push(extension);
  }

  private static removeExtension(extension: ITableExtension) {
    if(!extension) {
      return;
    }
    const extensions = TableExtensions.extensions[extension.location];
    const index = extensions.indexOf(extension);
    if(index >= 0) {
      extensions.splice(index, 1);
    }
  }

  public static unregisterExtension(
    location: string,
    actionName: string
  ) {
    if(!actionName) {
      return;
    }
    if(!!location) {
      // in ES modules Tabulator and DataGrid share the registry, so a name can have an extension for each of them
      const named = TableExtensions.getExtensions(location).filter(({ name }) => name === actionName);
      TableExtensions.removeExtension(named.filter(({ getAction }) => !!getAction)[0]);
      TableExtensions.removeExtension(named.filter(({ getAction }) => !getAction)[0]);
    } else {
      Object.keys(this.extensions).forEach((location:string) => TableExtensions.unregisterExtension(location, actionName));
    }
  }

  public static findExtension(
    location: string,
    actionName: string
  ): ITableExtension {
    if(!this.extensions[location]) return null;
    var extension = this.extensions[location].filter(function (
      extension: ITableExtension
    ) {
      return extension.name == actionName;
    })[0];
    return extension || null;
  }

  public static getExtensions(location: string): Array<ITableExtension> {
    if(!this.extensions[location]) return [];
    return this.extensions[location].slice(0);
  }

  public sortExtensions(extensions: Array<ITableExtension>) {
    if(!Array.isArray(extensions)) return;
    return []
      .concat(extensions.filter((extension) => extension.visibleIndex >= 0))
      .sort((firstExtension, secondExtension) => {
        return firstExtension.visibleIndex - secondExtension.visibleIndex;
      });
  }
}
