const survey = new Survey.SurveyModel({
  elements: [
    { type: "rating", name: "satisfaction", title: "How satisfied are you with your stay?" },
    { type: "text", inputType: "number", name: "checkin", title: "Check-in time, minutes" },
    { type: "rating", name: "recommend", title: "How likely are you to recommend us?", rateMin: 0, rateMax: 10 },
    { type: "radiogroup", name: "again", title: "Would you book again?", choices: ["Yes", "No", "Not sure"] },
    { type: "radiogroup", name: "purpose", title: "Purpose of your trip", choices: ["Business", "Vacation"] }
  ]
});

// Five guests a day from September 1 to November 30, 2026. Satisfaction grows, but check-in takes longer.
const data = Array.from({ length: 91 * 5 }, (_, i) => {
  const day = Math.floor(i / 5);
  const isLate = (i * 37) % 91 < day; // More happy guests every day
  return {
    date: new Date(2026, 8, 1 + day, 12).toISOString(),
    satisfaction: isLate ? 5 : 3 + i % 2,
    checkin: 5 + i % 3 + Math.floor(day / 15),
    recommend: isLate ? 9 + i % 2 : 5 + i % 5,
    again: isLate ? "Yes" : ["Yes", "No", "Not sure"][i % 3],
    purpose: i % 3 === 0 ? "Business" : "Vacation"
  };
});

// Change the dates or select a bar in the last chart. The cards compare the selected dates with the period before.
const card = { compareWith: "previousPeriod", showSparkline: true };
const dashboard = new window[dashboardLibrary].Dashboard({
  questions: survey.getAllQuestions(),
  data,
  dateFieldName: "date",
  dateRange: [new Date(2026, 10, 1), new Date(2026, 10, 30)],
  items: [
    { name: "satisfaction", type: "card", title: "Satisfaction", visualizer: { ...card, target: 4.5 } },
    { name: "checkin", type: "card", title: "Check-in time, minutes", visualizer: { ...card, target: 6, lowerIsBetter: true } },
    { name: "recommend", type: "card", title: "NPS", visualizer: { ...card, metric: "nps", target: 50 } },
    { name: "again", type: "card", title: "Would book again", visualizer: { ...card, metric: "share", metricValues: ["Yes"], target: 80 } },
    { name: "guests", type: "responsecount", title: "Guests", visualizer: card },
    "purpose"
  ]
});
dashboard.render("summaryContainer");
