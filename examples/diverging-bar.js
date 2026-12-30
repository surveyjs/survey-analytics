const agreeScale = [
  { value: 5, text: "Strongly agree" },
  { value: 4, text: "Agree" },
  { value: 3, text: "Neither agree nor disagree" },
  { value: 2, text: "Disagree" },
  { value: 1, text: "Strongly disagree" },
  { value: 0, text: "N/A" }
];
const statements = [
  "I understand our goals", "My manager listens to me", "I have the tools I need", "I can learn new skills",
  "My work is recognized", "My team shares knowledge", "I can balance work and life", "Meetings are useful",
  "I am paid fairly", "Decisions are made quickly", "Departments work well together", "I would recommend working here"
];
const survey = new Survey.SurveyModel({
  elements: [
    { type: "matrix", name: "engagement", title: "How much do you agree?", columns: agreeScale, rows: statements.map((text, i) => ({ value: "s" + i, text })) },
    { type: "rating", name: "onboarding", title: "How easy was your first month? (1 = hard, 5 = easy)" },
    { type: "radiogroup", name: "department", title: "Department", choices: ["Sales", "Support", "Development"] }
  ]
});

// The same "random" answers each time
let seed = 1;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const data = Array.from({ length: 200 }, () => {
  const engagement = {};
  statements.forEach((_, i) => {
    const mood = 4.6 - (i * 5 % 12) * 0.2;
    engagement["s" + i] = random() < 0.04 ? 0 : Math.max(1, Math.min(5, Math.round(mood + (random() - 0.5) * 4)));
  });
  return {
    engagement,
    onboarding: 1 + Math.floor(Math.sqrt(random()) * 5),
    department: survey.getQuestionByName("department").choices[Math.floor(random() * 3)].value
  };
});

// Select a part of a bar to filter the other charts
const dashboard = new window[dashboardLibrary].Dashboard({
  questions: survey.getAllQuestions(),
  data,
  items: [
    {
      name: "engagement",
      type: "divergingbar",
      visualizer: { positiveValues: [5, 4], negativeValues: [1, 2], notApplicableValues: [0], sortStatements: "worstFirst" }
    },
    { name: "onboarding", type: "divergingbar" },
    "department"
  ]
});
dashboard.render("summaryContainer");
