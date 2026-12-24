var json = {
  elements: [
    { type: "radiogroup", name: "region", title: "Where do you live?", choices: ["Africa", "Americas", "Asia", "Europe"] },
    { type: "boolean", name: "recommend", title: "Would you recommend our product?" },
    { type: "checkbox", name: "features", title: "Which features do you use?", choices: ["Charts", "Tables", "Filters", "Export"] },
    { type: "dropdown", name: "plan", title: "What is your plan?", choices: ["Free", "Basic", "Pro"] }
  ]
};

// ---- Simulated server ----
// A real server uses a database. For MongoDB, call the retrieveSummary() and retrieveCount() methods of MongoDbAdapter.

var DAY = 24 * 60 * 60 * 1000;
var responses = [];
for(var i = 0; i < 200; i++) {
  responses.push({
    region: ["Europe", "Asia", "Americas", "Europe", "Asia"][i % 5], // Nobody lives in Africa
    recommend: i % 4 !== 0,
    features: ["Charts", "Tables", "Filters", "Export"].filter((_, index) => i % (index + 2) === 0),
    plan: ["Free", "Pro", "Basic", "Free", "Free", "Pro", "Basic"][i % 7],
    submitted: new Date(Date.now() - i * DAY / 2).toISOString()
  });
}

function matches(answer, value) {
  if(value !== null && typeof value === "object") { // A date range
    var time = Date.parse(answer);
    return (value.start === undefined || time >= value.start) && (value.end === undefined || time < value.end);
  }
  return Array.isArray(answer) ? answer.includes(value) : answer === value;
}

function findResponses(filter) {
  return responses.filter(response => filter.every(item => matches(response[item.field], item.value)));
}

function summarize(questionName, filter) {
  var counts = new Map();
  findResponses(filter).forEach(response => {
    [].concat(response[questionName]).forEach(answer => counts.set(answer, (counts.get(answer) || 0) + 1));
  });
  // Only the answers that exist, as from a database
  return { data: [Array.from(counts.values())], values: Array.from(counts.keys()) };
}

function sendFromServer(getResult) {
  return new Promise(resolve => setTimeout(() => resolve(getResult()), 500));
}

// ---- Dashboard ----

function getSummary({ visualizer, filter }) {
  console.log("Summary request", visualizer.name, JSON.stringify(filter));
  return sendFromServer(() => summarize(visualizer.name, filter));
}

function getResponseCount({ filter }) {
  return sendFromServer(() => findResponses(filter).length);
}

var survey = new Survey.SurveyModel(json);
var dashboard = new SurveyAnalyticsPlotly.Dashboard({
  questions: survey.getAllQuestions(),
  data: getSummary,
  getResponseCount: getResponseCount,
  dateFieldName: "submitted",
  datePeriod: "last30days"
});
dashboard.render(document.getElementById("summaryContainer"));
