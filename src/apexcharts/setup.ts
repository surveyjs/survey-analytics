import { Event } from "survey-core";
import { dataListFormatter, SelectBase } from "../selectBase";
import { IAnswersData, VisualizerBase } from "../visualizerBase";
import { DataHelper } from "../utils";
import { NumberModel } from "../number";
import { DashboardTheme } from "../theme";
import { isAllZeros, reverseAll, formatLargeNumber } from "../utils/utils";
import { localization } from "../localizationManager";
import { getGaugeScale } from "../aggregation";

import "./styles.scss";

export interface ApexChartsOptions {
  series: Array<any>;
  chart: any;
  labels: Array<string>;
  colors: Array<string>;
  plotOptions: any;
  dataLabels?: any;
  legend?: any;
  tooltip?: any;
  hasSeries?: boolean;
  xaxis?: any;
  yaxis?: any;
  grid?: any;
  title?: any;
  noData?: any;
  fill?: any;
  responsive?: Array<any>;
}

export class ApexChartsSetup {
  public static imageExportFormat = "png";

  static defaultChartHeight = 450;
  static defaultBarGap = DashboardTheme.barGap;

  static defaultToolbarConfig = {
    show: true,
    tools: {
      download: true,
      selection: true,
      zoom: true,
      zoomin: true,
      zoomout: true,
      pan: true,
      reset: true
    }
  };

  static defaultDataLabelsConfig(theme: DashboardTheme) {
    const insideLabelFont = theme.insideLabelFont;
    return {
      enabled: true,
      style: {
        colors: [insideLabelFont.color],
        fontSize: insideLabelFont.size,
        fontFamily: insideLabelFont.family,
        fontWeight: insideLabelFont.weight,
      }
    };
  }

  static dataLabelFitPadding = 4;
  static measureCtx: CanvasRenderingContext2D | null | undefined;

  static defaultBarPlotDataLabelsConfig() {
    return {
      position: "center",
      hideOverflowingLabels: true,
    };
  }

  static getLabelMeasureContext(): CanvasRenderingContext2D | null {
    if(ApexChartsSetup.measureCtx !== undefined) {
      return ApexChartsSetup.measureCtx;
    }
    if(typeof document === "undefined") {
      ApexChartsSetup.measureCtx = null;
      return null;
    }
    ApexChartsSetup.measureCtx = document.createElement("canvas").getContext("2d");
    return ApexChartsSetup.measureCtx;
  }

  static doesLabelFitInBar(val: number, opts: any, labelText: any): boolean {
    if(val === 0 || val == null) {
      return false;
    }
    const w = opts?.w;
    const globals = w?.globals;
    if(!globals || !globals.gridWidth || !globals.gridHeight) {
      return true;
    }

    const isHorizontal = !!w.config?.plotOptions?.bar?.horizontal;
    const isStacked = !!w.config?.chart?.stacked;
    const seriesCount = Math.max(w.config?.series?.length || 1, 1);
    const categoryCount = Math.max(globals.labels?.length || w.config?.xaxis?.categories?.length || 1, 1);
    const maxY = globals.maxY || 0;
    const ratio = maxY ? Math.abs(Number(val)) / maxY : 0;

    let barWidth: number;
    let barHeight: number;
    if(isHorizontal) {
      barWidth = globals.gridWidth * ratio;
      const categorySize = globals.gridHeight / categoryCount;
      const thickness = isStacked ? categorySize : categorySize / seriesCount;
      const barHeightPercent = parseFloat(w.config?.plotOptions?.bar?.barHeight) / 100;
      barHeight = thickness * (isNaN(barHeightPercent) ? 0.7 : barHeightPercent);
    } else {
      barHeight = globals.gridHeight * ratio;
      const categorySize = globals.gridWidth / categoryCount;
      const thickness = isStacked ? categorySize : categorySize / seriesCount;
      const columnWidthPercent = parseFloat(w.config?.plotOptions?.bar?.columnWidth) / 100;
      barWidth = thickness * (isNaN(columnWidthPercent) ? 0.7 : columnWidthPercent);
    }

    const lines = Array.isArray(labelText) ? labelText.map(String) : String(labelText ?? "").split("\n");
    const fontSize = parseFloat(w.config?.dataLabels?.style?.fontSize) || 14;
    const padding = ApexChartsSetup.dataLabelFitPadding * 2;
    const ctx = ApexChartsSetup.getLabelMeasureContext();
    let textWidth = 0;
    if(ctx && typeof ctx.measureText === "function") {
      const fontFamily = w.config?.dataLabels?.style?.fontFamily || "sans-serif";
      const fontWeight = w.config?.dataLabels?.style?.fontWeight || "normal";
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      for(const line of lines) {
        textWidth = Math.max(textWidth, ctx.measureText(line).width);
      }
    }
    const approxWidth = Math.max(...lines.map((line: string) => line.length), 0) * fontSize * 0.6;
    textWidth = Math.max(textWidth, approxWidth);
    const textHeight = lines.length * fontSize * 1.2;

    return textWidth + padding <= barWidth && textHeight + padding <= barHeight;
  }

  static wrapBarDataLabelFormatter(formatter: (val: any, opts: any) => any) {
    return function(val: any, opts: any) {
      const text = formatter(val, opts);
      if(!ApexChartsSetup.doesLabelFitInBar(Number(val), opts, text)) {
        return "";
      }
      return text;
    };
  }

  static createBarDataLabelsConfig(theme: DashboardTheme, formatter?: (val: any, opts: any) => any) {
    return {
      ...ApexChartsSetup.defaultDataLabelsConfig(theme),
      formatter: ApexChartsSetup.wrapBarDataLabelFormatter(formatter || function(val: any) { return val; }),
    };
  }

  static defaultTooltipConfig(theme: DashboardTheme) {
    const font = theme.tooltipFont;

    return {
      enabled: true,
      fillSeriesColor: false,
      style: {
        fontSize: font.size,
        fontFamily: font.family,
      },
      marker: {
        show: false,
      },
      x: {
        formatter: () => "",
      },
      y: {
        formatter: function(val: number) {
          return val.toString();
        },
        title: {
          formatter: () => "",
        },
      }
    };
  }

  static defaultLegendConfig(model: SelectBase) {
    const font = model.theme.legendLabelFont;

    return {
      position: model.legendPosition,
      horizontalAlign: "left",
      verticalAlign: "top",
      fontSize: font.size,
      fontFamily: font.family,
      fontWeight: font.weight,
      labels: {
        colors: font.color
      },
      markers: {
        size: 10,
        strokeWidth: 1,
        shape: "square",
      // customHTML: function() {
      //   return '<span class="sa-legend-item-marker"><i class="sa-legend-item-text"></i></span>';
      // }
      },
    };
  }

  static defaultAxisZerolineConfig(theme: DashboardTheme) {
    return {
      show: false,
      color: theme.axisGridColor,
    };
  }

  static defaultGridConfig(theme: DashboardTheme) {
    return {
      borderColor: theme.axisGridColor,
      strokeDashArray: 4,
      position: "back",
      xaxis: {
        lines: {
          show: false,
        }
      },
      yaxis: {
        lines: {
          show: false,
        }
      }
    };
  }

  static defaultAxisTitleFont(theme: DashboardTheme) {
    const font = theme.axisTitleFont;
    return {
      colors: font.color,
      fontSize: font.size,
      fontFamily: font.family,
      fontWeight: font.weight,
    };
  }

  static defaultAxisLabelFont(theme: DashboardTheme) {
    const font = theme.axisLabelFont;
    return {
      colors: font.color,
      fontSize: font.size,
      fontFamily: font.family,
      fontWeight: font.weight,
    };
  }

  static defaultAxisConfig(theme: DashboardTheme) {
    return {
      title: {
        style: {
          ...ApexChartsSetup.defaultAxisTitleFont(theme),
        },
      },
      min: 0,
      labels: {
        trim: true,
        hideOverlappingLabels: false,
        style: {
          ...ApexChartsSetup.defaultAxisLabelFont(theme)
        },
      },
    };
  }

  static defaultGaugeValueFont(theme: DashboardTheme) {
    const font = theme.gaugeValueFont;
    return {
      colors: font.color,
      fontSize: font.size,
      fontFamily: font.family,
      fontWeight: font.weight,
    };
  }

  static defaultGaugeTickFont(theme: DashboardTheme) {
    const font = theme.gaugeTickFont;
    return {
      colors: font.color,
      fontSize: font.size,
      fontFamily: font.family,
      fontWeight: font.weight,
    };
  }

  static defaultNoDataConfig(theme: DashboardTheme) {
    const font = theme.noDataFont;
    return {
      text: localization.getString("noData"),
      align: "center",
      verticalAlign: "middle",
      offsetX: 0,
      offsetY: 0,
      style: {
        color: font.color,
        fontSize: font.size,
        fontFamily: font.family
      }
    };
  }

  static defaultStrokeConfig = {
    width: 2,
    curve: "smooth"
  };

  static defaultFillConfig = {
    type: "solid",
    opacity: 0.8
  };

  static defaultResponsive = {
    breakpoint: 600,
    options: {
      legend: {
        position: "bottom"
      }
    }
  };

  /**
   * Fires when end user clicks on the 'save as image' button.
   * @since 3.0.0
   */
  public static onImageSaving = new Event<
    (sender: VisualizerBase, options: any) => any,
    VisualizerBase,
    any
  >();

  /**
   * Fires before chart will be created. User can change series, chart options and config of the chart.
   * Options is an object with the following fields: series, chart, xaxis, yaxis, labels, colors, plotOptions, dataLabels, legend, tooltip, grid and hasSeries.
   * @since 3.0.0
   */
  public static onChartCreating = new Event<
    (sender: VisualizerBase, options: any) => any,
    VisualizerBase,
    any
  >();

  static setups: { [type: string]: (model: VisualizerBase, answersData: IAnswersData) => ApexChartsOptions } = {
    bar: ApexChartsSetup.setupBar,
    vbar: ApexChartsSetup.setupVBar,
    line: ApexChartsSetup.setupLine,
    stackedbar: ApexChartsSetup.setupStackedBar,
    doughnut: ApexChartsSetup.setupPie,
    pie: ApexChartsSetup.setupPie,
    scatter: ApexChartsSetup.setupScatter,
    gauge: ApexChartsSetup.setupGauge,
    bullet: ApexChartsSetup.setupBullet,
    radar: ApexChartsSetup.setupRadar,
    histogram: ApexChartsSetup.setupBar,
    vhistogram: ApexChartsSetup.setupVBar,
    stackedhistogram: ApexChartsSetup.setupStackedBar,
  };

  static setup(charType: string, model: VisualizerBase, answersData: IAnswersData): ApexChartsOptions {
    return this.setups[charType](model, answersData);
  }

  static setupPie(model: SelectBase, answersData: IAnswersData): ApexChartsOptions {
    let {
      datasets,
      labels,
      colors,
      texts,
      seriesLabels,
    } = answersData;

    const hasSeries = seriesLabels.length > 1 || model.dataType === "matrix";

    // Prepare data series
    let series: Array<any> = [];
    let chartCount = 1;

    if(hasSeries) {
      // For matrix questions or multiple series
      datasets.forEach((dataset: Array<number>, index: number) => {
        if(!isAllZeros(dataset)) {
          chartCount += 1;
          series.push({
            series: dataset,
            labels: labels,
            title: seriesLabels[index]
          });
        }
      });
    } else {
      // For simple questions
      if(!isAllZeros(datasets[0])) {
        series = datasets[0];
      }
    }

    const diameter = labels.length < 10 ? labels.length * 50 + 100 : 550;

    // Chart settings
    const chart: any = {
      type: model.chartType === "doughnut" ? "donut" : "pie",
      height: diameter,
      toolbar: { ...ApexChartsSetup.defaultToolbarConfig },
      background: "transparent"
    };

    // Data label settings
    const dataLabels: any = {
      ...ApexChartsSetup.defaultDataLabelsConfig(model.theme),
      formatter: function(val: number, opts: any) {
        const name = opts.w.globals.labels[opts.seriesIndex];
        const text = name.length > 15 ? name.substring(0, 15) + "..." : name;
        return [text, val.toFixed(model.percentagePrecision) + "%"];
      },
    };

    // Chart options settings
    const plotOptions: any = {
      pie: {
        donut: {
          size: model.chartType === "doughnut" ? "40%" : "0%",
        },
        customScale: 1,
        offsetX: 0,
        offsetY: 0,
        startAngle: 0,
        endAngle: 360,
        expandOnClick: true,
        dataLabels: {
          offset: model.chartType === "doughnut" ? -10 : -25,
        }
      }
    };

    // Tooltip settings
    const tooltip: any = ApexChartsSetup.defaultTooltipConfig(model.theme);
    tooltip.y.title.formatter = (seriesName, opts: any) => {
      const val = opts.w.globals.seriesPercent[opts.seriesIndex][0];
      return [seriesName, val.toFixed(model.percentagePrecision) + "%"];
    };

    const legend = {
      show: false,
    };

    const options: ApexChartsOptions = {
      series,
      chart,
      labels: hasSeries ? seriesLabels : labels,
      colors,
      plotOptions,
      dataLabels,
      legend,
      noData: ApexChartsSetup.defaultNoDataConfig(model.theme),
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
      tooltip,
      hasSeries
    };

    if(hasSeries) {
      options.title = {
        align: "center",
        style: {
          ...ApexChartsSetup.defaultAxisLabelFont(model.theme),
        },
      };
    }

    return options;
  }

  static setupBar(model: SelectBase, answersData: IAnswersData): ApexChartsOptions {
    let {
      datasets,
      labels,
      colors,
      texts,
      seriesLabels,
      valuesTitle,
    } = answersData;

    const hasSeries = seriesLabels.length > 1 || model.dataType === "matrix";
    const isHistogram = model.type === "histogram";

    if(!isHistogram) {
      const reversedAnswersData = reverseAll(labels, seriesLabels, colors, hasSeries, texts, datasets);
      labels = reversedAnswersData.labels;
      texts = reversedAnswersData.texts;
      datasets = reversedAnswersData.datasets;
    }

    // Prepare data series
    let series: Array<any> = [];

    if(hasSeries) {
      // For matrix questions or multiple series
      datasets.forEach((dataset: Array<number>, index: number) => {
        series.push({
          name: seriesLabels[index],
          data: dataset
        });
      });
    } else {
      // For simple questions
      series.push({
        name: "Values",
        data: datasets[0]
      });
    }

    let lineHeight = 30;
    let margin = 35;
    let height = (labels.length) * lineHeight + 2 * margin;
    if(hasSeries && (model.legendPosition === "top" || model.legendPosition === "bottom")) {
      height += (labels.length * seriesLabels.length) * lineHeight;
    } else if(hasSeries) {
      height = (labels.length * seriesLabels.length) * lineHeight + 2 * margin;
    }

    // Chart settings
    const chart: any = {
      type: "bar",
      height: height,
      toolbar: { ...ApexChartsSetup.defaultToolbarConfig },
      background: "transparent"
    };

    // Axis settings
    const xaxis: any = {
      ...ApexChartsSetup.defaultAxisConfig(model.theme),
      categories: labels,
      axisBorder: {
        show: false,
      },
      labels: {
        ...ApexChartsSetup.defaultAxisConfig(model.theme).labels,
        formatter: function(val: number) { return formatLargeNumber(Number(val)); }
      },
    };

    if(valuesTitle) xaxis.title.text = valuesTitle;

    const yaxis: any = {
      ...ApexChartsSetup.defaultAxisConfig(model.theme),
      axisBorder: { ...ApexChartsSetup.defaultAxisZerolineConfig(model.theme) },
    };

    const grid = {
      ...ApexChartsSetup.defaultGridConfig(model.theme),
      xaxis: {
        lines: {
          show: true
        }
      },
    };

    // Legend settings
    const legend: any = {
      ...ApexChartsSetup.defaultLegendConfig(model),
      show: hasSeries,
    };

    // Data label settings
    const dataLabels: any = ApexChartsSetup.createBarDataLabelsConfig(model.theme, function(val, opts) {
      return dataListFormatter(model, texts[opts.seriesIndex][opts.dataPointIndex], formatLargeNumber(Number(val)));
    });

    // Chart options settings
    const plotOptions: any = {
      bar: {
        horizontal: true,
        distributed: !isHistogram && !hasSeries,
        barHeight: isHistogram ? "100%" : (1 - ApexChartsSetup.defaultBarGap) * 100 + "%",
        dataLabels: ApexChartsSetup.defaultBarPlotDataLabelsConfig(),
      }
    };

    // Tooltip settings
    const tooltip: any = ApexChartsSetup.defaultTooltipConfig(model.theme);

    // RTL language handling
    if(["ar", "fa"].indexOf(localization.currentLocale) !== -1) {
      chart.direction = "rtl";
    }

    return {
      series,
      chart,
      labels,
      colors,
      plotOptions,
      dataLabels,
      legend,
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
      tooltip,
      hasSeries,
      grid,
      xaxis,
      yaxis
    };
  }

  static setupVBar(model: SelectBase, answersData: IAnswersData): ApexChartsOptions {
    let {
      datasets,
      labels,
      colors,
      texts,
      seriesLabels,
      valuesTitle,
    } = answersData;

    const hasSeries = seriesLabels.length > 1 || model.dataType === "matrix";
    const isHistogram = model.type === "histogram";

    if(!isHistogram && model.type !== "pivot") {
      ({ labels, seriesLabels, colors, texts, datasets } = reverseAll(labels, seriesLabels, colors, hasSeries, texts, datasets));
    }

    // Prepare data series
    let series: Array<any> = [];

    if(hasSeries) {
      // For matrix questions or multiple series
      datasets.forEach((dataset: Array<number>, index: number) => {
        series.push({
          name: seriesLabels[index],
          data: dataset
        });
      });
    } else {
      // For simple questions
      series.push({
        name: "Values",
        data: datasets[0]
      });
    }

    // Chart settings
    const chart: any = {
      type: "bar",
      height: ApexChartsSetup.defaultChartHeight,
      toolbar: { ...ApexChartsSetup.defaultToolbarConfig },
      background: "transparent"
    };

    // Axis settings
    const xaxis: any = {
      ...ApexChartsSetup.defaultAxisConfig(model.theme),
      categories: labels,
      axisBorder: { ...ApexChartsSetup.defaultAxisZerolineConfig(model.theme) },
    };

    const yaxis: any = model.getYAxisInfo().map(info => {
      const setting: any = Object.assign(ApexChartsSetup.defaultAxisConfig(model.theme), info);
      if(valuesTitle && !setting.title.text) setting.title = { text: valuesTitle };
      setting.title.style = {
        ...ApexChartsSetup.defaultAxisTitleFont(model.theme),
      };
      setting.labels = {
        ...setting.labels,
        formatter: function(val: number) { return formatLargeNumber(Number(val)); }
      };
      return setting;
    });

    const grid = {
      ...ApexChartsSetup.defaultGridConfig(model.theme),
      yaxis: {
        lines: {
          show: true
        }
      }
    };

    // Legend settings
    const legend: any = {
      ...ApexChartsSetup.defaultLegendConfig(model),
      show: hasSeries,
    };

    // Data label settings
    const dataLabels: any = ApexChartsSetup.createBarDataLabelsConfig(model.theme, function(val, opts) {
      return dataListFormatter(model, texts[opts.seriesIndex][opts.dataPointIndex], formatLargeNumber(Number(val)));
    });

    // Chart options settings
    const plotOptions: any = {
      bar: {
        horizontal: false,
        distributed: !isHistogram && !hasSeries,
        columnWidth: isHistogram ? "100%" : (1 - ApexChartsSetup.defaultBarGap) * 100 + "%",
        dataLabels: ApexChartsSetup.defaultBarPlotDataLabelsConfig(),
      }
    };

    // Tooltip settings
    const tooltip: any = ApexChartsSetup.defaultTooltipConfig(model.theme);

    // RTL language handling
    if(["ar", "fa"].indexOf(localization.currentLocale) !== -1) {
      chart.direction = "rtl";
    }

    return {
      series,
      chart,
      labels,
      colors,
      plotOptions,
      dataLabels,
      legend,
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
      tooltip,
      hasSeries,
      grid,
      xaxis,
      yaxis
    };
  }

  static setupLine(model: SelectBase, answersData: IAnswersData): ApexChartsOptions {
    let {
      datasets,
      labels,
      colors,
      texts,
      seriesLabels,
      valuesTitle,
    } = answersData;

    const hasSeries = seriesLabels.length > 1 || model.dataType === "matrix";

    // Prepare data series
    let series: Array<any> = [];

    if(hasSeries) {
      // For matrix questions or multiple series
      datasets.forEach((dataset: Array<number>, index: number) => {
        series.push({
          name: seriesLabels[index],
          data: dataset
        });
      });
    } else {
      // For simple questions
      series.push({
        name: "Values",
        data: datasets[0]
      });
    }

    // Chart settings
    const chart: any = {
      type: "line",
      height: ApexChartsSetup.defaultChartHeight,
      toolbar: { ...ApexChartsSetup.defaultToolbarConfig },
      background: "transparent"
    };

    // Axis settings
    const xaxis: any = {
      axisBorder: { ...ApexChartsSetup.defaultAxisZerolineConfig(model.theme) },
      categories: labels,
      labels: {
        style: {
          ...ApexChartsSetup.defaultAxisLabelFont(model.theme)
        }
      }
    };

    const yaxis: any = model.getYAxisInfo().map(info => {
      const setting: any = Object.assign(ApexChartsSetup.defaultAxisConfig(model.theme), info);
      if(valuesTitle && !setting.title.text) setting.title = { text: valuesTitle };
      setting.title.style = {
        ...ApexChartsSetup.defaultAxisTitleFont(model.theme),
      };
      setting.labels = {
        ...setting.labels,
        formatter: function(val: number) { return formatLargeNumber(Number(val)); }
      };
      return setting;
    });

    // Legend settings
    const legend: any = {
      ...ApexChartsSetup.defaultLegendConfig(model),
      show: hasSeries,
    };

    // Data label settings
    const dataLabels: any = {
      enabled: false
    };

    // Chart options settings
    const plotOptions: any = {
      line: {
        curve: "smooth"
      }
    };

    // Tooltip settings
    const tooltip: any = ApexChartsSetup.defaultTooltipConfig(model.theme);

    // RTL language handling
    if(["ar", "fa"].indexOf(localization.currentLocale) !== -1) {
      chart.direction = "rtl";
    }

    return {
      series,
      chart,
      labels,
      colors,
      plotOptions,
      dataLabels,
      legend,
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
      tooltip,
      hasSeries,
      xaxis,
      yaxis
    };
  }

  static setupStackedBar(model: SelectBase, answersData: IAnswersData): ApexChartsOptions {
    let {
      datasets,
      labels,
      colors,
      texts,
      seriesLabels,
      valuesTitle,
    } = answersData;

    const hasSeries = seriesLabels.length > 1 || model.dataType === "matrix";

    const reversedAnswersData = reverseAll(labels, seriesLabels, colors, hasSeries, texts, datasets);
    labels = reversedAnswersData.labels;
    datasets = reversedAnswersData.datasets;

    // Prepare data series
    let series: Array<any> = [];

    if(hasSeries) {
      // For matrix questions or multiple series
      datasets.forEach((dataset: Array<number>, index: number) => {
        series.push({
          name: seriesLabels[index],
          data: dataset
        });
      });
    } else {
      // For simple questions
      series.push({
        name: "Values",
        data: datasets[0]
      });
    }

    let lineHeight = 30;
    let margin = 35;
    let height = labels.length * lineHeight + 2 * margin;
    if(hasSeries && (model.legendPosition === "top" || model.legendPosition === "bottom")) {
      height += labels.length * lineHeight;
    }

    // Chart settings
    const chart: any = {
      type: "bar",
      stacked: true,
      height: height,
      toolbar: { ...ApexChartsSetup.defaultToolbarConfig },
      background: "transparent"
    };

    // Axis settings
    const maxValue = Math.max(...series[0].data.map((_, index) =>
      series.reduce((sum, s) => sum + s.data[index], 0)
    ));
    const xaxis: any = {
      ...ApexChartsSetup.defaultAxisConfig(model.theme),
      categories: labels,
      max: Math.ceil(maxValue),
      axisBorder: { ...ApexChartsSetup.defaultAxisZerolineConfig(model.theme) },
      labels: {
        ...ApexChartsSetup.defaultAxisConfig(model.theme).labels,
        formatter: function(val: number) { return formatLargeNumber(Number(val)); }
      },
    };

    if(valuesTitle) xaxis.title.text = valuesTitle;

    const yaxis: any = {
      ...ApexChartsSetup.defaultAxisConfig(model.theme)
    };

    const grid = {
      ...ApexChartsSetup.defaultGridConfig(model.theme),
      xaxis: {
        lines: {
          show: true
        }
      },
    };

    // Legend settings
    const legend: any = {
      ...ApexChartsSetup.defaultLegendConfig(model),
      show: hasSeries,
    };

    // Data label settings
    const dataLabels: any = ApexChartsSetup.createBarDataLabelsConfig(model.theme);

    // Chart options settings
    const plotOptions: any = {
      bar: {
        horizontal: true,
        barHeight: (1 - ApexChartsSetup.defaultBarGap) * 100 + "%",
        dataLabels: ApexChartsSetup.defaultBarPlotDataLabelsConfig(),
      }
    };

    // Tooltip settings
    const tooltip: any = ApexChartsSetup.defaultTooltipConfig(model.theme);

    // RTL language handling
    if(["ar", "fa"].indexOf(localization.currentLocale) !== -1) {
      chart.direction = "rtl";
    }

    return {
      series,
      chart,
      labels,
      colors,
      plotOptions,
      dataLabels,
      legend,
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
      tooltip,
      hasSeries,
      grid,
      xaxis,
      yaxis
    };
  }

  static setupScatter(model: SelectBase, answersData: IAnswersData): ApexChartsOptions {
    let {
      datasets,
      labels,
      colors,
      texts,
      seriesLabels,
    } = answersData;

    const hasSeries = seriesLabels.length > 1 || model.dataType === "matrix";

    // Prepare data series
    let series: Array<any> = [];

    if(hasSeries) {
      // For matrix questions or multiple series
      datasets.forEach((dataset: Array<number>, index: number) => {
        const scatterData = dataset.map((value: number, valueIndex: number) => ({
          x: valueIndex,
          y: value
        }));
        series.push({
          name: seriesLabels[index],
          data: scatterData
        });
      });
    } else {
      // For simple questions
      const scatterData = datasets[0].map((value: number, index: number) => ({
        x: index,
        y: value
      }));
      series.push({
        name: "Values",
        data: scatterData
      });
    }

    // Chart settings
    const chart: any = {
      type: "scatter",
      height: ApexChartsSetup.defaultChartHeight,
      toolbar: { ...ApexChartsSetup.defaultToolbarConfig },
      background: "transparent"
    };

    // Axis settings
    const xaxis: any = {
      categories: labels,
      axisBorder: { ...ApexChartsSetup.defaultAxisZerolineConfig(model.theme) },
      labels: {
        style: {
          ...ApexChartsSetup.defaultAxisLabelFont(model.theme)
        }
      }
    };

    const yaxis: any = {
      ...ApexChartsSetup.defaultAxisConfig(model.theme)
    };

    // Legend settings
    const legend: any = {
      ...ApexChartsSetup.defaultLegendConfig(model),
      show: hasSeries,
    };

    // Data label settings
    const dataLabels: any = {
      enabled: false
    };

    // Chart options settings
    const plotOptions: any = {
      scatter: {
        size: 6
      }
    };

    // Tooltip settings
    const tooltip: any = ApexChartsSetup.defaultTooltipConfig(model.theme);

    // RTL language handling
    if(["ar", "fa"].indexOf(localization.currentLocale) !== -1) {
      chart.direction = "rtl";
    }

    return {
      series,
      chart,
      labels,
      colors,
      plotOptions,
      dataLabels,
      legend,
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
      tooltip,
      hasSeries,
      xaxis,
      yaxis
    };
  }

  static setupGauge(model: NumberModel, answersData: IAnswersData): ApexChartsOptions {
    let value = answersData.datasets[0][answersData.values.indexOf(model.displayValueName || "value")];
    let minValue = answersData.datasets[0][answersData.values.indexOf("min")] || 0;
    let maxValue = answersData.datasets[0][answersData.values.indexOf("max")] || value * 1.25;

    if(model.dataType === "rating") {
      const rateValues = model.question.visibleRateValues;
      maxValue = rateValues[rateValues.length - 1].value;
      minValue = rateValues[0].value;
    }
    [minValue, maxValue] = getGaugeScale(model.displayValueName, value, minValue, maxValue);

    if(NumberModel.showAsPercentage) {
      value = DataHelper.toPercentage(value, maxValue);
      minValue = DataHelper.toPercentage(minValue, maxValue);
      maxValue = DataHelper.toPercentage(maxValue, maxValue);
    }

    const chart = {
      type: "radialBar",
      height: ApexChartsSetup.defaultChartHeight,
      background: "transparent",
      toolbar: {
        show: false
      }
    };

    const plotOptions = {
      radialBar: {
        startAngle: -90,
        endAngle: 90,
        track: {
          background: model.theme.gaugeBackground,
          strokeWidth: "97%",
        },
        dataLabels: {
          name: {
            show: false,
          },
          value: {
            ...ApexChartsSetup.defaultGaugeValueFont(model.theme),
            show: true,
            offsetY: -10,
            formatter: function (val) {
              return isNaN(value) ? "_" : value.toString();
            }
          }
        }
      }
    };

    const percent = ((value - minValue) / (maxValue - minValue)) * 100;

    const yaxis = {
      min: minValue,
      max: maxValue,
      labels: {
        formatter: (val) => {
          const realValue = minValue + (val / 100) * (maxValue - minValue);
          return realValue.toFixed(1);
        }
      }
    };

    const grid = {
      padding: {
        top: 0,
        right: 0,
        bottom: isNaN(value) ? 0 : -80,
        left: 0
      }
    };

    const series = [percent];
    const labels = [model.name];
    const colors = [model.theme.gaugeBarColor];

    return {
      series,
      chart,
      labels,
      colors,
      plotOptions,
      yaxis,
      grid,
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
      // dataLabels,
    };
  }

  static setupBullet(model: NumberModel, answersData: IAnswersData): ApexChartsOptions {
    let value = answersData.datasets[0][answersData.values.indexOf(model.displayValueName || "value")];
    let minValue = answersData.datasets[0][answersData.values.indexOf("min")] || 0;
    let maxValue = answersData.datasets[0][answersData.values.indexOf("max")] || value * 1.25;

    if(model.dataType === "rating") {
      const rateValues = model.question.visibleRateValues;
      maxValue = rateValues[rateValues.length - 1].value;
      minValue = rateValues[0].value;
    }
    [minValue, maxValue] = getGaugeScale(model.displayValueName, value, minValue, maxValue);

    if(NumberModel.showAsPercentage) {
      value = DataHelper.toPercentage(value, maxValue);
      minValue = DataHelper.toPercentage(minValue, maxValue);
      maxValue = DataHelper.toPercentage(maxValue, maxValue);
    }

    const chart = {
      type: "bar",
      height: 100,
      background: "transparent",
      toolbar: {
        show: false
      }
    };
    const plotOptions = {
      bar: {
        horizontal: true,
      }
    };
    const dataLabels = {
      enabled: false
    };

    const xaxis = {
      min: minValue,
      max: maxValue,
      style: ApexChartsSetup.defaultGaugeTickFont(model.theme),
      axisBorder: {
        color: model.theme.gaugeBackground,
      },
    };

    const yaxis = {
      axisBorder: {
        color: model.theme.gaugeBackground,
      },
      labels: {
        offsetY: 10,
        style: ApexChartsSetup.defaultGaugeValueFont(model.theme)
      }
    };

    // Tooltip settings
    const tooltip: any = { enabled: false };

    const series = [{
      data: [{
        x: "",
        y: value,
        goals: [{
          value: maxValue,
          strokeWidth: 1,
          strokeColor: model.theme.gaugeBackground,
        }]
      }]
    }];
    const labels = [value];
    const colors = [model.theme.gaugeBarColor];

    return {
      series,
      chart,
      labels,
      colors,
      plotOptions,
      xaxis,
      yaxis,
      dataLabels,
      tooltip,
    };
  }

  static setupRadar(model: SelectBase, answersData: IAnswersData): ApexChartsOptions {
    let {
      datasets,
      labels,
      colors,
      texts,
      seriesLabels,
    } = answersData;
    const hasSeries = seriesLabels.length > 1 || model.dataType === "matrix";
    const tintedColors = model.theme.chartTintedColors;

    const series = datasets.map((dataset: Array<number>, index: number) => {
      const seriesName = hasSeries ? seriesLabels[index] : "";
      return {
        name: seriesName,
        data: dataset
      };
    });

    const chart = {
      type: "radar",
      height: ApexChartsSetup.defaultChartHeight,
      background: "transparent",
      toolbar: { ...ApexChartsSetup.defaultToolbarConfig },
    };

    const plotOptions = {
      radar: {
        polygons: {
          strokeColors: model.theme.axisGridColor,
        }
      }
    };

    const radarLabelFont = model.theme.radarLabelFont;
    const xaxis = {
      labels: {
        style: {
          colors: radarLabelFont.color,
          fontSize: radarLabelFont.size,
          fontFamily: radarLabelFont.family,
          fontWeight: radarLabelFont.weight,
        },
      },
      categories: labels,
    };
    xaxis.labels.style.colors = Array(labels.length).fill(model.theme.axisLabelFont.color) as any;

    const yaxis = {
      show: true,
      labels: {
        show: true,
        style: {
          ...ApexChartsSetup.defaultAxisLabelFont(model.theme),
        }
      },
      tickAmount: 5
    };

    const legend = {
      ...ApexChartsSetup.defaultLegendConfig(model),
      show: hasSeries,
      markers: {
        width: 12,
        height: 12,
        radius: 6
      }
    };
    const tooltip = {
      enabled: true,
      style: {
        ...ApexChartsSetup.defaultTooltipConfig(model.theme),
      },
      y: {
        formatter: function(val: number, opts: any) {
          const seriesName = opts.w.globals.seriesNames[opts.seriesIndex];
          const label = opts.w.globals.labels[opts.dataPointIndex];
          return !!seriesName ? `${seriesName}: ${val} (${label})` : `${label}: ${val}`;
        }
      }
    };

    return {
      series,
      chart,
      labels,
      colors,
      fill: tintedColors.length ? {
        colors: tintedColors,
        opacity: 1,
      } : undefined,
      plotOptions,
      xaxis,
      yaxis,
      tooltip,
      legend,
      responsive: [{ ...ApexChartsSetup.defaultResponsive }],
    };
  }
}