const departments = ["Sales", "Support", "Warehouse", "IT"];
const topics = ["Pay", "Manager", "Equipment", "Work-life balance", "Training", "Office"];
const countries = [
  "Argentina", "Australia", "Austria", "Belgium", "Brazil", "Canada", "Chile", "Denmark", "Egypt", "Finland",
  "France", "Germany", "Greece", "India", "Indonesia", "Ireland", "Italy", "Japan", "Mexico", "Netherlands",
  "Norway", "Poland", "Portugal", "South Africa", "South Korea", "Spain", "Sweden", "Switzerland", "United Kingdom", "United States"
];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const survey = new Survey.SurveyModel({
  elements: [
    { type: "matrix", name: "satisfaction", title: "Are you satisfied with...", columns: ["No", "Partly", "Yes"], rows: topics },
    { type: "dropdown", name: "department", title: "Department", choices: departments },
    { type: "radiogroup", name: "recommend", title: "Would you recommend working here?", choices: ["Yes", "Not sure", "No"] },
    { type: "rating", name: "score", title: "Overall score" },
    { type: "rating", name: "workload", title: "Workload" },
    { type: "dropdown", name: "country", title: "Country", choices: countries },
    { type: "dropdown", name: "month", title: "Month", choices: months }
  ]
});

// The same "random" answers each time
let seed = 1;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = (items) => items[Math.floor(random() * items.length)];
const data = Array.from({ length: 600 }, () => {
  const department = pick(departments);
  const mood = department === "Warehouse" ? 0.35 : 0.6;
  const satisfaction = {};
  topics.forEach(topic => {
    const chance = topic === "Equipment" ? mood - 0.2 : topic === "Manager" ? mood + 0.15 : mood;
    satisfaction[topic] = random() < chance ? "Yes" : random() < 0.5 ? "Partly" : "No";
  });
  return {
    satisfaction,
    department,
    recommend: random() < mood ? "Yes" : random() < 0.5 ? "Not sure" : "No",
    score: Math.min(5, 1 + Math.floor(random() * 3 + mood * 3)),
    workload: 1 + Math.floor(random() * 5),
    country: pick(countries),
    month: pick(months)
  };
});

// Select a cell in the first chart to filter the other charts
const dashboard = new window[dashboardLibrary].Dashboard({
  questions: survey.getAllQuestions(),
  data,
  items: [
    { name: "satisfaction", type: "heatmap", availableTypes: ["heatmap", "stackedbar"] },
    "department",
    {
      name: "recommend-by-department", type: "heatmap", title: "Would you recommend working here?",
      visualizer: { categoryField: "department", series: [{ seriesField: "recommend" }] }
    },
    {
      name: "scores", type: "heatmap", title: "Average scores (blue is above 3, and yellow is below 3)",
      visualizer: {
        categoryField: "department",
        series: [{ seriesField: "score", aggregation: "avg" }, { seriesField: "workload", aggregation: "avg" }],
        colorScale: "diverging",
        colorMidpoint: 3
      }
    },
    {
      name: "responses", type: "heatmap", title: "Responses by country and month",
      visualizer: { categoryField: "country", series: [{ seriesField: "month" }], cellValue: "count" }
    }
  ]
});
dashboard.render("summaryContainer");
