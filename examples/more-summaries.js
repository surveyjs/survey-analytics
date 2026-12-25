const survey = new Survey.SurveyModel({
  elements: [
    { type: "dropdown", name: "channel", title: "Channel", choices: ["Phone", "Email", "Chat"] },
    { type: "radiogroup", name: "plan", title: "Plan", choices: ["Free", "Pro"] },
    { type: "boolean", name: "solved", title: "Was your problem solved?" },
    { type: "text", inputType: "number", name: "waiting", title: "Waiting time, minutes" },
    { type: "text", name: "company", title: "Company" }
  ]
});

// Most customers wait for several minutes, but every seventh waits for hours
const data = Array.from({ length: 200 }, (_, i) => ({
  channel: ["Phone", "Email", "Chat", "Chat"][i % 4],
  plan: i % 3 === 0 ? "Pro" : "Free",
  solved: i % 7 !== 6 || i % 2 === 0,
  waiting: i % 7 === 6 ? 90 + i % 11 * 15 : 4 + i % 9,
  company: "Company " + i % 35
}));

const dashboard = new window[dashboardLibrary].Dashboard({
  questions: survey.getAllQuestions(),
  data,
  items: [
    { name: "average", type: "card", dataField: "waiting", title: "Average waiting time", visualizer: { aggregation: "average", allowChangeType: false } },
    { name: "median", type: "card", dataField: "waiting", title: "Median waiting time", visualizer: { aggregation: "median", allowChangeType: false } },
    { name: "companies", type: "card", dataField: "company", title: "Companies", visualizer: { aggregation: "distinctCount" } },
    {
      name: "gauge", type: "gauge", dataField: "waiting", title: "Waiting time (users can change the summary)",
      visualizer: { aggregation: "percentile", percentile: 95, allowChangeAggregation: true, availableAggregations: ["average", "median", "percentile", "max"] }
    },
    { name: "bullet", type: "bullet", dataField: "waiting", title: "Waiting time", visualizer: { aggregation: "stdDev" } },
    {
      name: "by-channel", type: "pivot", title: "Waiting time by channel",
      visualizer: {
        questions: survey.getAllQuestions(),
        categoryField: "channel",
        series: [{ seriesField: "waiting", aggregation: "average" }, { seriesField: "waiting", aggregation: "median" }],
        allowChangeAggregation: true
      }
    },
    {
      name: "by-solved", type: "pivot", title: "Median waiting time by result",
      visualizer: {
        questions: survey.getAllQuestions(),
        categoryField: "solved",
        series: [{ seriesField: "waiting", aggregation: "median" }]
      }
    }
  ]
});
dashboard.render("summaryContainer");
