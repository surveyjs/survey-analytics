var json = {
  elements: [
    { type: "radiogroup", name: "region", title: "Where do you live?", choices: ["Africa", "Americas", "Asia", "Europe"] },
    { type: "boolean", name: "recommend", title: "Would you recommend our product?" },
    { type: "checkbox", name: "features", title: "Which features do you use?", choices: ["Charts", "Tables", "Filters", "Export"] },
    { type: "dropdown", name: "plan", title: "What is your plan?", choices: ["Free", "Basic", "Pro"] },
    { type: "rating", name: "satisfaction", title: "How satisfied are you with our product?" },
    { type: "rating", name: "score", title: "How likely are you to recommend our product?", rateMin: 0, rateMax: 10 },
    { type: "text", inputType: "number", name: "age", title: "How old are you?" }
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
    satisfaction: [5, 4, 4, 5, 2, 4][i % 6], // Nobody selected 1 or 3
    score: [10, 9, 7, 10, 3, 8, 9, 0][i % 8],
    age: 18 + (i * 7) % 50,
    submitted: new Date(Date.now() - i * DAY / 2).toISOString()
  });
}

function matches(answer, value) {
  if(value !== null && typeof value === "object") { // A date range or a histogram interval
    var number = typeof answer === "number" ? answer : Date.parse(answer);
    return (value.start === undefined || number >= value.start) && (value.end === undefined || number < value.end);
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
  // Only the answers that exist, as from a database. Histograms and NPS group these counts in the browser.
  return { data: [Array.from(counts.values())], values: Array.from(counts.keys()) };
}

function summarizeNumbers(questionName, filter) {
  var answers = findResponses(filter).map(response => response[questionName]);
  if(answers.length === 0) return { data: [[0, 0, 0, 0]], values: ["average", "min", "max", "count"] };
  var average = answers.reduce((sum, answer) => sum + answer, 0) / answers.length;
  return {
    data: [[Math.round(average * 100) / 100, Math.min(...answers), Math.max(...answers), answers.length]],
    values: ["average", "min", "max", "count"]
  };
}

function sendFromServer(getResult) {
  return new Promise(resolve => setTimeout(() => resolve(getResult()), 500));
}

// ---- Dashboard ----

function getSummary({ visualizer, filter }) {
  console.log("Summary request", visualizer.name, JSON.stringify(filter));
  return sendFromServer(() => visualizer.type === "average" ? summarizeNumbers(visualizer.name, filter) : summarize(visualizer.name, filter));
}

function getResponseCount({ filter }) {
  return sendFromServer(() => findResponses(filter).length);
}

var survey = new Survey.SurveyModel(json);
var dashboard = new SurveyAnalyticsPlotly.Dashboard({
  questions: survey.getAllQuestions(),
  items: ["region", "recommend", "features", "plan", "satisfaction", { name: "score", type: "nps" }, "age"],
  data: getSummary,
  getResponseCount: getResponseCount,
  dateFieldName: "submitted",
  datePeriod: "last30days"
});
dashboard.render(document.getElementById("summaryContainer"));
