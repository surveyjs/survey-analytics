import { SurveyModel } from "survey-core";
import { vi } from "vitest";
// eslint-disable-next-line surveyjs/no-imports-from-entries
import { Tabulator } from "../../src/entries/tabulator-umd";
import { ColumnDataType } from "../../src/tables/config";

vi.mock("tabulator-tables", async () => {
  const tabulatorModule = await vi.importActual<any>("tabulator-tables");
  return { default: tabulatorModule.TabulatorFull || tabulatorModule.Tabulator };
});

const trueTimeout = window.setTimeout;

function mockTimeout() {
  window.setTimeout = ((callback: any) => { callback(); }) as any;
}
function restoreTimeout() {
  window.setTimeout = trueTimeout;
}

// Nested Tables for Matrix Dynamic
const matrixDynamicJson = {
  questions: [
    {
      type: "matrixdynamic",
      name: "teachersRate",
      title: "Please rate your teachers",
      columns: [
        {
          name: "subject",
          cellType: "dropdown",
          title: "Select a subject",
          choices: ["Math", "Science", "History"],
        },
        {
          name: "rating",
          cellType: "rating",
          title: "Rating",
        },
        {
          name: "experience",
          cellType: "dropdown",
          title: "Teaching Experience",
          choices: [
            { value: "item1", text: "Excellent" },
            { value: "item2", text: "Good" },
            { value: "item3", text: "Average" },
            { value: "item4", text: "Poor" },
          ],
        },
      ],
    },
  ],
};

const matrixDynamicData = [
  {
    teachersRate: [
      { subject: "Math", rating: 4, experience: "item1" },
      { subject: "Science", rating: 5, experience: "item2" },
    ],
  },
  {
    teachersRate: [
      { subject: "History", rating: 3, experience: "item3" },
    ],
  },
];

test("should create column for matrixdynamic question when nested tables disabled", () => {
  const survey = new SurveyModel(matrixDynamicJson);
  const tabulator = new Tabulator(survey, matrixDynamicData, { useNestedTables: false });

  const columns = tabulator["buildColumns"](survey);

  expect(columns.length).toBe(1);
  expect(columns[0].name).toBe("teachersRate");
  expect(columns[0].displayName).toBe("Please rate your teachers");
});

test("should create column for matrixdynamic question with nested table capability when enabled", () => {
  const survey = new SurveyModel(matrixDynamicJson);
  const tabulator = new Tabulator(survey, matrixDynamicData, { useNestedTables: true });

  const columns = tabulator["buildColumns"](survey);

  expect(columns.length).toBe(1);
  expect(columns[0].name).toBe("teachersRate");
  expect(columns[0].displayName).toBe("Please rate your teachers");
  expect(columns[0].dataType).toBe(ColumnDataType.NestedTable);
});

test("should generate nested table configuration for matrixdynamic", () => {
  const survey = new SurveyModel(matrixDynamicJson);
  const tabulator = new Tabulator(survey, matrixDynamicData, { useNestedTables: true });

  mockTimeout();
  const container = document.createElement("div");
  tabulator.render(container);

  const columns = tabulator.getColumns();
  const matrixColumn = columns.find((col: any) => col.field === "teachersRate");

  expect(matrixColumn).toBeDefined();
  expect(typeof matrixColumn.formatter).toBe("function");

  restoreTimeout();
});

test("should handle empty matrixdynamic data", () => {
  const survey = new SurveyModel(matrixDynamicJson);
  const emptyData = [{ teachersRate: [] }];
  const tabulator = new Tabulator(survey, emptyData, { useNestedTables: true });

  const columns = tabulator["buildColumns"](survey);

  expect(columns.length).toBe(1);
  expect(columns[0].name).toBe("teachersRate");
});

// Nested Tables for Panel Dynamic
const panelDynamicJson = {
  questions: [
    {
      type: "paneldynamic",
      name: "relatives",
      title: "Please enter details about your relatives",
      templateElements: [
        {
          type: "text",
          name: "relativeType",
          title: "Type of Relative",
        },
        {
          type: "text",
          name: "firstName",
          title: "First Name",
        },
        {
          type: "text",
          name: "lastName",
          title: "Last Name",
        },
      ],
    },
  ],
};

const panelDynamicData = [
  {
    relatives: [
      { relativeType: "Brother", firstName: "John", lastName: "Doe" },
      { relativeType: "Sister", firstName: "Jane", lastName: "Doe" },
    ],
  },
  {
    relatives: [
      { relativeType: "Mother", firstName: "Mary", lastName: "Smith" },
    ],
  },
];

test("should create column for paneldynamic question when nested tables disabled", () => {
  const survey = new SurveyModel(panelDynamicJson);
  const tabulator = new Tabulator(survey, panelDynamicData, { useNestedTables: false });

  const columns = tabulator["buildColumns"](survey);

  expect(columns.length).toBe(1);
  expect(columns[0].name).toBe("relatives");
  expect(columns[0].displayName).toBe("Please enter details about your relatives");
});

test("should create column for paneldynamic question with nested table capability when enabled", () => {
  const survey = new SurveyModel(panelDynamicJson);
  const tabulator = new Tabulator(survey, panelDynamicData, { useNestedTables: true });

  const columns = tabulator["buildColumns"](survey);

  expect(columns.length).toBe(1);
  expect(columns[0].name).toBe("relatives");
  expect(columns[0].displayName).toBe("Please enter details about your relatives");
  expect(columns[0].dataType).toBe(ColumnDataType.NestedTable);
});

test("should handle empty paneldynamic data", () => {
  const survey = new SurveyModel(panelDynamicJson);
  const emptyData = [{ relatives: [] }];
  const tabulator = new Tabulator(survey, emptyData, { useNestedTables: true });

  const columns = tabulator["buildColumns"](survey);

  expect(columns.length).toBe(1);
  expect(columns[0].name).toBe("relatives");
});

test("should display choice text instead of value in paneldynamic nested table", () => {
  const panelWithChoicesJson = {
    questions: [
      {
        type: "paneldynamic",
        name: "question1",
        templateElements: [
          {
            type: "text",
            name: "userName",
            title: "User Name",
          },
          {
            type: "radiogroup",
            name: "favFruit",
            title: "Favorite Fruit",
            choices: [
              { value: "item1", text: "Mango" },
              { value: "item2", text: "Apple" },
              { value: "item3", text: "Banana" },
            ],
          },
        ],
      },
    ],
  };

  const data = [
    {
      question1: [
        { userName: "Alice", favFruit: "item1" },
      ],
    },
    {
      question1: [
        { userName: "Bob", favFruit: "item2" },
        { userName: "Charlie", favFruit: "item3" },
      ],
    },
  ];

  const survey = new SurveyModel(panelWithChoicesJson);
  const tabulator = new Tabulator(survey, data, { useNestedTables: true });

  mockTimeout();
  const container = document.createElement("div");
  tabulator.render(container);

  const columns = tabulator.getColumns();
  const panelColumn = columns.find((col: any) => col.field === "question1");
  expect(panelColumn).toBeDefined();

  // Use the formatter to get the rendered nested table
  const mockCell = {
    getValue: () => [{ userName: "Alice", favFruit: "item1" }],
    getRow: () => ({ getTable: () => ({ on: vi.fn() }) }),
  };
  const result = panelColumn.formatter(mockCell, {}, vi.fn());

  // The result should be an HTML element with the nested table
  expect(result).toBeDefined();
  expect(result instanceof HTMLElement).toBe(true);

  // Check that the table displays "Mango" instead of "item1"
  const cells = result.querySelectorAll("td");
  const cellTexts = Array.from(cells).map((cell: any) => cell.textContent);
  expect(cellTexts).toContain("Alice");
  expect(cellTexts).toContain("Mango");
  expect(cellTexts).not.toContain("item1");

  restoreTimeout();
});

test("should display choice text instead of value in matrixdynamic nested table", () => {
  const survey = new SurveyModel(matrixDynamicJson);
  const tabulator = new Tabulator(survey, matrixDynamicData, { useNestedTables: true });

  mockTimeout();
  const container = document.createElement("div");
  tabulator.render(container);

  const columns = tabulator.getColumns();
  const matrixColumn = columns.find((col: any) => col.field === "teachersRate");
  expect(matrixColumn).toBeDefined();

  // Use the formatter to get the rendered nested table
  const mockCell = {
    getValue: () => [{ subject: "Math", rating: 4, experience: "item1" }],
    getRow: () => ({ getTable: () => ({ on: vi.fn() }) }),
  };
  const result = matrixColumn.formatter(mockCell, {}, vi.fn());

  expect(result).toBeDefined();
  expect(result instanceof HTMLElement).toBe(true);

  // Check that the table displays "Excellent" instead of "item1"
  const cells = result.querySelectorAll("td");
  const cellTexts = Array.from(cells).map((cell: any) => cell.textContent);
  expect(cellTexts).toContain("Math");
  expect(cellTexts).toContain("Excellent");
  expect(cellTexts).not.toContain("item1");

  restoreTimeout();
});

// Nested Tables for Panel Dynamic with complex nested questions
const panelDynamicWithComplexJson = {
  questions: [
    {
      type: "paneldynamic",
      name: "members",
      title: "Family Members",
      templateElements: [
        {
          type: "text",
          name: "name",
          title: "Name",
        },
        {
          type: "matrixdynamic",
          name: "scores",
          title: "Scores",
          columns: [
            { name: "subject", cellType: "text", title: "Subject" },
            { name: "score", cellType: "text", title: "Score" },
          ],
        },
        {
          type: "paneldynamic",
          name: "hobbies",
          title: "Hobbies",
          templateElements: [
            { type: "text", name: "hobbyName", title: "Hobby Name" },
          ],
        },
      ],
    },
  ],
};

const panelDynamicWithComplexData = [
  {
    members: [
      {
        name: "John",
        scores: [
          { subject: "Math", score: 90 },
          { subject: "Science", score: 85 },
        ],
        hobbies: [{ hobbyName: "Reading" }, { hobbyName: "Swimming" }],
      },
    ],
  },
];

test("should display stringified JSON for complex nested values in nested table cells", () => {
  const survey = new SurveyModel(panelDynamicWithComplexJson);
  const tabulator = new Tabulator(survey, panelDynamicWithComplexData, { useNestedTables: true });

  mockTimeout();
  const container = document.createElement("div");
  tabulator.render(container);

  const columns = tabulator.getColumns();
  const membersColumn = columns.find((col: any) => col.field === "members");
  expect(membersColumn).toBeDefined();
  expect(membersColumn.formatter).toBeDefined();

  // Simulate the formatter to verify complex values are stringified
  const nestedTable = tabulator["createNestedTable"](
    [
      { title: "Name", field: "name" },
      { title: "Scores", field: "scores" },
      { title: "Hobbies", field: "hobbies" },
    ],
    panelDynamicWithComplexData[0].members
  );

  const tbody = nestedTable.querySelector("tbody");
  const nestedTableCells = tbody.querySelectorAll("td");

  expect(nestedTableCells[0].textContent).toBe("John");
  expect(nestedTableCells[1].textContent).toBe(JSON.stringify([{ subject: "Math", score: 90 }, { subject: "Science", score: 85 }]));
  expect(nestedTableCells[2].textContent).toBe(JSON.stringify([{ hobbyName: "Reading" }, { hobbyName: "Swimming" }]));

  restoreTimeout();
});

test("should format complex nested values as stringified JSON for export", () => {
  const survey = new SurveyModel(panelDynamicWithComplexJson);
  const tabulator = new Tabulator(survey, panelDynamicWithComplexData, { useNestedTables: true });

  mockTimeout();
  const container = document.createElement("div");
  tabulator.render(container);

  const column = tabulator["columns"].find((col: any) => col.name === "members");
  const result = tabulator["formatNestedDataForExport"](panelDynamicWithComplexData[0].members, column);

  expect(result).toContain("Name");
  expect(result).toContain("John");
  expect(result).toContain(JSON.stringify([{ subject: "Math", score: 90 }, { subject: "Science", score: 85 }]));
  expect(result).toContain(JSON.stringify([{ hobbyName: "Reading" }, { hobbyName: "Swimming" }]));

  restoreTimeout();
});

// Filtering responses by nested table entries (https://github.com/surveyjs/survey-analytics/issues/902)
const panelWithChoicesForFilterJson = {
  questions: [
    { type: "text", name: "respondent" },
    {
      type: "paneldynamic",
      name: "relatives",
      templateElements: [
        {
          type: "dropdown",
          name: "relativeType",
          choices: [
            { value: "parent", text: "Parent" },
            { value: "sibling", text: "Sibling" },
          ],
        },
        { type: "text", name: "firstName" },
      ],
    },
  ],
};

const panelWithChoicesForFilterData = [
  { respondent: "Anna", relatives: [{ relativeType: "sibling", firstName: "John" }, { relativeType: "parent", firstName: "Bob" }] },
  { respondent: "Mark", relatives: [{ relativeType: "sibling", firstName: "Mary" }] },
  { respondent: "Lucy", relatives: [] },
  { respondent: "Tom" },
];

function getRespondentsPassingFilter(tabulator: Tabulator, applyFilter: () => void): Array<string> {
  let filterFn: (data: any, params: any) => boolean;
  let filterParams: any;
  tabulator.tabulatorTables = {
    setFilter: (field: any, typeOrParams: any) => {
      expect(typeof field).toBe("function");
      filterFn = field;
      filterParams = typeOrParams;
    },
  } as any;
  applyFilter();
  return tabulator.getTableData().filter(row => filterFn(row, filterParams)).map(row => row.respondent);
}

test("column filter of a paneldynamic nested table keeps responses whose entries contain the text", () => {
  const survey = new SurveyModel(panelWithChoicesForFilterJson);
  const tabulator = new Tabulator(survey, panelWithChoicesForFilterData, { useNestedTables: true });

  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyColumnFilter("relatives", "bob"))).toEqual(["Anna"]);
  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyColumnFilter("relatives", "sibling"))).toEqual(["Anna", "Mark"]);
});

test("column filter of a nested table matches choice texts, not values or serialized objects", () => {
  const survey = new SurveyModel(panelWithChoicesForFilterJson);
  const tabulator = new Tabulator(survey, panelWithChoicesForFilterData, { useNestedTables: true });

  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyColumnFilter("relatives", "Parent"))).toEqual(["Anna"]);
  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyColumnFilter("relatives", "object"))).toEqual([]);
  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyColumnFilter("relatives", "relativeType"))).toEqual([]);
});

test("empty column filter of a nested table keeps all responses", () => {
  const survey = new SurveyModel(panelWithChoicesForFilterJson);
  const tabulator = new Tabulator(survey, panelWithChoicesForFilterData, { useNestedTables: true });

  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyColumnFilter("relatives", ""))).toEqual(["Anna", "Mark", "Lucy", "Tom"]);
});

test("column filter of a matrixdynamic nested table matches choice texts of entries", () => {
  const survey = new SurveyModel(matrixDynamicJson);
  const data = matrixDynamicData.map((item, index) => Object.assign({ respondent: "r" + index }, item));
  const tabulator = new Tabulator(survey, data, { useNestedTables: true });

  let filterFn: (data: any, params: any) => boolean;
  let filterParams: any;
  tabulator.tabulatorTables = { setFilter: (field: any, params: any) => { filterFn = field; filterParams = params; } } as any;
  tabulator.applyColumnFilter("teachersRate", "average");

  expect(typeof filterFn).toBe("function");
  expect(tabulator.getTableData().map(row => filterFn(row, filterParams))).toEqual([false, true]);
});

test("full-text search finds responses by nested table entries", () => {
  const survey = new SurveyModel(panelWithChoicesForFilterJson);
  const tabulator = new Tabulator(survey, panelWithChoicesForFilterData, { useNestedTables: true });

  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyFilter("mary"))).toEqual(["Mark"]);
  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyFilter("parent"))).toEqual(["Anna"]);
  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyFilter("lucy"))).toEqual(["Lucy"]);
});

test("column filter of a nested table is passed to remote data as a field filter", () => {
  const survey = new SurveyModel(panelWithChoicesForFilterJson);
  const tabulator = new Tabulator(survey, (() => {}) as any, { useNestedTables: true });
  const calls: Array<any> = [];
  tabulator.tabulatorTables = { setFilter: (...args: Array<any>) => { calls.push(args); } } as any;

  tabulator.applyColumnFilter("relatives", "Parent");

  expect(calls).toEqual([["relatives", "like", "Parent"]]);
});

// Nested tables show only the entries that match the active filter
function createFilterNestedRowsTabulator(options: any = {}): Tabulator {
  const survey = new SurveyModel(panelWithChoicesForFilterJson);
  const tabulator = new Tabulator(survey, panelWithChoicesForFilterData, Object.assign({ useNestedTables: true }, options));
  tabulator.tabulatorTables = { setFilter: () => {}, getRows: () => [] } as any;
  return tabulator;
}

function getNestedTableRowsText(tabulator: Tabulator, columnName: string, entries: Array<any>): Array<string> {
  const columnDef = tabulator.getColumns().find((col: any) => col.field === columnName);
  const cell = { getValue: () => entries, getRow: () => ({ getTable: () => ({ on: vi.fn() }) }) };
  const element: HTMLElement = columnDef.formatter(cell, {}, vi.fn());
  return Array.from(element.querySelectorAll("tbody tr")).map((tr: any) => Array.from(tr.querySelectorAll("td")).map((td: any) => td.textContent).join(" "));
}

const annaRelatives = panelWithChoicesForFilterData[0].relatives;

test("nested table rows filter: column filter shows only matching nested table rows", () => {
  const tabulator = createFilterNestedRowsTabulator();
  tabulator.applyColumnFilter("relatives", "parent");
  expect(getNestedTableRowsText(tabulator, "relatives", annaRelatives)).toEqual(["Parent Bob"]);
});

test("nested table rows filter: cleared filter shows all nested table rows", () => {
  const tabulator = createFilterNestedRowsTabulator();
  tabulator.applyColumnFilter("relatives", "parent");
  tabulator.applyColumnFilter("relatives", "");
  expect(getNestedTableRowsText(tabulator, "relatives", annaRelatives)).toEqual(["Sibling John", "Parent Bob"]);
});

test("nested table rows filter: filter of another column keeps all nested table rows", () => {
  const tabulator = createFilterNestedRowsTabulator();
  tabulator.applyColumnFilter("respondent", "John");
  expect(getNestedTableRowsText(tabulator, "relatives", annaRelatives)).toEqual(["Sibling John", "Parent Bob"]);
});

test("nested table rows filter: search shows only matching nested table rows", () => {
  const tabulator = createFilterNestedRowsTabulator();
  tabulator.applyFilter("bob");
  expect(getNestedTableRowsText(tabulator, "relatives", annaRelatives)).toEqual(["Parent Bob"]);
});

test("nested table rows filter: response matched by another cell shows all nested table rows", () => {
  const tabulator = createFilterNestedRowsTabulator();
  tabulator.applyFilter("anna");
  expect(getNestedTableRowsText(tabulator, "relatives", annaRelatives)).toEqual(["Sibling John", "Parent Bob"]);
});

test("nested table rows filter: tooltip and export use only matching nested table rows", () => {
  const tabulator = createFilterNestedRowsTabulator();
  tabulator.applyColumnFilter("relatives", "parent");
  const columnDef = tabulator.getColumns().find((col: any) => col.field === "relatives");

  const tooltip = columnDef.tooltip({}, { getValue: () => annaRelatives });
  expect(tooltip).toContain("Bob");
  expect(tooltip).not.toContain("John");

  const rowData = tabulator.getTableData()[0];
  const exported = columnDef.accessorDownload(annaRelatives, rowData, "download", {}, { getDefinition: () => columnDef }, { getData: () => rowData });
  expect(exported).toContain("Bob");
  expect(exported).not.toContain("John");
});

test("nested table rows filter: filter change re-renders table rows", () => {
  const tabulator = createFilterNestedRowsTabulator();
  const reformat = vi.fn();
  tabulator["renderResult"] = document.createElement("div");
  tabulator.tabulatorTables.getRows = (() => [{ reformat }, { reformat }]) as any;
  tabulator.applyColumnFilter("relatives", "parent");
  expect(reformat).toHaveBeenCalledTimes(2);
  tabulator.applyFilter("bob");
  expect(reformat).toHaveBeenCalledTimes(4);
});

test("nested table rows filter is reset when the table is rendered again", () => {
  const tabulator = createFilterNestedRowsTabulator();
  tabulator.applyColumnFilter("relatives", "parent");
  mockTimeout();
  tabulator.render(document.createElement("div"));
  restoreTimeout();
  expect(getNestedTableRowsText(tabulator, "relatives", annaRelatives)).toEqual(["Sibling John", "Parent Bob"]);
});
