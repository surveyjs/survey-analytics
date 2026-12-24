// Table View: filter dynamic panel responses.
// Type "Parent" into the "Relatives" column filter or into the search box above the grid:
// the table keeps only the responses that have a matching relative, and the nested tables show only the matching relatives.

var surveyJson = {
  elements: [
    {
      type: "text",
      name: "respondent",
      title: "Your name"
    },
    {
      type: "dropdown",
      name: "city",
      title: "City",
      choices: ["Berlin", "London", "Paris", "Warsaw"]
    },
    {
      type: "paneldynamic",
      name: "relatives",
      title: "Relatives",
      templateElements: [
        {
          type: "dropdown",
          name: "relativeType",
          title: "Relationship",
          choices: [
            { value: "parent", text: "Parent" },
            { value: "sibling", text: "Sibling" },
            { value: "spouse", text: "Spouse" },
            { value: "child", text: "Child" },
            { value: "other", text: "Other" }
          ]
        },
        { type: "text", name: "firstName", title: "First Name" },
        { type: "text", name: "lastName", title: "Last Name" },
        { type: "text", name: "age", title: "Age", inputType: "number" }
      ]
    }
  ]
};

var surveyData = [
  {
    respondent: "Anna Doe",
    city: "Berlin",
    relatives: [
      { relativeType: "sibling", firstName: "John", lastName: "Doe", age: 28 },
      { relativeType: "parent", firstName: "Bob", lastName: "Doe", age: 60 },
      { relativeType: "parent", firstName: "Eva", lastName: "Doe", age: 58 }
    ]
  },
  {
    respondent: "Mark Smith",
    city: "London",
    relatives: [
      { relativeType: "spouse", firstName: "Mary", lastName: "Smith", age: 30 },
      { relativeType: "child", firstName: "Tommy", lastName: "Smith", age: 5 }
    ]
  },
  {
    respondent: "Lucy Johnson",
    city: "Paris",
    relatives: [
      { relativeType: "parent", firstName: "Alice", lastName: "Johnson", age: 65 }
    ]
  },
  {
    respondent: "Piotr Nowak",
    city: "Warsaw",
    relatives: [
      { relativeType: "sibling", firstName: "Ewa", lastName: "Nowak", age: 33 },
      { relativeType: "child", firstName: "Jan", lastName: "Nowak", age: 7 },
      { relativeType: "other", firstName: "Adam", lastName: "Kowalski", age: 41 }
    ]
  },
  {
    respondent: "Tom Brown",
    city: "London",
    relatives: []
  }
];

var survey = new Survey.SurveyModel(surveyJson);
var table = new SurveyAnalyticsTabulator.Tabulator(survey, surveyData);
table.render("tabulatorContainer");
