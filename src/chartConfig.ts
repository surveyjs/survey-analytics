export interface IChartConfigOption {
  visualizerType: string;
  chartType?: string;
}

export const chartConfig: { [key: string]: IChartConfigOption } = {
  "bar": { visualizerType: "selectBase", chartType: "bar" },
  "vbar": { visualizerType: "selectBase", chartType: "vbar" },
  "pie": { visualizerType: "selectBase", chartType: "pie" },
  "doughnut": { visualizerType: "selectBase", chartType: "doughnut" },
  "line": { visualizerType: "selectBase", chartType: "line" },
  "scatter": { visualizerType: "selectBase", chartType: "scatter" },
  "radar": { visualizerType: "ranking", chartType: "radar" },
  "stackedbar": { visualizerType: "matrix", chartType: "stackedbar" },
  "divergingbar": { visualizerType: "selectBase", chartType: "divergingbar" },
  "heatmap": { visualizerType: "pivot", chartType: "heatmap" },
  "gauge": { visualizerType: "average", chartType: "gauge" },
  "bullet": { visualizerType: "average", chartType: "bullet" },
  "wordcloud": { visualizerType: "wordcloud" },
  "vhistogram": { visualizerType: "histogram", chartType: "vhistogram" },
  "histogram": { visualizerType: "histogram", chartType: "histogram" },
};

// These types aren't in menus unless a developer specifies them for an item
const optInChartTypes: { [visualizerType: string]: Array<string> } = {
  "selectBase": ["divergingbar"],
  "matrix": ["divergingbar", "heatmap"],
  "pivot": ["heatmap"]
};

export function getOptInChartTypes(visualizerType: string, requestedTypes: Array<string>): Array<string> {
  return (optInChartTypes[visualizerType] || []).filter(type => requestedTypes.indexOf(type) !== -1);
}

export function getVisualizerTypes(chartKeys: Array<string>): Array<string> {
  if(!chartKeys) return chartKeys;

  const result = [];
  chartKeys.forEach(type => {
    const visualizerType = chartConfig[type]?.visualizerType || type;
    if(result.indexOf(visualizerType) === -1) {
      result.push(visualizerType);
    }
  });
  return result;
}

export function getChartTypes(chartKeys: Array<string>): any {
  const result = {};
  if(!chartKeys) return result;

  chartKeys.forEach(key => {
    const chartType = chartConfig[key]?.chartType;
    if(chartType) {
      const visualizerType = chartConfig[key]?.visualizerType || key;
      let chartTypes = result[visualizerType];
      if(chartTypes === undefined) {
        chartTypes = [];
        result[visualizerType] = chartTypes;
      }
      chartTypes.push(chartType);
    }
  });
  return result;
}
