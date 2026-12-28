import { Question } from "survey-core";
import { ICalculationResult } from "./visualizerBase";
import { DocumentHelper } from "./utils/documentHelper";
import { INumericVisualizerOptions, NumberModel } from "./number";
import { aggregationTypes, getAggregationName } from "./aggregation";
import { MetricType, calculateMetric } from "./metric";
import { countAnswered } from "./sampleSize";
import { toPrecision } from "./utils";
import { IDateRange, endOfDay, startOfDay } from "./utils/calculationDateRanges";
import { CompareWith, getComparisonRange } from "./utils/comparisonRange";
import { VisualizationManager } from "./visualizationManager";
import { localization } from "./localizationManager";

import "./card.scss";

export interface ICardOptions extends INumericVisualizerOptions {
  // Replaces the summary specified by "aggregation"
  metric?: MetricType;
  // The answers that the "share" metric counts
  metricValues?: Array<any>;
  // Requires the dateFieldName option of the dashboard and a selected date range
  compareWith?: CompareWith;
  target?: number;
  showSparkline?: boolean;
  lowerIsBetter?: boolean;
}

export interface ICardChange {
  value: number;
  // undefined if the value hasn't changed
  isGood?: boolean;
  // The earlier period
  range: IDateRange;
}

const maxSparklineParts = 12;
const dayLength = 24 * 60 * 60 * 1000;

export class CardVisualizerWidget {
  private _renderedTarget: HTMLDivElement = undefined;

  constructor(private _model: CardVisualizer, private _data: ICalculationResult) {
  }

  public render(target: HTMLDivElement): void {
    this._renderedTarget = target;
    const value = this._data.data[0][this._data.values.indexOf(this._model.valueName || "value")];
    const element = DocumentHelper.createElement("div", "sa-visualizer-card");
    const cardContainer = DocumentHelper.createElement("div", "sa-visualizer-card-content");
    const textContent = value === null ? "\u2013" : this.formatValue(value);
    cardContainer.appendChild(DocumentHelper.createElement("div", "sa-visualizer-card-value", { textContent }));
    this.renderChange(cardContainer);
    this.renderSparkline(cardContainer);
    this.renderTarget(cardContainer, value);
    element.appendChild(cardContainer);
    target.appendChild(element);
  }

  private formatValue(value: number): string {
    return value + (this._model.metric === "share" ? "%" : "");
  }

  private renderChange(container: HTMLElement): void {
    const change = this._model.getChange();
    if(!change) return;
    const { value, isGood, range } = change;
    const element = DocumentHelper.createElement("div", "sa-visualizer-card-change");
    const valueElement = DocumentHelper.createElement("span", "sa-visualizer-card-change-value");
    let meaning = localization.getString("cardNoChange");
    if(value === 0) {
      valueElement.textContent = meaning;
    } else {
      element.classList.add("sa-visualizer-card-change--" + (isGood ? "good" : "bad"));
      meaning = localization.getString("card" + (value > 0 ? "Increase" : "Decrease") + (isGood ? "Good" : "Bad"));
      const arrow = DocumentHelper.createElement("span", "", { textContent: value > 0 ? "\u25B2" : "\u25BC" });
      arrow.setAttribute("role", "img");
      arrow.setAttribute("aria-label", meaning);
      const size = String(Math.abs(value));
      valueElement.appendChild(arrow);
      valueElement.append(" " + (this._model.metric === "share" ? localization.getString("cardPoints").replace("{0}", size) : size));
    }
    const isLastYear = this._model.cardOptions.compareWith === "samePeriodLastYear";
    const label = localization.getString(isLastYear ? "cardSamePeriodLastYear" : "cardPreviousPeriod");
    element.appendChild(valueElement);
    element.append(" ");
    element.appendChild(DocumentHelper.createElement("span", "", { textContent: label }));
    const dates = [range.start, range.end].map(date => new Date(date).toLocaleDateString()).join(" \u2013 ");
    DocumentHelper.setTooltip(element, meaning + " (" + dates + ")");
    container.appendChild(element);
  }

  private renderSparkline(container: HTMLElement): void {
    const values = this._model.getSparkline();
    if(values.length === 0) return;
    const width = 200;
    const height = 32;
    const padding = 3; // Leaves space for the line width and dots
    const numbers = values.filter(value => value !== null);
    const min = Math.min(...numbers);
    const max = Math.max(...numbers);
    const getX = (index: number) => padding + index / (values.length - 1) * (width - 2 * padding);
    const getY = (value: number) => max === min ? height / 2 : padding + (max - value) / (max - min) * (height - 2 * padding);

    // Lines between gaps
    const lines: Array<Array<[number, number]>> = [[]];
    values.forEach((value, index) => {
      if(value === null) {
        lines.push([]);
      } else {
        lines[lines.length - 1].push([getX(index), getY(value)]);
      }
    });

    const createSvgElement = (tagName: string, attributes: { [name: string]: any }) => {
      const element = document.createElementNS("http://www.w3.org/2000/svg", tagName);
      Object.keys(attributes).forEach(name => element.setAttribute(name, String(attributes[name])));
      return element;
    };
    const svg = createSvgElement("svg", { class: "sa-visualizer-card-sparkline", viewBox: `0 0 ${width} ${height}`, "aria-hidden": true });
    lines.forEach(points => {
      if(points.length === 1) {
        svg.appendChild(createSvgElement("circle", { cx: points[0][0], cy: points[0][1], r: 2 }));
      } else if(points.length > 1) {
        svg.appendChild(createSvgElement("polyline", { points: points.map(point => point.join(",")).join(" ") }));
      }
    });
    container.appendChild(svg);
  }

  private renderTarget(container: HTMLElement, value: number | null): void {
    const { target } = this._model.cardOptions;
    if(typeof target !== "number") return;
    const element = DocumentHelper.createElement("div", "sa-visualizer-card-target");
    const textContent = localization.getString("cardTarget").replace("{0}", this.formatValue(target));
    element.appendChild(DocumentHelper.createElement("span", "", { textContent }));
    const progress = this._model.getTargetProgress(value);
    if(progress !== undefined) {
      const bar = DocumentHelper.createElement("div", "sa-visualizer-card-target-bar");
      const barValue = DocumentHelper.createElement("div", "sa-visualizer-card-target-value");
      barValue.style.width = Math.round(progress * 100) + "%";
      bar.appendChild(barValue);
      element.appendChild(bar);
    }
    container.appendChild(element);
  }

  public dispose(): void {
    if(!!this._renderedTarget) {
      this._renderedTarget.innerHTML = "";
      this._renderedTarget = undefined;
    }
  }
}

export class CardAdapter {
  private _cardVisualizer: any;

  constructor(private model: CardVisualizer) {}

  public async create(element: HTMLElement) {
    const data = await this.model.getCalculatedValues();
    this._cardVisualizer = new CardVisualizerWidget(this.model, data as any);
    this._cardVisualizer.render(element);
    return this._cardVisualizer;
  }

  public destroy(node: HTMLElement): void {
    if(this._cardVisualizer && typeof this._cardVisualizer.dispose === "function") {
      this._cardVisualizer.dispose();
    }
    this._cardVisualizer = undefined;
  }
}

export class CardVisualizer extends NumberModel {
  public precision = 2;
  private _cardAdapter: CardAdapter;

  constructor(
    question: Question,
    data: Array<{ [index: string]: any }>,
    options?: Object,
    type?: string
  ) {
    super(question, data, options, type || "card");
    this._cardAdapter = new CardAdapter(this);
    this._chartAdapter = undefined;
    if(this.metric) {
      this.unregisterToolbarItem("changeAggregation");
    }
  }

  public get cardOptions(): Partial<ICardOptions> {
    return this.aggregationOptions as Partial<ICardOptions>;
  }

  public get metric(): MetricType | undefined {
    return this.cardOptions.metric;
  }

  public get valueName(): string {
    return this.metric || this.displayValueName;
  }

  // Returns null if nobody answered
  private getValue(data: Array<any>): number | null {
    if(this.metric) {
      const answers = this.getRecords(data).map(record => record?.[this.dataNames[0]]);
      const value = calculateMetric(answers, this.metric, this.cardOptions.metricValues);
      return value === null ? null : toPrecision(value, this.precision);
    }
    const count = this.valueName === "count" ? data.length : countAnswered(data, this.dataNames, this.dataPath);
    if(count === 0) return null;
    const statistics = this.calculateStatistics(data);
    return statistics.data[0][statistics.values.indexOf(this.valueName)];
  }

  protected calculateStatistics(data: Array<any>): ICalculationResult {
    const statistics = super.calculateStatistics(data);
    if(this.metric) {
      statistics.values.push(this.metric);
      statistics.data[0].push(this.getValue(data));
    }
    return statistics;
  }

  public convertFromExternalData(externalData: any): ICalculationResult {
    if(this.metric && (externalData.values || []).indexOf(this.metric) === -1) {
      throw new Error("The server didn't return the \"" + this.metric + "\" value");
    }
    return super.convertFromExternalData(externalData);
  }

  public getChange(): ICardChange | undefined {
    const { compareWith, lowerIsBetter } = this.cardOptions;
    if(!compareWith || this.dataProvider.dataFn) return undefined;
    const range = getComparisonRange(this.dataProvider.dateRange, compareWith, this.dataProvider.dateFilter?.period);
    if(!range) return undefined;
    const current = this.getValue(this.surveyData);
    const previous = this.getValue(this.dataProvider.getDataForRange(range));
    if(current === null || previous === null) return undefined;
    const value = toPrecision(current - previous, this.precision);
    return { value, isGood: value === 0 ? undefined : (value > 0) !== !!lowerIsBetter, range };
  }

  // A range without a start or an end continues to the first or last response
  private getSparklineRange(): IDateRange | undefined {
    const range = this.dataProvider.dateRange;
    if(!range) return undefined;
    const field = this.dataProvider.dateFilter.field;
    const dates = this.surveyData.map(({ [field]: date }) => typeof date === "number" ? date : Date.parse(date)).filter(date => !isNaN(date));
    if(dates.length === 0) return undefined;
    return {
      start: range.start ?? startOfDay(new Date(dates.reduce((min, date) => Math.min(min, date)))).getTime(),
      end: range.end ?? endOfDay(new Date(dates.reduce((max, date) => Math.max(max, date)))).getTime()
    };
  }

  // Returns values for equal parts of the date range, and null for parts without answers
  public getSparkline(): Array<number | null> {
    if(!this.cardOptions.showSparkline || this.dataProvider.dataFn) return [];
    const range = this.getSparklineRange();
    if(!range) return [];
    const length = range.end - range.start;
    const count = Math.min(maxSparklineParts, Math.max(1, Math.round(length / dayLength)));
    const getBoundary = (index: number) => range.start + length * index / count;
    const values = Array.from({ length: count }, (_, i) =>
      this.getValue(this.dataProvider.getDataForRange({ start: getBoundary(i), end: getBoundary(i + 1) }))
    );
    return values.filter(value => value !== null).length > 1 ? values : [];
  }

  // Returns a number from 0 to 1
  public getTargetProgress(value: number | null): number | undefined {
    const { target, lowerIsBetter } = this.cardOptions;
    if(!(target > 0) || typeof value !== "number") return undefined;
    if(lowerIsBetter) return value <= target ? 1 : target / value;
    return Math.min(Math.max(value / target, 0), 1);
  }

  protected getSummaryName(): string {
    if(this.metric) return "";
    const isKnown = aggregationTypes.indexOf(this.aggregation) !== -1;
    return this.aggregationOptions.showAggregationName && isKnown ? getAggregationName(this.aggregation, this.aggregationOptions) : "";
  }

  protected destroyContent(container: HTMLElement) {
    this._cardAdapter.destroy(container);
    super.destroyContent(container);
  }

  protected async renderContentAsync(container: HTMLElement) {
    const node: HTMLElement = DocumentHelper.createElement("div");
    container.appendChild(node);
    await this._cardAdapter.create(node);
    container.innerHTML = "";
    container.appendChild(node);
    return container;
  }

  destroy() {
    this._cardAdapter.destroy(this.contentContainer);
    super.destroy();
  }
}

export class ResponseCountVisualizer extends CardVisualizer {
  constructor(
    question: Question,
    data: Array<{ [index: string]: any }>,
    options?: Object,
    type?: string
  ) {
    super(question, data, options, type || "responsecount");
    this.displayValueName = "count";
    this.unregisterToolbarItem("changeAggregation");
  }

  public get metric(): MetricType | undefined {
    return undefined;
  }

  protected get supportsSampleSize(): boolean {
    return false;
  }

  protected getSummaryName(): string {
    return "";
  }

  protected getTitle(question: Question): string {
    const explicit = super.getTitle(question);
    return explicit || localization.getString("totalResponses");
  }
}

VisualizationManager.registerVisualizer("card", CardVisualizer, undefined, "card");
VisualizationManager.registerVisualizer("responsecount", ResponseCountVisualizer, undefined, "responsecount");
