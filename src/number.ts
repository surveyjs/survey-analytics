import { Question } from "survey-core";
import { ICalculationResult, VisualizerBase } from "./visualizerBase";
import { localization } from "./localizationManager";
import { VisualizationManager } from "./visualizationManager";
import { getNestedDataRows, mathStatisticsCalculator } from "./statisticCalculators";
import { createDropdown } from "./utils/dropdownWidget";
import { toPrecision } from "./utils";
import { AggregationType, calculateMeasure } from "./query/query";
import { IAggregationOptions, aggregationTypes, getAggregationItems, getAggregationName } from "./aggregation";

export interface INumericVisualizerOptions extends IAggregationOptions {
  displayValueName: string;
  aggregation?: AggregationType;
  showAggregationName?: boolean;
}

// Chart settings and server data call this value "average"
function getValueName(aggregation: AggregationType): string {
  return aggregation === "avg" ? "average" : aggregation;
}

export class NumberModel extends VisualizerBase implements INumericVisualizerOptions {
  private _statistics: ICalculationResult;

  public static stepsCount = 5;
  public static generateTextsCallback: (
    question: Question,
    maxValue: number,
    minValue: number,
    stepsCount: number,
    texts: string[]
  ) => string[];

  protected chartTypes: Array<string> = [];
  chartType: String;

  public static showAsPercentage = false;

  public displayValueName = "average";

  private initChartTypes(): void {
    if(VisualizerBase.chartAdapterType) {
      this._chartAdapter = new VisualizerBase.chartAdapterType(this);
      this.chartTypes = this._chartAdapter.getChartTypes();
    }
    if(this.options.availableTypes) {
      this.chartTypes = this.options.availableTypes;
    }

    if(this.chartTypes?.length > 0) {
      [this.questionOptions?.chartType, this.options.defaultChartType].some(type => {
        if(!!type && this.chartTypes.indexOf(type) !== -1) {
          this.chartType = type;
          return true;
        }
        return false;
      });
    }
    if(!this.chartType) {
      const chartTypeCandidate = this.questionOptions?.chartType || this.options.defaultChartType || this.chartTypes[0];
      if(this.chartTypes.indexOf(chartTypeCandidate) !== -1) {
        this.chartType = chartTypeCandidate;
      } else if(this.chartTypes.length > 0) {
        this.chartType = this.chartTypes[0];
      }
    }
  }

  constructor(
    question: Question,
    data: Array<{ [index: string]: any }>,
    options: { [index: string]: any } = {},
    type?: string
  ) {
    super(question, data, options, type || "average");

    if(!!this.question.displayValueName) {
      this.displayValueName = this.question.displayValueName;
    }

    this.initAggregation();
    this.initChartTypes();

    if(this.allowChangeType) {
      this.registerToolbarItem("changeChartType", () => {
        if(this.chartTypes.length > 1) {
          return createDropdown({
            options: this.chartTypes.map((chartType) => {
              return {
                value: chartType,
                text: localization.getString("chartType_" + chartType),
              };
            }),
            isSelected: (option: any) => this.chartType === option.value,
            handler: (e: any) => {
              this.setChartType(e);
            }
          });
        }
        return null;
      }, "dropdown");
    }
  }

  private aggregationSelector: HTMLElement;

  protected get aggregationOptions(): Partial<INumericVisualizerOptions> {
    return { ...this.options, ...this.questionOptions };
  }

  private initAggregation(): void {
    const { aggregation, allowChangeAggregation, availableAggregations } = this.aggregationOptions;
    if(aggregationTypes.indexOf(aggregation) !== -1) {
      this.displayValueName = getValueName(aggregation);
    }
    if(!allowChangeAggregation) return;
    // The menu lists the initial summary even after a user selects another one
    const types = availableAggregations || aggregationTypes;
    const menuTypes = types.indexOf(this.aggregation) === -1 ? [...types, this.aggregation] : types;
    this.registerToolbarItem("changeAggregation", () => {
      this.aggregationSelector = createDropdown({
        options: () => getAggregationItems(menuTypes, this.aggregationOptions, this.aggregation),
        isSelected: (option: any) => this.aggregation === option.value,
        handler: (value: any) => { this.aggregation = value; }
      });
      return this.aggregationSelector;
    }, "dropdown");
  }

  public get aggregation(): AggregationType {
    return (this.displayValueName === "average" ? "avg" : this.displayValueName) as AggregationType;
  }
  public set aggregation(value: AggregationType) {
    const initialValue = this.getDefaultState().aggregation;
    if(this.aggregation === value || (aggregationTypes.indexOf(value) === -1 && value !== initialValue)) return;
    this.displayValueName = getValueName(value);
    (this.aggregationSelector as any)?.setValue(value);
    this.onDataChanged();
    this.stateChanged("aggregation", value);
  }

  public getDefaultState(): any {
    if(this._defaultStateValue === undefined) {
      this._defaultStateValue = { ...super.getDefaultState(), aggregation: this.aggregation };
    }
    return this._defaultStateValue;
  }

  protected getSummaryName(): string {
    const isShownInMenu = this.showToolbar && !!this.toolbarItemCreators["changeAggregation"];
    const isSpecified = this.aggregation === this.aggregationOptions.aggregation || this.aggregation !== this.getDefaultState().aggregation;
    const isKnown = aggregationTypes.indexOf(this.aggregation) !== -1;
    return isSpecified && isKnown && !isShownInMenu ? getAggregationName(this.aggregation, this.aggregationOptions) : "";
  }

  public convertFromExternalData(externalData: any): ICalculationResult {
    const isNewSummary = aggregationTypes.indexOf(this.aggregation) !== -1 && ["avg", "min", "max", "count"].indexOf(this.aggregation) === -1;
    if(isNewSummary && (externalData.values || []).indexOf(this.aggregation) === -1) {
      throw new Error("The server didn't return the \"" + this.aggregation + "\" value");
    }
    return externalData;
  }

  protected onDataChanged() {
    this._statistics = undefined;
    super.onDataChanged();
  }

  protected onChartTypeChanged() {}

  protected setChartType(chartType: string) {
    if(
      this.chartTypes.indexOf(chartType) !== -1 &&
      this.chartType !== chartType
    ) {
      this.chartType = chartType;
      this.onChartTypeChanged();
      if(!!this.contentContainer) {
        this.destroyContent(this.contentContainer);
        this.renderContent(this.contentContainer);
      }
      this.invokeOnUpdate();
    }
  }

  destroy(): void {
    this._statistics = undefined;
    super.destroy();
  }

  generateText(maxValue: number, minValue: number, stepsCount: number): string[] {
    let texts: any = [];

    if(stepsCount === 5) {
      texts = [
        "very high (" + maxValue + ")",
        "high",
        "medium",
        "low",
        "very low (" + minValue + ")",
      ];
    } else {
      texts.push(maxValue);
      for(let i = 0; i < stepsCount - 2; i++) {
        texts.push("");
      }
      texts.push(minValue);
    }

    if(!!NumberModel.generateTextsCallback) {
      return NumberModel.generateTextsCallback(
        this.question,
        maxValue,
        minValue,
        stepsCount,
        texts
      );
    }

    return texts;
  }

  generateValues(maxValue: number, stepsCount: number): number[] {
    const values = [];
    for(let i = 0; i < stepsCount; i++) {
      values.push(maxValue / stepsCount);
    }
    values.push(maxValue);
    return values;
  }

  generateColors(maxValue: number, minValue: number, stepsCount: number): string[] {
    const palette = this.getColors();
    const colors = [];
    for(let i = 0; i < stepsCount; i++) {
      colors.push(palette[i]);
    }
    colors.push("rgba(255, 255, 255, 0)");
    return colors;
  }

  protected getCalculatedValuesCore(): ICalculationResult {
    if(this._statistics === undefined) {
      this._statistics = this.calculateStatistics(this.surveyData);
    }
    return this._statistics;
  }

  protected getRecords(data: Array<any>): Array<any> {
    const records: Array<any> = [];
    data.forEach(row => getNestedDataRows(row, this.dataPath).forEach(record => records.push(record)));
    return records;
  }

  protected calculateStatistics(data: Array<any>): ICalculationResult {
    const statistics = mathStatisticsCalculator(data, this);
    if(aggregationTypes.indexOf(this.aggregation) !== -1 && statistics.values.indexOf(this.displayValueName) === -1) {
      const value = calculateMeasure(this.getRecords(data), { type: this.aggregation, field: this.dataNames[0], percentile: this.aggregationOptions.percentile });
      statistics.values.push(this.displayValueName);
      statistics.data[0].push(toPrecision(value ?? 0) as any);
    }
    return statistics;
  }

  public getValues(): Array<any> {
    return this._statistics ? this._statistics.values : [];
  }
}

VisualizationManager.registerVisualizer("number", NumberModel, 200, "average");
VisualizationManager.registerVisualizer("rating", NumberModel, 200, "average");
VisualizationManager.registerVisualizer("expression", NumberModel, undefined, "average");
VisualizationManager.registerVisualizer("gauge", NumberModel, undefined, "average");
VisualizationManager.registerVisualizer("average", NumberModel, undefined, "average");