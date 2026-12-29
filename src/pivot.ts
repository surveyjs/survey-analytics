import { ItemValue, Question } from "survey-core";
import { SelectBase } from "./selectBase";
import { IAnswersData, ICalculationResult, VisualizerBase } from "./visualizerBase";
import { localization } from "./localizationManager";
import { VisualizationManager } from "./visualizationManager";
import { getOptInChartTypes } from "./chartConfig";
import { IHeatmapData } from "./heatmap";
import { HistogramModel } from "./histogram";
import { EditableSeriesListWidget } from "./utils/editableSeriesListWidget";
import { IAxisDescription, SeriesAggregation } from "./axisDescription";
import { IAggregationOptions, aggregationTypes, getAggregationItems, getAggregationName, isAggregationType } from "./aggregation";
import { AggregationType, calculateMeasure } from "./query/query";
import { toPrecision } from "./utils";
import { ToggleWidget } from "./utils/toggle";
import { createDropdown } from "./utils/dropdownWidget";
import { DocumentHelper } from "./utils/documentHelper";

/**
 * Defines configuration options for a pivot chart series.
 *
 * Assign an array of `IPivotSeriesOptions` objects to the [`visualizer.series`](/dashboard/documentation/api-reference/IPivotVisualizerOptions#series) property to define chart series.
 *
 * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
 * @since 3.0.0
 */
export interface IPivotSeriesOptions {
  /**
   * The data field whose values are aggregated and plotted on the Y axis. If not specified, the [`seriesField`](#seriesField) is used.
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  valueField?: string;
  /**
   * The data field whose values define individual series and appear in the legend.
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  seriesField?: string;
  /**
   * The aggregation function applied to [`valueField`](#valueField).
   *
   * Supported values:
   *
   * - `"count"` (default)
   * - `"sum"`
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  aggregation?: AggregationType;
  /**
   * The Y axis to which this series is bound. Applies only when [`useSecondaryYAxis`](/dashboard/documentation/api-reference/IPivotVisualizerOptions#useSecondaryYAxis) is `true`.
   *
   * Supported values:
   *
   * - `"primary"`
   * - `"secondary"`
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  yAxis?: "primary" | "secondary";
}

/**
 * Defines configuration options for a pivot chart visualizer.
 *
 * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
 * @since 3.0.0
 */
export interface IPivotVisualizerOptions extends IAggregationOptions {
  /**
   * An array of survey questions available for use in the pivot chart.
   *
   * To populate this array, instantiate a [`SurveyModel`](https://surveyjs.io/form-library/documentation/api-reference/survey-data-model), call its [`getAllQuestions()`](https://surveyjs.io/form-library/documentation/api-reference/survey-data-model#getAllQuestions) method, optionally filter the result, and assign it to this property.
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  questions?: Question[] | string[];
  /**
   * The data field whose values define categories on the X axis.
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  categoryField?: string;
  /**
   * [Series definitions](/dashboard/documentation/api-reference/IPivotSeriesOptions) for the pivot chart.
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  series?: IPivotSeriesOptions[];
  /**
   * The maximum number of series per axis.
   *
   * Default value: `undefined` (no limit)
   * @since 3.0.0
   */
  maxSeriesCount?: number;
  /**
   * Specifies whether to display a secondary Y axis.
   *
   * Default value: `false`
   *
   * If you enable this option, use the [`series[].yAxis`](/dashboard/documentation/api-reference/IPivotSeriesOptions#yAxis) property to assign individual series to the secondary axis.
   *
   * [Demo: Pivot Chart for Household Income Survey Analysis](/dashboard/examples/household-income-analysis-pivot-chart/ (linkStyle))
   * @since 3.0.0
   */
  useSecondaryYAxis?: boolean;
}

function getQuestionName(question: Question | string): string {
  if(typeof question === "string") {
    return question;
  } else if(question instanceof Question) {
    return question.name;
  } else {
    return undefined;
  }
}

export class PivotModel extends HistogramModel {
  private _pivotContinuousData: Array<{ continuous: number, row: any }> = undefined;

  private axisXSelector: HTMLDivElement;
  public axisXQuestionName: string;
  private axisYSelectors: Array<HTMLDivElement> = [];
  // public axisYQuestionNames: Array<string> = []; // Leave getter?
  primaryYAxes: Array<IAxisDescription> = [];
  primaryYAxesSeriesListWidget: EditableSeriesListWidget;
  secondaryYAxes: Array<IAxisDescription> = [];
  secondaryYAxesSeriesListWidget: EditableSeriesListWidget;
  private _useSecondaryYAxis: boolean = false;
  private _savedSecondaryYAxes: Array<IAxisDescription> = [];
  private questionsY: Array<VisualizerBase> = [];
  private _questionDefinition: Question | null = null;
  // Summaries set in options, code, or a saved state. The menu lists them even after a user selects another one.
  private _configuredAggregations: Array<SeriesAggregation> = [];
  private _aggregations: {[index: string]: string | ((acc: number, value: any) => number)} = {
    "count": (acc: number, value: any) => {
      return value !== undefined ? acc + 1 : acc;
    },
    "sum": (acc: number, value: any) => {
      const parsedFloat = parseFloat(value);
      return acc + (!Number.isNaN(parsedFloat) ? parsedFloat : 0);
    }
  };

  public get series(): IPivotSeriesOptions[] {
    const mapAxisToSeries = (axis: IAxisDescription, yAxis: "primary" | "secondary"): IPivotSeriesOptions => {
      const series = {
        seriesField: axis.dataName,
        valueField: axis.valueName || axis.dataName,
        aggregation: (axis?.aggregation as AggregationType) || "count",
        yAxis,
      };
      if(series.valueField === series.seriesField) {
        delete series.valueField;
      }
      return series;
    };

    return [
      ...this.primaryYAxes.map((axis) => mapAxisToSeries(axis, "primary")),
      ...this.secondaryYAxes.map((axis) => mapAxisToSeries(axis, "secondary")),
    ];
  }

  public set series(seriesOptions: IPivotSeriesOptions[]) {
    if(!Array.isArray(seriesOptions)) {
      return;
    }

    this.applySeriesOptions(seriesOptions);

    if(!!this.primaryYAxesSeriesListWidget) {
      this.primaryYAxesSeriesListWidget.setItems(this.primaryYAxes);
    }
    if(!!this.secondaryYAxesSeriesListWidget) {
      this.secondaryYAxesSeriesListWidget.setItems(this.secondaryYAxes);
    }

    if(this.secondaryYAxes.length > 0) {
      this._savedSecondaryYAxes = this.secondaryYAxes.map((axis) => ({ ...axis }));
      this._useSecondaryYAxis = true;
    }

    this.setupPivot();
  }

  public get categoryField(): string {
    return this.axisXQuestionName;
  }

  public set categoryField(fieldName: string) {
    if(!fieldName) {
      return;
    }
    this.axisXQuestionName = fieldName;
    this.setupPivot();
  }

  public getState(): any {
    const state = super.getState();
    state.categoryField = this.categoryField;
    state.series = this.series.map((series) => ({ ...series }));
    return state;
  }

  protected setStateCore(state: any): void {
    super.setStateCore(state);

    if(state?.categoryField !== undefined) {
      this.categoryField = state.categoryField;
    }

    if(state?.series !== undefined) {
      const serializedSeries = Array.isArray(state.series)
        ? state.series
        : Object.keys(state.series || {})
          .sort((a, b) => parseInt(a, 10) - parseInt(b, 10))
          .map((key) => state.series[key]);
      this.series = serializedSeries;
    }
  }

  private applySeriesOptions(seriesOptions: IPivotSeriesOptions[]): void {
    this.primaryYAxes = [];
    this.secondaryYAxes = [];

    seriesOptions.forEach((seriesOption) => {
      const normalizedOption: IPivotSeriesOptions = {
        valueField: seriesOption?.valueField,
        seriesField: seriesOption?.seriesField,
        aggregation: seriesOption?.aggregation || "count",
        yAxis: seriesOption?.yAxis || "primary",
      };

      const axis: IAxisDescription = {
        dataName: normalizedOption.seriesField,
        valueName: normalizedOption.valueField,
        aggregation: normalizedOption.aggregation,
      };

      if(normalizedOption.seriesField !== undefined && normalizedOption.valueField === undefined) {
        axis.valueName = normalizedOption.seriesField;
      }

      if(normalizedOption.yAxis === "secondary") {
        this.secondaryYAxes.push(axis);
      } else {
        this.primaryYAxes.push(axis);
      }
      if(this._configuredAggregations.indexOf(axis.aggregation) === -1) {
        this._configuredAggregations.push(axis.aggregation);
      }
    });
  }

  private getQuestionSeriesLabels(q: VisualizerBase, seriesLabels: any[]) {
    const isEnum = this.getQuestionValueType(q.question) === "enum";
    const labels = isEnum ? q.getLabels().reverse() : [q.question.title || q.question.name];
    const axis = this.yAxes[this.questionsY.indexOf(q)];
    seriesLabels.push(...labels.map(label => this.getSeriesName(label, axis, isEnum)));
  }

  // Charts that display only count and sum keep their names
  private get hasNamedSummaries(): boolean {
    return this.yAxes.some(axis => this.isQueryAggregation(axis.aggregation));
  }

  // For example, "Waiting time (Median)"
  private getSummaryTitle(axis: IAxisDescription): string {
    const name = axis.valueName || axis.dataName;
    const question = this.questions.filter(q => q.name === name)[0];
    return (question?.title || name) + this.getSummarySuffix(axis);
  }

  private getSummarySuffix({ aggregation = "count" }: IAxisDescription): string {
    return isAggregationType(aggregation) ? " (" + getAggregationName(aggregation, this.options) + ")" : "";
  }

  private hasSameField(axes: Array<IAxisDescription>): boolean {
    return axes.every(axis => (axis.valueName || axis.dataName) === (axes[0].valueName || axes[0].dataName));
  }

  private hasSameAggregation(axes: Array<IAxisDescription>): boolean {
    return axes.every(axis => axis.aggregation === axes[0].aggregation);
  }

  // The value axis displays what all series have in common, and the legend displays only the difference
  private getCommonTitle(axes: Array<IAxisDescription>): string {
    if(!this.hasNamedSummaries || axes.length === 0 || !this.hasSameField(axes)) return "";
    const title = this.getSummaryTitle(axes[0]);
    return this.hasSameAggregation(axes) ? title : title.slice(0, title.length - this.getSummarySuffix(axes[0]).length);
  }

  private getSeriesName(label: string, axis: IAxisDescription, isEnum: boolean): string {
    if(!axis || !this.hasNamedSummaries) return label;
    const isSameField = this.hasSameField(this.yAxes);
    const isSameAggregation = this.hasSameAggregation(this.yAxes);
    if(isEnum) {
      const isAnswerCount = (axis.aggregation || "count") === "count" && (axis.valueName || axis.dataName) === axis.dataName;
      if(isAnswerCount || isSameField && isSameAggregation) return label;
      return isSameField ? label + this.getSummarySuffix(axis) : label + ": " + this.getSummaryTitle(axis);
    }
    return isSameField && !isSameAggregation && isAggregationType(axis.aggregation) ? getAggregationName(axis.aggregation, this.options) : this.getSummaryTitle(axis);
  }

  // A narrow legend cuts long names off, so it displays the summary on the second line
  public getLegendLines(label: string): Array<string> {
    const axis = this.hasNamedSummaries && this.yAxes.find(axis => label.endsWith(this.getSummaryTitle(axis)));
    const suffix = axis ? this.getSummarySuffix(axis) : "";
    return suffix ? [label.slice(0, label.length - suffix.length), suffix.trim()] : [label];
  }

  public async getAnswersData(): Promise<IAnswersData> {
    return { ...await super.getAnswersData(), valuesTitle: this.getCommonTitle(this.yAxes) };
  }

  // Count and sum are calculated by calculateAggregation(), and other summaries by calculateMeasure()
  private isQueryAggregation(aggregation: SeriesAggregation): aggregation is AggregationType {
    return !this._aggregations[aggregation] && isAggregationType(aggregation);
  }

  private getAggregationOptions(current: SeriesAggregation) {
    const { allowChangeAggregation, availableAggregations } = this.options;
    const types: Array<SeriesAggregation> = allowChangeAggregation ? (availableAggregations || aggregationTypes) : ["count", "sum"];
    const configuredTypes = this._configuredAggregations.filter(type => types.indexOf(type) === -1);
    return getAggregationItems([...types, ...configuredTypes], this.options, current);
  }

  // Pie charts have no value axis
  protected getSummaryName(): string {
    return ["pie", "doughnut"].indexOf(this.chartType) !== -1 ? this.getCommonTitle(this.yAxes) : "";
  }

  public getChartAxisSetting(axisDescription: IAxisDescription, seriesLabels: Array<string>, opposite: boolean): any {
    if(!axisDescription) return {};

    const dataQuestion = this.questions.find(q => q.name === axisDescription.dataName);
    // const valueQuestion = this.questions.find(q => q.name === axisDescription.valueName);
    const setting = {
      title: {
        text: dataQuestion ? super.getTitle(dataQuestion) : ""
      },
      opposite: opposite,
      seriesName: seriesLabels
    };
    return setting;
  }

  private registerSideBarItems() {
    this.registerSideBarItem("axisXSelector", () => {
      this.axisXSelector = createDropdown({
        options: this.questions.map((question) => {
          return {
            value: question.name,
            text: question.title || question.name,
          };
        }),
        isSelected: (option: any) => this.axisXQuestionName === option.value,
        handler: (e: any) => {
          this.axisXQuestionName = e;
          // this.updateQuestionsSelection();
          // this.updateToolbar();
          this.setupPivot();
        },
        title: () => this.isXYChart() ? localization.getString("axisXSelectorTitle") : localization.getString("axisXAlternativeSelectorTitle")
      });
      return this.axisXSelector;
    }, 100, 10);

    this.primaryYAxesSeriesListWidget = new EditableSeriesListWidget({
      title: this.isXYChart() ? localization.getString("axisYSelectorTitle") : localization.getString("axisYAlternativeSelectorTitle"),
      items: this.primaryYAxes,
      getOptions: () => this.questions.map((question) => ({
        value: question.name,
        text: question.title || question.name,
      })),
      getAggregationOptions: (current) => this.getAggregationOptions(current),
      onChange: (items) => {
        this.primaryYAxes = items;
        this.setupPivot();
      },
      maxSeriesCount: this.options.maxSeriesCount,
      getItemExtraButtons: () => (item, index) => {
        if(!this.useSecondaryYAxis) return [];
        return [{
          text: localization.getString("seriesListMoveToSecondAxis"),
          onClick: () => this.movePrimaryItemToSecondary(index),
        }];
      },
    });
    this.registerSideBarItem("primaryYAxes", () => {
      return this.primaryYAxesSeriesListWidget.render();
    }, 110, 10);

    this.secondaryYAxesSeriesListWidget = new EditableSeriesListWidget({
      title: localization.getString("axisYSelectorTitle"),
      items: this.secondaryYAxes,
      getOptions: () => this.questions.map((question) => ({
        value: question.name,
        text: question.title || question.name,
      })),
      getAggregationOptions: (current) => this.getAggregationOptions(current),
      onChange: (items) => {
        this.secondaryYAxes = items;
        this.setupPivot();
      },
      maxSeriesCount: this.options.maxSeriesCount,
      getItemExtraButtons: () => (item, index) => {
        return [{
          text: localization.getString("seriesListMoveToFirstAxis"),
          onClick: () => this.moveSecondaryItemToPrimary(index),
        }];
      },
    });

    this.registerSideBarItem("secondaryYAxisBlock", (container: HTMLDivElement) => {
      if(!this.allowSecondaryAxis) {
        return;
      }
      const block = DocumentHelper.createElement("div", "sa-pivot__secondary-y-block");
      const toggleWidget = new ToggleWidget(
        (opts) => {
          this.useSecondaryYAxis = opts.isActive;
          secondaryListContainer.style.display = this.useSecondaryYAxis ? "" : "none";
          this.primaryYAxesSeriesListWidget.refresh();
          this.setupPivot();
        },
        () => localization.getString("secondYAxisToggleTitle"),
        this.useSecondaryYAxis
      );
      block.appendChild(toggleWidget.container);
      const secondaryListContainer = this.secondaryYAxesSeriesListWidget.render();
      secondaryListContainer.style.display = this.useSecondaryYAxis ? "" : "none";
      block.appendChild(secondaryListContainer);
      return block;
    }, 120, 20);
  }

  constructor(
    public questions: Array<Question>,
    data: Array<{ [index: string]: any }>,
    options?: IPivotVisualizerOptions,
    private isRoot = true,
    type?: string
  ) {
    super(null, data, options, type || "pivot");
    this._supportSelection = false;
    if(!Array.isArray(this.questions)) {
      this._questionDefinition = this.questions;
      this.questions = [];
    }
    this.questions = this.questions || [];
    if(!!this.options.questions) {
      if(typeof this.options.questions[0] == "object") {
        this.questions = this.options.questions as Question[];
      } else if(typeof this.options.questions[0] == "string") {
        const questionNames = this.options.questions as string[];
        this.questions = this.questions.filter((question) => questionNames.indexOf(question.name) !== -1);
      }
    }
    this.questions = this.questions.filter((question) => ["matrixdropdown", "matrixdynamic", "matrix", "file", "signature", "multipletext", "comment", "html", "image"].indexOf(question.getType()) === -1);

    this.axisXQuestionName = this.questions.length > 0 ? this.questions[0].name : undefined;
    this.useSecondaryYAxis = !!this.options.useSecondaryYAxis;
    if(this.options.categoryField) {
      const categoryField = this.options.categoryField;
      this.axisXQuestionName = getQuestionName(categoryField) || this.axisXQuestionName;
    }
    if(Array.isArray(this.options.seriesFields)) {
      this.primaryYAxes = [];
      this.options.seriesFields.forEach((seriesField) => {
        this.primaryYAxes.push({
          dataName: getQuestionName(seriesField),
          valueName: getQuestionName(seriesField),
          aggregation: "count"
        });
      });
    }
    if(Array.isArray(this.options.series)) {
      this.applySeriesOptions(this.options.series);
    }

    this.applyRequestedChartType();
    this.registerSideBarItems();
    this.moveToolbarItemsToSidebar();

    this.setupPivot();
  }

  // The base constructor doesn't know the name of a dashboard item and can't find its chart type
  private get requestedChartType(): string | undefined {
    const { chartType } = this.options[this._questionDefinition?.name] || {} as any;
    return getOptInChartTypes(this.type, [chartType])[0];
  }

  private applyRequestedChartType(): void {
    const type = this.requestedChartType;
    if(!type) return;
    if(this.chartTypes.indexOf(type) === -1) {
      this.chartTypes = this.chartTypes.concat(type);
    }
    this._chartType = type;
    this.updateChartAdapter();
  }

  public getDefaultState(): any {
    const state = super.getDefaultState();
    return this.requestedChartType ? { ...state, chartType: this.requestedChartType } : state;
  }

  // Categories are rows, and series are columns
  public async getHeatmapData(): Promise<IHeatmapData> {
    const { data, hasValues } = await this.getCalculatedValues();
    const axisIndexes = this.getSeriesAxisIndexes();
    const titles = axisIndexes.length > 0 ? this.getSeriesLabels() : [localization.getString("responses")];
    const values = this.getLabels().map((_, row) => titles.map((_, column) =>
      hasValues && !hasValues[column]?.[row] ? null : data[column]?.[row] ?? 0));
    // A sum of 0 is a result if there are responses. Servers don't return their number.
    const isServerData = !!this.dataProvider.dataFn;
    const canBeEmpty = titles.map((_, column) => {
      const aggregation = this.yAxes[axisIndexes[column]]?.aggregation || "count";
      return aggregation === "count" || aggregation === "sum" && (isServerData || this.data.length === 0);
    });
    return {
      rows: this.getLabels(),
      columns: titles.map((title, index) => {
        const axisIndex = axisIndexes[index] ?? 0;
        const isAnswer = axisIndexes.length > 0 && this.getQuestionValueType(this.questionsY[axisIndex].question) === "enum";
        return { title, group: axisIndex, isAnswerCount: isAnswer && (this.yAxes[axisIndex].aggregation || "count") === "count" };
      }),
      values,
      isEmpty: values.every(row => row.every((value, column) => value === null || canBeEmpty[column] && value === 0))
    };
  }

  private moveToolbarItemsToSidebar(): void {
    const toolbarNames = Object.keys(this.toolbarItemCreators).filter((name) => name !== "changeChartType");
    toolbarNames.forEach((name, i) => {
      const creator = this.unregisterToolbarItem(name);
      if(creator) {
        this.registerSideBarItem(name, (container: HTMLDivElement) => creator(container), i);
      }
    });
  }

  get useSecondaryYAxis(): boolean {
    return this._useSecondaryYAxis;
  }

  set useSecondaryYAxis(newValue: boolean) {
    if(!newValue) {
      this._savedSecondaryYAxes = this.secondaryYAxes.map((axis) => ({ ...axis }));
      this.secondaryYAxes = [];
    } else if(this._savedSecondaryYAxes.length > 0) {
      this.secondaryYAxes = this._savedSecondaryYAxes.map((axis) => ({ ...axis }));
      this.secondaryYAxesSeriesListWidget.setItems(this.secondaryYAxes);
    }
    this._useSecondaryYAxis = newValue;
  }

  get yAxes(): Array<IAxisDescription> {
    return [...this.primaryYAxes, ...this.secondaryYAxes];
  }

  get allowSecondaryAxis(): boolean {
    return ["vbar", "line"].indexOf(this.chartType) !== -1;
  }

  public getYAxisInfo() {
    if(this.secondaryYAxes.length > 0) {
      const primarySeriesLabels = [];
      const secondarySeriesLabels = [];
      this.questionsY.forEach((q, i) => {
        const seriesLabels = i < this.primaryYAxes.length ? primarySeriesLabels : secondarySeriesLabels;
        this.getQuestionSeriesLabels(q, seriesLabels);
      });

      const primarySetting = this.getChartAxisSetting(this.primaryYAxes[0], primarySeriesLabels, false);
      const secondarySetting = this.getChartAxisSetting(this.secondaryYAxes[0], secondarySeriesLabels, true);
      [this.primaryYAxes, this.secondaryYAxes].forEach((axes, i) => {
        const title = this.getCommonTitle(axes);
        if(title) [primarySetting, secondarySetting][i].title = { text: title };
      });
      return [primarySetting, secondarySetting];
    }
    return [{}];
  }

  protected getName(): string {
    return this._questionDefinition?.name || super.getName();
  }

  protected getTitle(question: Question): string {
    return this._questionDefinition?.title || super.getTitle(question) || this.getName();
  }

  public setAxisQuestions(...axisQuestionNames: string[]): void {
    if(axisQuestionNames.length < 1) {
      return;
    }
    this.axisXQuestionName = axisQuestionNames[0];
    this.primaryYAxes = axisQuestionNames.splice(1).map(name => {
      const question = this.questions.filter((q) => q.name === name)[0];
      const questionValueType = this.getQuestionValueType(question);
      return {
        dataName: name,
        valueName: name,
        aggregation: questionValueType === "enum" || questionValueType === "date" ? "count" : "sum"
      };
    });

    this.setupPivot();
  }

  protected setChartType(chartType: string) {
    const prev2Dchart = this.isXYChart();
    // Pie and bar charts remove secondary axes but keep their series until the next setup
    if(chartType === "heatmap" && this.questionsY.length !== this.yAxes.length) {
      this.setupPivot();
    }
    super.setChartType(chartType);
    if(prev2Dchart !== this.isXYChart()) {
      this.updateToolbar();
    }
    // A heatmap has no axes and displays all series
    if(!this.allowSecondaryAxis && this.chartType !== "heatmap") {
      this.useSecondaryYAxis = false;
    }
    this._sidebarWidget?.destroyPanel();
  }

  private isXYChart() {
    return ["pie", "doughnut"].indexOf(this.chartType) === -1;
  }

  private movePrimaryItemToSecondary(index: number): void {
    const item = this.primaryYAxes[index];
    if(!item) return;
    this.primaryYAxesSeriesListWidget.removeAt(index);
    this.secondaryYAxes = [...this.secondaryYAxes, { ...item }];
    this.secondaryYAxesSeriesListWidget.setItems(this.secondaryYAxes);
    this.setupPivot();
  }

  private moveSecondaryItemToPrimary(index: number): void {
    const item = this.secondaryYAxes[index];
    if(!item) return;
    this.secondaryYAxesSeriesListWidget.removeAt(index);
    this.primaryYAxes = [...this.primaryYAxes, { ...item }];
    this.primaryYAxesSeriesListWidget.setItems(this.primaryYAxes);
    this.setupPivot();
  }

  private setupPivot() {
    const questionX = this.questions.filter((q) => q.name === this.axisXQuestionName)[0];
    if(!questionX) {
      return;
    }
    this.question = questionX;
    this.valueType = this.getQuestionValueType(questionX);

    this.questionsY = this.yAxes.map((axisOption) => {
      const axisQuestionName = axisOption.dataName || axisOption.valueName;
      const questionY = this.questions.filter((q) => q.name === axisQuestionName)[0];
      if(!!questionY) {
        return this.getQuestionValueType(questionY) === "enum" ? new SelectBase(questionY, []) : new VisualizerBase(questionY, []);
      }
    }).filter((q) => !!q);

    this.onDataChanged();
  }

  protected getContinuousValues() {
    if(this._cachedValues === undefined) {
      if(this.dataProvider.dataFn) return []; // Answers aren't loaded yet
      this._pivotContinuousData = [];
      if(this.valueType === "enum") {
        this._cachedValues = [];
        return this._cachedValues;
      }
      const hash = {};
      this.data.forEach(dataItem => {
        const answerData = dataItem[this.dataNames[0]];
        if(answerData !== undefined) {
          // TODO: _continuousData should be sorted in order to speed-up statistics calculation in the getData function
          this._pivotContinuousData.push({ continuous: this.getContinuousValue(answerData), row: dataItem });
          hash[answerData] = { value: answerData, row: dataItem };
        }
      });
      this._cachedValues = Object.keys(hash).map(key => ({ original: hash[key].value, continuous: this.getContinuousValue(key), row: hash[key].row }));
      this._cachedValues.sort((a, b) => a.continuous - b.continuous);
    }
    return this._cachedValues;
  }

  protected isSupportAnswersOrder(): boolean {
    return false;
  }

  // A server returns a number for each date or number, and a chart displays intervals
  private groupExternalData(externalData: any): any {
    if(this.getSeriesValues().length === 0 || !this.hasUngroupedValues(externalData)) return externalData;
    const answers = externalData.values.map((value: any, index: number) => ({ original: value, continuous: this.getContinuousValue(value), index }))
      .filter(({ continuous }) => !isNaN(continuous))
      .sort((a, b) => a.continuous - b.continuous);
    this._cachedValues = answers;
    this._cachedIntervals = undefined;
    const intervals = this.intervals;
    const groups = intervals.map(({ start, end }, i) =>
      answers.filter(({ continuous }) => start <= continuous && (continuous < end || i === intervals.length - 1)));
    const { data, hasValues, seriesIndexes, aggregations } = externalData;
    const getCells = (rowIndex: number, group: Array<{ index: number }>) =>
      group.map(({ index }) => index).filter(index => !hasValues || hasValues[rowIndex][index]);
    const result = {
      ...externalData,
      values: this.getValues(),
      data: data.map((row: Array<number>, i: number) => groups.map(group =>
        this.combineSummaries(getCells(i, group).map(index => row[index] || 0), aggregations?.[seriesIndexes?.[i]])))
    };
    if(hasValues) {
      result.hasValues = data.map((_, i: number) => groups.map(group => getCells(i, group).length > 0 ? 1 : 0));
    }
    return result;
  }

  private combineSummaries(numbers: Array<number>, aggregation: SeriesAggregation = "count"): number {
    if(!this.isQueryAggregation(aggregation)) return numbers.reduce((sum, value) => sum + value, 0);
    if(numbers.length <= 1) return numbers[0] || 0;
    if(aggregation === "min") return Math.min(...numbers);
    if(aggregation === "max") return Math.max(...numbers);
    // For example, an average of averages isn't the average of all answers
    throw new Error("A chart can't combine \"" + aggregation + "\" values of several \"" + this.categoryField + "\" answers. Group the answers on the server");
  }

  public getSeriesValues(): Array<string> {
    if(!this.questionsY || this.questionsY.length === 0) {
      return this.options.seriesValues || [];
    }
    const seriesValues = [];
    this.questionsY.forEach(q => {
      if(this.getQuestionValueType(q.question) === "enum") {
        seriesValues.push.apply(seriesValues, q.getValues().reverse());
      } else {
        seriesValues.push(q.question.name);
      }
    });
    return seriesValues;
  }

  public getSeriesLabels(): Array<string> {
    if(this.questionsY.length === 0) {
      return this.getSeriesValues();
    }
    const seriesLabels = [];
    this.questionsY.forEach(q => {
      this.getQuestionSeriesLabels(q, seriesLabels);
    });
    return seriesLabels;
  }

  // Several series can use the same question, for example, to show its average and median
  private getSeriesKey(axisIndex: number): string {
    const name = this.questionsY[axisIndex].name;
    return this.questionsY.findIndex(q => q.name === name) === axisIndex ? name : name + "#" + axisIndex;
  }

  getSeriesValueIndexes(): { [index: string]: number } {
    const seriesValueIndexes = {};
    let valueIndex = 0;
    for(var i = 0; i < this.questionsY.length; ++i) {
      const questionValueType = this.getQuestionValueType(this.questionsY[i].question);
      if(questionValueType === "enum") {
        this.questionsY[i].getValues().reverse().forEach((value) => {
          seriesValueIndexes[this.getSeriesKey(i) + "_" + value] = valueIndex++;
        });
      } else {
        seriesValueIndexes[this.getSeriesKey(i)] = valueIndex++;
      }
    }
    return seriesValueIndexes;
  }

  // The median and similar summaries need all responses of a category at once. The first index is a series, and the second is a category.
  private _summaries: Array<{ axis: IAxisDescription, records: Array<Array<any>> }> = [];

  public updateStatisticsSeriesValue(statistics: Array<Array<number>>, dataRow: { [index: string]: any }, valueIndex: number, seriesValueIndexes: { [index: string]: number }): void {
    for(let j = 0; j < this.questionsY.length; ++j) {
      const answer = dataRow[this.questionsY[j].name];
      if(answer === undefined) continue;
      const key = this.getSeriesKey(j);
      const isEnum = this.getQuestionValueType(this.questionsY[j].question) === "enum";
      const keys = isEnum ? [].concat(answer).map(item => key + "_" + item) : [key];
      keys.map(key => seriesValueIndexes[key]).filter(index => index !== undefined).forEach(index => {
        if(this.isQueryAggregation(this.yAxes[j]?.aggregation)) {
          const { records } = this._summaries[index] = this._summaries[index] || { axis: this.yAxes[j], records: [] };
          (records[valueIndex] = records[valueIndex] || []).push(dataRow);
        } else {
          statistics[index][valueIndex] = this.calculateAggregation(dataRow, this.yAxes[j], statistics[index][valueIndex]);
        }
      });
    }
  }

  protected calculateAggregation(dataRow: any, series: IAxisDescription, currentValue: number): number {
    if(!dataRow || !series) {
      return currentValue;
    }
    const qName = series.valueName || series.dataName;
    const aggregationQuestion = this.questions.filter((q) => q.name === qName)[0];
    const value = dataRow[aggregationQuestion?.valueName || qName];
    if(value === undefined) {
      return currentValue;
    }
    const aggregation = this._aggregations[series.aggregation || "count"];
    if(!aggregation) {
      const questionValueType = this.getQuestionValueType(aggregationQuestion);
      if(questionValueType === "enum" || questionValueType === "date") {
        return currentValue + 1;
      } else {
        return currentValue + parseFloat(value);
      }
    }
    if(typeof aggregation === "function") {
      return aggregation(currentValue, value);
    }
    return currentValue;
  }

  // Returns the index of an axis for each series
  private getSeriesAxisIndexes(): Array<number> {
    return [].concat(...this.questionsY.map((q, index) =>
      this.getQuestionValueType(q.question) === "enum" ? q.getValues().map(() => index) : [index]));
  }

  private isQuerySeries(): Array<boolean> {
    return this.getSeriesAxisIndexes().map(index => this.isQueryAggregation(this.yAxes[index]?.aggregation));
  }

  // Returns ICalculationResult.hasValues
  private calculateSummaries(statistics: Array<Array<number>>): Array<Array<number>> {
    const isQuerySeries = this.isQuerySeries();
    const hasValues = statistics.map((row, index) => row.map(() => isQuerySeries[index] ? 0 : 1));
    this._summaries.forEach(({ axis, records }, seriesIndex) => {
      const name = axis.valueName || axis.dataName;
      const field = this.questions.filter(q => q.name === name)[0]?.valueName || name;
      records.forEach((categoryRecords, valueIndex) => {
        const value = calculateMeasure(categoryRecords, { type: axis.aggregation as AggregationType, field, percentile: this.options.percentile });
        statistics[seriesIndex][valueIndex] = toPrecision(value ?? 0);
        const isEmpty = value === null || axis.aggregation === "distinctCount" && value === 0;
        hasValues[seriesIndex][valueIndex] = isEmpty ? 0 : 1;
      });
    });
    this._summaries = [];
    return hasValues;
  }

  public convertFromExternalData(externalData: any): ICalculationResult {
    const { aggregations } = externalData;
    this.yAxes.forEach(({ aggregation = "count" }, index) => {
      // Servers that support only count and sum don't return "aggregations"
      if(aggregations ? aggregations[index] !== aggregation : this.isQueryAggregation(aggregation)) {
        throw new Error("The server didn't return the \"" + aggregation + "\" values");
      }
    });
    const groupedData = this.groupExternalData(externalData);
    const { data, values, series, seriesIndexes, hasValues } = groupedData;
    if(!seriesIndexes || this.questionsY.length === 0) return super.convertFromExternalData(groupedData);
    // Different series can have the same names, for example, the average and median of one question
    const positions = this.getSeriesValueIndexes();
    const convertRows = (source: Array<Array<number>>) => {
      const rows = this.getSeriesValues().map(() => []);
      source.forEach((row, i) => {
        const axisIndex = seriesIndexes[i];
        const isEnum = this.getQuestionValueType(this.questionsY[axisIndex].question) === "enum";
        const position = positions[this.getSeriesKey(axisIndex) + (isEnum ? "_" + series[i] : "")];
        if(position !== undefined) rows[position] = row;
      });
      return super.convertFromExternalData({ data: rows, values });
    };
    const result: ICalculationResult = { ...convertRows(data), series: this.getSeriesValues() };
    if(hasValues && this.hasNamedSummaries) {
      const isQuerySeries = this.isQuerySeries();
      result.hasValues = convertRows(hasValues).data.map((row, index) => isQuerySeries[index] ? row : row.map(() => 1));
    }
    return result;
  }

  protected getCalculatedValuesCore(): ICalculationResult {
    const statistics: Array<Array<number>> = [];
    const series = this.getSeriesValues();
    if(series.length === 0) {
      series.push("");
    }
    const seriesValueIndexes = this.getSeriesValueIndexes();
    if(this.valueType === "enum") {
      const values = this.getValues();
      const valueIndexes = {};
      values.forEach((value, index) => {
        valueIndexes[value] = index;
      });
      for(var i = 0; i < series.length; ++i) {
        statistics.push(values.map(i => 0));
      }
      this.data.forEach(dataRow => {
        let answerData = dataRow[this.dataNames[0]];
        if(!Array.isArray(answerData)) {
          answerData = [answerData];
        }
        answerData.forEach(answerDataItem => {
          if(answerDataItem !== undefined && valueIndexes[answerDataItem] !== undefined) {
            const valueIndex = valueIndexes[answerDataItem];
            if(this.questionsY.length === 0) {
              statistics[0][valueIndex]++;
            } else {
              this.updateStatisticsSeriesValue(statistics, dataRow, valueIndex, seriesValueIndexes);
            }
          }
        });
      });
    } else {
      const continuousValues = this.getContinuousValues();
      const intervals = this.intervals;
      for(var i = 0; i < series.length; ++i) {
        statistics.push(intervals.map(i => 0));
      }
      this._pivotContinuousData.forEach(dataValue => {
        for(let valueIndex = 0; valueIndex < intervals.length; ++valueIndex) {
          if(intervals[valueIndex].start <= dataValue.continuous && (dataValue.continuous < intervals[valueIndex].end || valueIndex == intervals.length - 1)) {
            if(this.questionsY.length === 0) {
              statistics[0][valueIndex]++;
            } else {
              this.updateStatisticsSeriesValue(statistics, dataValue.row, valueIndex, seriesValueIndexes);
            }
            break;
          }
        }
      });
    }
    const hasValues = this.calculateSummaries(statistics);
    return {
      data: statistics,
      values: this.valueType === "enum" ? this.getValues() : this.intervals.map(i => i.label),
      series: series,
      ...(this.hasNamedSummaries && { hasValues })
    };
  }

  protected renderToolbar(container: HTMLElement): void {
    container.className += " sa-pivot__header";
    super.renderToolbar(container);
  }

  public render(targetElement: HTMLElement | string, isRoot = true): void {
    super.render(targetElement, isRoot);

    this.renderResult.classList.add("sa-pivot");
    if(isRoot) {
      this.renderResult.classList.add("sa-pivot--standalone");
    }
  }

  protected renderBanner(container: HTMLElement): void {
    if(this.isRoot) {
      this.renderLicenseBanner(container);
    }
    super.renderBanner(container);
  }
}

VisualizationManager.registerPivotVisualizer(PivotModel);
VisualizationManager.registerVisualizer("pivot", PivotModel as any, undefined, "pivot");
