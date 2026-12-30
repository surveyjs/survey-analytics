const survey = new Survey.SurveyModel({
  elements: [
    { type: "dropdown", name: "department", title: "Department", choices: ["Sales", "Support", "HR"] },
    { type: "radiogroup", name: "equipment", title: "Are you happy with your equipment?", choices: ["Yes", "No"] },
    { type: "checkbox", name: "benefits", title: "Which benefits do you use?", choices: ["Gym", "Lunch", "Courses"] },
    { type: "rating", name: "recommend", title: "How likely are you to recommend us?" },
    {
      type: "paneldynamic", name: "trainings", title: "Trainings",
      templateElements: [
        { type: "dropdown", name: "topic", title: "Topic", choices: ["Safety", "Languages", "Software"] },
        { type: "radiogroup", name: "useful", title: "Was it useful?", choices: ["Yes", "No"] }
      ]
    }
  ]
});

// 60 people from Sales, 45 from Support, and only 11 from HR. All questions except the department are optional.
const data = Array.from({ length: 116 }, (_, i) => {
  const response = { department: i < 60 ? "Sales" : i < 105 ? "Support" : "HR" };
  if(i % 6 !== 5) response.equipment = response.department === "HR" || i % 3 === 0 ? "No" : "Yes";
  if(i % 4 !== 0) response.benefits = ["Gym", "Lunch", "Courses"].slice(i % 3);
  if(i % 3 !== 2) response.recommend = 1 + i % 5;
  if(i % 2 === 0) {
    response.trainings = [{ topic: "Safety", useful: "Yes" }, { topic: i % 4 === 0 ? "Languages" : "Software" }];
  }
  return response;
});

// Select a bar in the Department chart to filter the other charts
const dashboard = new window[dashboardLibrary].Dashboard({
  questions: survey.getAllQuestions(),
  data,
  showSampleSize: true,
  items: [
    { name: "department", visualizer: { showSampleSize: false } },
    "equipment",
    "benefits",
    { name: "recommend", visualizer: { smallSampleThreshold: 50 } },
    "trainings",
    {
      name: "by-department", type: "pivot", title: "Equipment by department",
      visualizer: {
        questions: survey.getAllQuestions(),
        categoryField: "department",
        series: [{ seriesField: "equipment" }]
      }
    }
  ]
});
dashboard.render("summaryContainer");
