// Table View: filter dynamic panel responses.
// Out of the box, the header filter of a dynamic panel column and the search box above the grid
// look into panel entries: typing "Parent" in the "Relatives" column filter (or in the search box) keeps only
// the responses that have a relative whose displayed text contains "Parent".
// This example additionally shows only the matching panel entries in the nested table of each response
// (the CSV/XLSX/PDF export and the cell tooltip use the same entries):
//  - column filter: only the entries that contain the text;
//  - search box: only the entries that contain the text, or all entries if the response matched by another cell.
// As in the default table, a new filter (column filter or search) replaces the previous one.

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

// Returns the display text of a value inside a nested (panel dynamic / matrix dynamic) entry:
// choice values are replaced with choice texts, objects and arrays are serialized as the nested table shows them.
function getNestedDisplayText(field, value) {
  if (value === undefined || value === null) return "";
  if (field.choices && field.choices.length > 0) {
    var values = Array.isArray(value) ? value : [value];
    value = values.map(function (v) {
      var item = Survey.ItemValue.getItemByValue(field.choices, v);
      return item ? item.text : v;
    }).join(", ");
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

// Returns the fields of a nested entry: template questions of a dynamic panel or columns of a dynamic matrix.
function getNestedFields(question) {
  var type = question.getType();
  if (type === "paneldynamic") return question.template.questions;
  if (type === "matrixdynamic") return question.columns;
  return null;
}

class NestedFilterTabulator extends SurveyAnalyticsTabulator.Tabulator {
  constructor(survey, data, options, columnsData) {
    super(survey, data, options, columnsData);
    // The active filter: { columnName, text } for a column filter, { text } for the search box
    this.activeFilter = null;
  }

  // The table filters responses; remember the filter to show only the matching entries
  applyColumnFilter(columnName, value) {
    super.applyColumnFilter(columnName, value);
    this.activeFilter = value ? { columnName: columnName, text: value } : null;
    this.refreshNestedTables();
  }

  applyFilter(value) {
    super.applyFilter(value);
    this.activeFilter = value ? { text: value } : null;
    this.refreshNestedTables();
  }

  // Tabulator caches formatted cells: re-run formatters so that nested tables show the matching entries
  refreshNestedTables() {
    this.tabulatorTables.getRows().forEach(function (row) { row.reformat(); });
  }

  // Returns the entries to display in a nested table cell
  getDisplayedEntries(columnName, entries) {
    var filter = this.activeFilter;
    var question = this.survey.getQuestionByName(columnName);
    var fields = question && getNestedFields(question);
    if (!filter || !fields || !Array.isArray(entries)) return entries;
    if (filter.columnName && filter.columnName !== columnName) return entries;
    var text = filter.text.toLowerCase();
    var matchingEntries = entries.filter(function (entry) {
      return fields.some(function (field) {
        return getNestedDisplayText(field, entry[field.name]).toLowerCase().indexOf(text) > -1;
      });
    });
    // The search box may match a response by another cell: keep all its entries then
    return matchingEntries.length > 0 || filter.columnName ? matchingEntries : entries;
  }

  // Wraps the nested table formatter, tooltip and export accessor so that they receive only the displayed entries
  getColumns() {
    var self = this;
    var columns = super.getColumns();
    columns.forEach(function (columnDef) {
      var columnName = columnDef.field;
      var question = columnName && self.survey.getQuestionByName(columnName);
      if (!question || !getNestedFields(question)) return;

      var createFilteredCell = function (cell) {
        var filteredCell = Object.create(cell);
        filteredCell.getValue = function () {
          return self.getDisplayedEntries(columnName, cell.getValue());
        };
        return filteredCell;
      };

      var formatter = columnDef.formatter;
      if (typeof formatter === "function") {
        columnDef.formatter = function (cell, formatterParams, onRendered) {
          return formatter(createFilteredCell(cell), formatterParams, onRendered);
        };
      }
      var tooltip = columnDef.tooltip;
      if (typeof tooltip === "function") {
        columnDef.tooltip = function (event, cell, onRendered) {
          return tooltip(event, createFilteredCell(cell), onRendered);
        };
      }
      var accessorDownload = columnDef.accessorDownload;
      if (typeof accessorDownload === "function") {
        columnDef.accessorDownload = function (value) {
          var args = Array.prototype.slice.call(arguments);
          args[0] = self.getDisplayedEntries(columnName, value);
          return accessorDownload.apply(null, args);
        };
      }
    });
    return columns;
  }
}

var survey = new Survey.SurveyModel(surveyJson);
var table = new NestedFilterTabulator(survey, surveyData, {
  // Export only the responses that pass the filter (from all pages); by default, all responses are exported
  tabulatorOptions: { downloadRowRange: "active" }
});
table.render("tabulatorContainer");

// The same filter can be applied from code, for example:
// table.applyColumnFilter("relatives", "Parent");
