import { Event, Question } from "survey-core";
import { VisualizerBase } from "./visualizerBase";
import { IVisualizationPanelOptions, VisualizationPanel } from "./visualizationPanel";
import { DashboardItem, IDashboardItemOptions } from "./dashboard-item";
import { VisualizerFactory } from "./visualizerFactory";
import { GetResponseCountFn } from "./dataProvider";
import { AggregationType } from "./query/query";
import { IVisualizerPanelElement } from "./config";
import { DatePeriodEnum, DateRangeWidget, IDateRangeWidgetOptions } from "./utils/dateRangeWidget";
import { IDateRange } from "./utils/calculationDateRanges";
import { DateRangeModel, DateRangeTuple, IDateRangeChangedOptions } from "./utils/dateRangeModel";
import { DocumentHelper } from "./utils/documentHelper";

/**
 * A configuration object passed to the [`Dashboard`](https://surveyjs.io/dashboard/documentation/api-reference/dashboard) constructor.
 *
 * [Get Started with SurveyJS Dashboard](https://surveyjs.io/dashboard/documentation/get-started (linkStyle))
 *
 * [Demo: Interactive Survey Data Dashboard](https://surveyjs.io/dashboard/examples/interactive-survey-data-dashboard/ (linkStyle))
 * @since 3.0.0
 */
export interface IDashboardOptions extends IVisualizationPanelOptions {
  /**
   * An array of data field names and [dashboard item configuration objects](https://surveyjs.io/dashboard/documentation/idashboarditemoptions).
   *
   * Specify this property to define dashboard items explicitly or customize items generated from the [`questions`](#questions) array. The array order determines the item order in the Dashboard.
   *
   * [Demo: Customer Satisfaction Survey Analysis](https://surveyjs.io/dashboard/examples/customer-satisfaction-survey-analysis/ (linkStyle))
   * @since 3.0.0
   */
  items?: Array<string | IDashboardItemOptions>;
  /**
   * An array of survey questions to visualize.
   *
   * To populate this array, instantiate a [`SurveyModel`](https://surveyjs.io/form-library/documentation/api-reference/survey-data-model), call its [`getAllQuestions()`](https://surveyjs.io/form-library/documentation/api-reference/survey-data-model#getAllQuestions) method, optionally filter the result, and assign it to this property.
   *
   * When `questions` are specified, the Dashboard generates items automatically according to question configuration. Use the [`items`](#items) array to customize the generated items.
   *
   * [Demo: Interactive Survey Data Dashboard](https://surveyjs.io/dashboard/examples/interactive-survey-data-dashboard/ (linkStyle))
   * @since 3.0.0
   */
  questions?: Question[];
  /**
   * An array of survey response objects to visualize.
   *
   * In addition to `data`, specify at least one of the following:
   *
   * - [`questions`](#questions)\
   * Dashboard items are generated automatically based on question settings.
   * - [`items`](#items)\
   * Dashboard items are defined explicitly.
   * - Both `questions` and `items`\
   * Items are generated from `questions` and then customized using `items`.
   *
   * [Demo: Interactive Survey Data Dashboard](https://surveyjs.io/dashboard/examples/interactive-survey-data-dashboard/ (linkStyle))
   * @since 3.0.0
   */
  data?: any[];
  /**
   * The name of a data field that contains date values used by the date panel.
   *
   * [Demo: Employee Engagement Survey Analysis](https://surveyjs.io/dashboard/examples/employee-engagement-survey-analysis/ (linkStyle))
   * @since 3.0.0
   */
  dateFieldName?: string;
  /**
   * The predefined date period selected in the date panel. Applies only if [`dateFieldName`](#dateFieldName) is specified.
   *
   * Supported values:
   *
   * - `"last7days"` &ndash; Last 7 days
   * - `"last14days"` &ndash; Last 14 days
   * - `"last28days"` &ndash; Last 28 days
   * - `"last30days"` &ndash; Last 30 days
   * - `"lastWeekSun"` &ndash; Last week (starts Sunday)
   * - `"lastWeekMon"` &ndash; Last week (starts Monday)
   * - `"lastMonth"` &ndash; Last month
   * - `"lastQuarter"` &ndash; Last quarter
   * - `"lastYear"` &ndash; Last year
   * - `"ytd"` &ndash; This year to date
   * - `"mtd"` &ndash; This month to date
   * - `"wtdSun"` &ndash; This week to date (starts Sunday)
   * - `"wtdMon"` &ndash; This week to date (starts Monday)
   * - `"qtd"` &ndash; This quarter to date
   *
   * [Demo: Customer Satisfaction Survey Analysis](https://surveyjs.io/dashboard/examples/customer-satisfaction-survey-analysis/ (linkStyle))
   * @since 3.0.0
   * @see availableDatePeriods
   * @see showDatePanel
   */
  datePeriod?: DatePeriodEnum;
  /**
   * An array of date periods available for selection in the date panel.
   *
   * Refer to [`datePeriod`](#datePeriod) for supported values.
   * @since 3.0.0
   */
  availableDatePeriods?: DatePeriodEnum[];
  /**
   * A `[startDate, endDate]` tuple that defines a custom date range. Applies only if [`dateFieldName`](#dateFieldName) is specified.
   *
   * If both [`datePeriod`](#datePeriod) and `dateRange` are specified, `dateRange` takes precedence.
   * @since 3.0.0
   */
  dateRange?: DateRangeTuple;
  /**
   * Specifies whether to display the total number of answers in the date panel. Applies only if [`dateFieldName`](#dateFieldName) is specified.
   *
   * Default value: `true`
   * @since 3.0.0
   */
  showDatePanel?: boolean;
  showAnswerCount?: boolean;
  // Returns the number of filtered responses if data is a function that loads summaries from a server
  getResponseCount?: GetResponseCountFn;
  /**
   * Allows users to change the aggregation function in the toolbar of [gauges](https://surveyjs.io/dashboard/documentation/chart-types#gauge-chart) and [bullet charts](https://surveyjs.io/dashboard/documentation/chart-types#bullet-chart) and in [pivot chart](https://surveyjs.io/dashboard/documentation/chart-types#pivot-chart) series settings.
   *
   * Default value: `false`
   * @see availableAggregations
   */
  allowChangeAggregation?: boolean;
  /**
   * An array of aggregation functions available for user selection. Applies when [`allowChangeAggregation`](#allowChangeAggregation) is enabled.
   *
   * Default value: `undefined` (all supported aggregation functions)
   *
   * Possible values:
   *
   * - `"count"` &ndash; Count
   * - `"sum"` &ndash; Sum
   * - `"avg"` &ndash; Average
   * - `"median"` &ndash; Median
   * - `"min"` &ndash; Minimum
   * - `"max"` &ndash; Maximum
   * - `"percentile"` &ndash; Percentile (90th percentile by default)
   * - `"stdDev"` &ndash; Sample standard deviation
   * - `"distinctCount"` &ndash; Distinct count
   *
   * To override this list for an individual dashboard item, specify `availableAggregations` in the item's [`visualizer`](https://surveyjs.io/dashboard/documentation/api-reference/idashboarditemoptions#visualizer) configuration.
   */
  availableAggregations?: Array<AggregationType>;
  /**
   * Specifies whether to display the sample size below chart titles.
   *
   * Default value: `false`
   *
   * The sample size shows how many people answered the question out of all survey responses that match the active filters. A chart displays a warning when the number of responses that include an answer is below [`smallSampleThreshold`](#smallSampleThreshold).
   *
   * To override this setting for an individual dashboard item, specify `showSampleSize` in the item's [`visualizer`](https://surveyjs.io/dashboard/documentation/api-reference/idashboarditemoptions#visualizer) configuration.
   */
  showSampleSize?: boolean;
  /**
   * The cutoff for the small sample warning shown next to the sample size.
   *
   * Default value: 30
   *
   * When [`showSampleSize`](#showSampleSize) is enabled, a chart displays the warning if the number of responses with an answer is below this threshold. Set this property to 0 to disable the warning.
   *
   * To override this threshold for an individual dashboard item, specify `smallSampleThreshold` in the item's [`visualizer`](https://surveyjs.io/dashboard/documentation/api-reference/idashboarditemoptions#visualizer) configuration.
   */
  smallSampleThreshold?: number;
}

/**
 * Visualizes survey results and provides an interactive UI for data analysis.
 *
 * [Get Started with SurveyJS Dashboard](https://surveyjs.io/dashboard/documentation/get-started (linkStyle))
 *
 * [Demo: Interactive Survey Data Dashboard](https://surveyjs.io/dashboard/examples/interactive-survey-data-dashboard/ (linkStyle))
 * @since 3.0.0
 */
export class Dashboard extends VisualizationPanel<DashboardItem> {
  private _dateRangeWidget: DateRangeWidget;
  private _dateRangeModel: DateRangeModel;
  private _countRequestId = 0;

  constructor(private readonly _options: IDashboardOptions) {
    super(_options.questions ?? [], _options?.data ?? [], _options, _options.items ?? [] as any, true, "dashboard");
    if(this._options.dateFieldName) {
      this.createDateRangeWidget();
    }
  }

  /**
   * Raised when the user changes the date range in the date panel. Handle this event to react to date filtering changes.
   *
   * Parameters:
   *
   * - `options.dateRange`: `number[]`\
   * The selected `[startDate, endDate]` range.
   * - `options.datePeriod`: `"last7days"` | `"last14days"` | `"last28days"` | `"last30days"` | `"lastWeekMon"` | `"lastWeekSun"` | `"lastMonth"` | `"lastQuarter"` | `"lastYear"` | `"ytd"` | `"mtd"` | `"wtdSun"` | `"wtdMon"` | `"qtd"`\
   * The selected predefined date period. `undefined` if the user selected a custom range.
   * @since 3.0.0
   */
  public onDateRangeChanged = new Event<(sender: Dashboard, options: IDateRangeChangedOptions) => any, Dashboard, any>();
  public createDateRangeWidget(): void {
    const config = <IDateRangeWidgetOptions>{
      datePeriod: this._options.datePeriod,
      availableDatePeriods: this._options.availableDatePeriods,
      dateRange: this._options.dateRange,
      showAnswerCount: this._options.showAnswerCount,

      onDateRangeChanged: (dateRange: IDateRange, datePeriod: DatePeriodEnum) => {
        const options = <IDateRangeChangedOptions>{ datePeriod, dateRange };
        this.onDateRangeChanged.fire(this, options);
        this.dataProvider.dateFilter = { field: this._options.dateFieldName, period: datePeriod };
        this.dataProvider.setSystemFilter(this._options.dateFieldName, options.dateRange);
      }
    };
    this._dateRangeModel = new DateRangeModel(config);
    this.dataProvider.dateFilter = { field: this._options.dateFieldName, period: this._dateRangeModel.currentDatePeriod };
    this.dataProvider.setSystemFilter(this._options.dateFieldName, this._dateRangeModel.currentDateRange);
    if(this._options.showDatePanel !== false) {
      this._dateRangeWidget = new DateRangeWidget(this._dateRangeModel, config);
      this.updateAnswersCount();
    }
  }

  protected onDataChanged(): void {
    super.onDataChanged();
    if(this._dateRangeWidget) {
      this.updateAnswersCount();
    }
  }

  private updateAnswersCount(): void {
    const requestId = ++this._countRequestId;
    const showCount = (count?: number) => {
      if(requestId !== this._countRequestId) return; // A newer request has been sent
      if(count === undefined) {
        this._dateRangeWidget.clearAnswersCount();
      } else {
        this._dateRangeWidget.updateAnswersCount(count);
      }
    };
    this.dataProvider.getCount().then(showCount, () => showCount());
  }

  protected renderToolbar(container: HTMLElement) {
    super.renderToolbar(container);

    if(this.showToolbar && this._dateRangeWidget) {
      const divider = DocumentHelper.createElement("div", "sa-horizontal-divider");
      const line = DocumentHelper.createElement("div", "sa-line");
      divider.appendChild(line);
      container.appendChild(divider);

      const dateRangeWidgetElement = this._dateRangeWidget.render();
      container.appendChild(dateRangeWidgetElement);
    }
  }

  protected buildVisualizer(element: DashboardItem, questions: Array<Question>) {
    const visualizerOptions = Object.assign({}, this.options);
    const dataName = element.dataField;
    if(!!element.chartType) {
      visualizerOptions[dataName] = Object.assign({},
        visualizerOptions[dataName] || {},
        {
          chartType: element.chartType,
          availableTypes: element.availableTypes
        }
      );
    }
    if(visualizerOptions.dataProvider === undefined) {
      visualizerOptions.dataProvider = this.dataProvider;
    }
    let visualizer: VisualizerBase = VisualizerFactory.createVisualizer(element, this.data, visualizerOptions);
    if(!visualizer) {
      return;
    }
    this.setupVisualizer(visualizer, element.question);
    element.visualizerInstance = visualizer;
  }

  protected createElement(element: IVisualizerPanelElement, question?: Question): DashboardItem {
    return new DashboardItem(element as any || {}, question);
  }

  /**
   * Gets an array of [dashboard items](https://surveyjs.io/dashboard/documentation/api-reference/dashboarditem).
   *
   * Each item represents a single data visualization within the Dashboard.
   * @since 3.0.0
   */
  public get items(): DashboardItem[] {
    return this._elements;
  }
  /**
   * Returns a dashboard item with the specified `name`.
   *
   * If the [`questions`](https://surveyjs.io/dashboard/documentation/api-reference/idashboardoptions#questions) array is specified when initializing the Dashboard, item names are generated automatically based on the associated question names.
   * @param name The item identifier.
   * @returns A [`DashboardItem`](https://surveyjs.io/dashboard/documentation/api-reference/dashboarditem) instance, or `undefined` if no matching item is found.
   * @since 3.0.0
   */
  public getItem(name: string): DashboardItem | undefined {
    return this.getElement(name) as DashboardItem;
  }
  /**
   * Adds a new item to the Dashboard.
   * @param item A [`DashboardItem`](https://surveyjs.io/dashboard/documentation/api-reference/dashboarditem) instance, [`IDashboardItemOptions`](https://surveyjs.io/dashboard/documentation/api-reference/idashboarditemoptions) object, or survey question.
   * @returns The new `DashboardItem` instance.
   */

  /**
   * Adds an item to the Dashboard.
   * @param item A [`DashboardItem`](https://surveyjs.io/dashboard/documentation/api-reference/dashboarditem) instance, an [`IDashboardItemOptions`](https://surveyjs.io/dashboard/documentation/api-reference/idashboarditemoptions) object, or a survey question used to create a new item.
   * @returns The added `DashboardItem` instance.
   * @since 3.0.0
   */
  public addItem(item: DashboardItem | IDashboardItemOptions | Question): DashboardItem {
    let dashboardItem: DashboardItem;
    if(item instanceof DashboardItem) {
      dashboardItem = item;
    } else if("visualizerType" in item) {
      dashboardItem = new DashboardItem(item as any, item.question);
    } else if(item instanceof Question) {
      dashboardItem = new DashboardItem({} as any, item);
    } else {
      dashboardItem = new DashboardItem(item as IDashboardItemOptions);
    }
    if(!!dashboardItem) {
      this.addElement(dashboardItem);
    }
    return dashboardItem;
  }
  /**
   * Removes an item from the Dashboard.
   *
   * @param item A [`DashboardItem`](https://surveyjs.io/dashboard/documentation/api-reference/dashboarditem) instance or the name of the item to remove.
   * @since 3.0.0
   */
  public removeItem(item: DashboardItem | string) {
    if(!!item) {
      this.removeElement(item);
    }
  }

  public destroy() {
    super.destroy();
    this._dateRangeWidget?.destroy();
  }
}
