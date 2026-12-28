import { Event } from "survey-core";
import { IDateRange } from "./utils/calculationDateRanges";
import { DatePeriodEnum } from "./utils/dateRangeModel";

export type SummaryFilter = { field: string, type: string, value: any };
export type GetDataUsingCallbackFn = (params: { visualizer: any, filter?: Array<SummaryFilter>, callback?: (response: { data: Array<Object>, error?: any }) => void }) => void;
export type GetDataUsingPromiseFn = (params: { visualizer: any, filter?: Array<SummaryFilter> }) => Promise<Array<Object>>;
export type GetDataFn = GetDataUsingCallbackFn | GetDataUsingPromiseFn;
export type GetResponseCountFn = (params: { filter: Array<SummaryFilter> }) => Promise<number>;

export class DataProvider {
  public static seriesMarkerKey = "__sa_series_name";

  private _filteredData: Array<{ [index: string]: any }>;
  protected filterValues: { [index: string]: any } = {};
  protected systemFilterValues: { [index: string]: any } = {};

  private convertFilterValuesToSummaryFilters(filterValues: { [index: string]: any }): Array<SummaryFilter> {
    return Object.keys(filterValues).map(key => ({ field: key, type: "=", value: filterValues[key] }));
  }

  constructor(private _data: Array<any> | GetDataFn = [], private getResponseCount?: GetResponseCountFn) {
  }

  public get data(): Array<any> {
    if(Array.isArray(this._data)) {
      return this._data;
    }
    return undefined;
  }
  public set data(data: Array<any> | GetDataFn) {
    if(Array.isArray(data)) {
      this._data = [].concat(data);
    } else {
      this._data = data;
    }
    this.raiseDataChanged();
  }
  public get dataFn(): GetDataFn {
    if(typeof this._data === "function") {
      return this._data;
    }
    return undefined;
  }

  public get filteredData(): Array<any> {
    if(this._filteredData === undefined) {
      this._filteredData = this.applyFilters(this.getFilterValues());
    }
    return this._filteredData;
  }

  private applyFilters(filterValues: { [index: string]: any }): Array<any> {
    const filterKeys = Object.keys(filterValues);
    if(filterKeys.length === 0) return this.data;
    return this.data.filter(item => !filterKeys.some(key => isExcludedByFilter(item, key, filterValues[key])));
  }

  // The field and the predefined period of the date panel
  public dateFilter?: { field: string, period?: DatePeriodEnum };

  // The range selected in the date panel, unless a user filters the same field in a chart
  public get dateRange(): IDateRange | undefined {
    const field = this.dateFilter?.field;
    return field && this.filterValues[field] === undefined ? this.systemFilterValues[field] : undefined;
  }

  // Other filters still apply
  public getDataForRange(range: IDateRange): Array<any> {
    return this.applyFilters({ ...this.getFilterValues(), [this.dateFilter.field]: range });
  }

  private setFilterCore(questionName: string, selectedValue: any, filterObject: any): void {
    var filterChanged = true;
    if(selectedValue !== undefined) {
      filterChanged = filterObject[questionName] !== selectedValue;
      if(filterChanged) {
        filterObject[questionName] = selectedValue;
      }
    } else {
      filterChanged = filterObject[questionName] !== undefined;
      if(filterChanged) {
        delete filterObject[questionName];
      }
    }
    if(filterChanged) {
      this.raiseFilterChanged(questionName, selectedValue);
      this.raiseDataChanged();
    }
  }

  private resetFilterCore(filterObject: any): void {
    if(Object.keys(filterObject).length === 0) {
      return;
    }
    Object.keys(filterObject).forEach(key => delete filterObject[key]);
    this.raiseFilterChanged();
    this.raiseDataChanged();
  }

  /**
   * Sets filter by question name and value.
   * @since 3.0.0
   */
  public setSystemFilter(questionName: string, selectedValue: any): void {
    this.setFilterCore(questionName, selectedValue, this.systemFilterValues);
  }

  /**
   * Resets filter.
   * @since 3.0.0
   */
  public resetSystemFilter(): void {
    this.resetFilterCore(this.systemFilterValues);
  }

  /**
   * Sets filter by question name and value.
   */
  public setFilter(questionName: string, selectedValue: any): void {
    this.setFilterCore(questionName, selectedValue, this.filterValues);
  }

  /**
   * Resets filter.
   */
  public resetFilter(): void {
    this.resetFilterCore(this.filterValues);
  }

  /**
   * Fires when data has been changed.
   * @since 2.3.11
   */
  public onFilterChanged = new Event<
    (sender: DataProvider, options: any) => any,
    DataProvider,
    any
  >();

  public raiseFilterChanged(questionName?: string, selectedValue?: any): void {
    if(!this.onFilterChanged.isEmpty) {
      this.onFilterChanged.fire(this, { questionName, selectedValue });
    }
  }

  /**
   * Fires when data has been changed.
   */
  public onDataChanged = new Event<
    (sender: DataProvider, options: any) => any,
    DataProvider,
    any
  >();

  public raiseDataChanged(questionName?: string): void {
    this._filteredData = undefined;
    if(!this.onDataChanged.isEmpty) {
      this.onDataChanged.fire(this, { questionName });
    }
  }

  public getAllFilters(): SummaryFilter[] {
    const filterValues = this.getFilterValues();
    return this.convertFilterValuesToSummaryFilters(filterValues);
  }

  public getFilters(): SummaryFilter[] {
    return this.convertFilterValuesToSummaryFilters(this.filterValues);
  }

  public fixDropdownData(dataNames: string[]): void {
    (this.data || []).forEach((dataItem) => {
      let rawDataItem = dataItem[dataNames[0]];
      if(!!rawDataItem && typeof rawDataItem === "object" && !Array.isArray(rawDataItem)) {
        const arrayData = [];
        Object.keys(rawDataItem).forEach((key) => {
          var nestedDataItem = Object.assign({}, rawDataItem[key]);
          nestedDataItem[DataProvider.seriesMarkerKey] = key;
          arrayData.push(nestedDataItem);
        });
        dataItem[dataNames[0]] = arrayData;
      }
    });
  }

  // Returns undefined if data comes from a server and the application doesn't supply the count
  public async getCount(): Promise<number | undefined> {
    if(!this.dataFn) return this.filteredData.length;
    return this.getResponseCount?.({ filter: this.getAllFilters() });
  }

  public getFilterValues(): {} {
    const combinedFilterValues = Object.assign({}, this.systemFilterValues, this.filterValues);
    return combinedFilterValues;
  }
}

function questionArrayValueContainsValue(questionValues: Array<any>, filterValue: any) {
  for(let i = 0; i < questionValues.length; i ++) {
    if(questionValueContainsValue(questionValues[i], filterValue)) {
      return true;
    }
  }
  return false;
}

function questionValueContainsValue(questionValue: any, filterValue: any) {
  const questionValueKeys = Object.keys(questionValue);
  const filterValueKeys = Object.keys(filterValue);

  if(filterValueKeys.length > questionValueKeys.length) return false;

  for(var key of filterValueKeys) {
    if(filterValue[key] != questionValue[key]) return false;
  }

  return true;
}

// Returns a number or a timestamp, or NaN if a value can't be compared with a range
export function toRangeValue(value: any): number {
  if(typeof value === "number") return value;
  const date = Date.parse(value);
  return isNaN(date) ? parseFloat(value) : date;
}

export function isExcludedByFilter(item: any, key: string, filterValue: any): boolean {
  let filterValueType: string = typeof filterValue;
  if(filterValueType === "object" && "start" in filterValue && "end" in filterValue) {
    filterValueType = "range";
  }
  const questionValue = item[key];
  if(Array.isArray(questionValue)) {
    if(filterValueType === "object") {
      return !questionArrayValueContainsValue(questionValue, filterValue);
    } else {
      return questionValue.indexOf(filterValue) == -1;
    }
  }
  if(typeof questionValue === "object") {
    if(filterValueType !== "object")
      return true;
    return !questionValueContainsValue(questionValue, filterValue);
  }
  const seriesValue = item[DataProvider.seriesMarkerKey];
  if(!!seriesValue && filterValueType === "object") {
    return questionValue !== filterValue[seriesValue];
  }
  if(filterValueType === "range") {
    if(filterValue.start === undefined && filterValue.end === undefined) {
      return false;
    }

    const continioiusValue = toRangeValue(questionValue);
    if(isNaN(continioiusValue)) {
      return true;
    }
    if(filterValue.start !== undefined && filterValue.end !== undefined) {
      return continioiusValue < filterValue.start || continioiusValue >= filterValue.end;
    }
    if(filterValue.start === undefined && filterValue.end !== undefined) {
      return continioiusValue >= filterValue.end;
    }
    if(filterValue.start !== undefined && filterValue.end === undefined) {
      return continioiusValue < filterValue.start;
    }
    return false;
  }
  return questionValue !== filterValue;
}
