import { SurveyModel } from "survey-core";
import { vi } from "vitest";
// eslint-disable-next-line surveyjs/no-imports-from-entries
import { Tabulator } from "../../src/entries/tabulator-umd";
import { ColumnDataType, QuestionLocation } from "../../src/tables/config";
import { localization } from "../../src/localizationManager";
import { TabulatorRow } from "../../src/tables/tabulator";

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

const sortingJson = {
  questions: [
    { type: "text", name: "name" },
    { type: "paneldynamic", name: "relatives", templateElements: [{ type: "text", name: "firstName" }] },
    { type: "matrixdynamic", name: "pets", columns: [{ name: "kind", cellType: "text" }] },
  ],
};
const sortingData = [
  { name: "Bob", relatives: [{ firstName: "Eva" }], pets: [{ kind: "cat" }] },
  { name: "Anna" },
  { name: "Carl", relatives: [{ firstName: "John" }, { firstName: "Ian" }], pets: [{ kind: "dog" }] },
];

async function renderSortingTable(options: any = {}): Promise<{ tabulator: any, container: HTMLElement }> {
  const tabulator: any = new Tabulator(new SurveyModel(sortingJson), sortingData, options);
  const container = document.createElement("div");
  tabulator.render(container);
  await new Promise<void>(resolve => tabulator.tabulatorTables.on("tableBuilt", () => resolve()));
  return { tabulator, container };
}
function getActiveNames(tabulator: any): Array<string> {
  return tabulator.tabulatorTables.getData("active").map((row: any) => row.name);
}
function getHeaderButtonsCount(container: HTMLElement, columnName: string, tooltip: string): number {
  const header = container.querySelector(`.tabulator-col[tabulator-field='${columnName}']`);
  return header.querySelectorAll(`[data-sv-tooltip='${localization.getString(tooltip)}']`).length;
}

test.each([true, "tabulator"])("should hide only the sort button for nested table columns, useNestedTables: %s", async (useNestedTables) => {
  const { container } = await renderSortingTable({ useNestedTables });

  expect(getHeaderButtonsCount(container, "name", "defaultOrder")).toBe(1);
  ["relatives", "pets"].forEach(columnName => {
    expect(getHeaderButtonsCount(container, columnName, "defaultOrder")).toBe(0);
    expect(getHeaderButtonsCount(container, columnName, "moveToDetail")).toBe(1);
    expect(getHeaderButtonsCount(container, columnName, "hideColumn")).toBe(1);
  });
});

test("should show the sort button for dynamic matrices and panels when nested tables are disabled", async () => {
  const { tabulator, container } = await renderSortingTable({ useNestedTables: false });

  expect(getHeaderButtonsCount(container, "relatives", "defaultOrder")).toBe(1);
  expect(getHeaderButtonsCount(container, "pets", "defaultOrder")).toBe(1);
  tabulator.sortByColumn("relatives", "asc");
  expect(tabulator.tabulatorTables.getSorters().map((s: any) => s.field)).toEqual(["relatives"]);
});

test.each(["relatives", "pets"])("sortByColumn should ignore nested table column '%s' and keep filtering and sorting working", async (columnName) => {
  const { tabulator } = await renderSortingTable();

  tabulator.sortByColumn("name", "desc");
  expect(getActiveNames(tabulator)).toEqual(["Carl", "Bob", "Anna"]);

  expect(() => tabulator.sortByColumn(columnName, "asc")).not.toThrow();
  expect(getActiveNames(tabulator)).toEqual(["Carl", "Bob", "Anna"]);

  tabulator.applyFilter("b");
  expect(getActiveNames(tabulator)).toEqual(["Bob"]);
  tabulator.applyFilter("");
  expect(getActiveNames(tabulator)).toEqual(["Carl", "Bob", "Anna"]);
  tabulator.sortByColumn("name", "asc");
  expect(getActiveNames(tabulator)).toEqual(["Anna", "Bob", "Carl"]);
});

test("sortByColumn should pass a nested table column to the server for remote data", async () => {
  const requests: Array<any> = [];
  const getData = (params: any) => {
    requests.push(params.sort);
    return Promise.resolve({ data: sortingData, totalCount: sortingData.length });
  };
  const tabulator: any = new Tabulator(new SurveyModel(sortingJson), getData as any);
  tabulator.render(document.createElement("div"));
  await new Promise<void>(resolve => tabulator.tabulatorTables.on("tableBuilt", () => resolve()));

  tabulator.sortByColumn("relatives", "desc");
  await vi.waitFor(() => expect(requests[requests.length - 1]).toEqual([{ field: "relatives", direction: "desc" }]));
});

// Nested tables in the detail row (https://github.com/surveyjs/survey-analytics/issues/904)
function createDetailRow(json: any, item: any, columnName: string, options: any = {}): { row: TabulatorRow, detailRow: HTMLElement } {
  const tabulator = new Tabulator(new SurveyModel(json), [item], options);
  tabulator.getColumnByName(columnName).location = QuestionLocation.Row;
  const detailRow = document.createElement("div");
  const innerRow = { getElement: () => detailRow, getData: () => tabulator.getTableData()[0] };
  return { row: new TabulatorRow(tabulator, document.createElement("div"), detailRow, innerRow), detailRow };
}

function getTexts(root: HTMLElement, selector: string): Array<string> {
  return Array.from(root.querySelectorAll(selector)).map((el: any) => el.textContent);
}

test("detail row shows a matrixdynamic column as a nested table with titles and choice texts", () => {
  const { row, detailRow } = createDetailRow(matrixDynamicJson, matrixDynamicData[0], "teachersRate");
  row.openDetails();

  expect(getTexts(detailRow, ".sa-nested-table th")).toEqual(["Select a subject", "Rating", "Teaching Experience"]);
  expect(getTexts(detailRow, ".sa-nested-table td")).toEqual(["Math", "4", "Excellent", "Science", "5", "Good"]);
  expect(detailRow.textContent).not.toContain("[object Object]");
});

test("detail row shows a paneldynamic column as a nested table and doesn't interpret answers as HTML", () => {
  const json = { elements: [{ type: "paneldynamic", name: "relatives", templateElements: [{ type: "text", name: "firstName", title: "First Name" }] }] };
  const answer = "<img src='x' onerror='alert(1)'>";
  const { row, detailRow } = createDetailRow(json, { relatives: [{ firstName: answer }] }, "relatives");
  row.openDetails();

  expect(getTexts(detailRow, ".sa-nested-table th")).toEqual(["First Name"]);
  expect(getTexts(detailRow, ".sa-nested-table td")).toEqual([answer]);
  expect(detailRow.querySelector("img")).toBeNull();
});

test("detail row shows the same text as a grid cell if a nested table is empty", () => {
  [{ teachersRate: [] }, {}].forEach(item => {
    const { row, detailRow } = createDetailRow(matrixDynamicJson, item, "teachersRate");
    row.openDetails();
    expect(getTexts(detailRow, ".sa-table__detail td")[2]).toBe("No data");
  });
});

test("detail row creates a nested Tabulator when it is attached and destroys it on close", () => {
  const { row, detailRow } = createDetailRow(matrixDynamicJson, matrixDynamicData[0], "teachersRate", { useNestedTables: "tabulator" });
  const created: Array<any> = [];
  const originalConstructor = Tabulator["tabulatorTablesConstructor"];
  Tabulator.initTabulatorConstructor(class {
    public destroy = vi.fn();
    public on = vi.fn();
    constructor(element: HTMLElement, public config: any) {
      created.push({ table: this, isAttached: detailRow.contains(element) });
    }
  } as any);
  try {
    row.openDetails();
    expect(created.length).toBe(1);
    expect(created[0].isAttached).toBe(true);
    expect(created[0].table.config.data[0]).toEqual({ subject: "Math", rating: 4, experience: "Excellent" });

    row.closeDetails();
    expect(created[0].table.destroy).toHaveBeenCalledTimes(1);
    expect(detailRow.children.length).toBe(0);

    row.openDetails();
    expect(created.length).toBe(2);
    row.destroy();
    expect(created[1].table.destroy).toHaveBeenCalledTimes(1);
  } finally {
    Tabulator.initTabulatorConstructor(originalConstructor);
  }
});

test("detail row keeps showing plain values as text", () => {
  const { row, detailRow } = createDetailRow({ elements: [{ type: "text", name: "q1" }] }, { q1: "<b>text</b>" }, "q1");
  row.openDetails();
  expect(getTexts(detailRow, ".sa-table__detail td")[2]).toBe("<b>text</b>");
});

describe("state saved with another useNestedTables value", () => {
  const json = {
    elements: [
      { type: "paneldynamic", name: "relatives", templateElements: [{ type: "text", name: "firstName" }] },
      { type: "matrixdynamic", name: "pets", columns: [{ name: "kind", cellType: "text" }] },
      { type: "text", name: "note" },
    ],
  };
  const data = [{ relatives: [{ firstName: "Eva" }], pets: [{ kind: "cat" }], note: "text" }];
  const createTable = (useNestedTables: any, columnsData?: Array<any>) => new Tabulator(new SurveyModel(json), data, { useNestedTables }, columnsData);
  const getDataTypes = (table: Tabulator) => table.columns.map((column: any) => column.dataType);
  const nestedTypes = [ColumnDataType.NestedTable, ColumnDataType.NestedTable, ColumnDataType.Text];
  const textTypes = [ColumnDataType.Text, ColumnDataType.Text, ColumnDataType.Text];

  test("saved without nested tables, restored with them", () => {
    const state = createTable(false).state;
    expect(state.elements.map(el => el.dataType)).toEqual(textTypes);

    const table = createTable(true);
    table.state = state;
    expect(getDataTypes(table)).toEqual(nestedTypes);
    expect(getDataTypes(createTable("tabulator", state.elements))).toEqual(nestedTypes);
  });

  test("saved with nested tables, restored without them", () => {
    const state = createTable(true).state;
    expect(state.elements.map(el => el.dataType)).toEqual(nestedTypes);

    const table = createTable(false);
    table.state = state;
    expect(getDataTypes(table)).toEqual(textTypes);
    expect(typeof table.getTableData()[0].relatives).toBe("string");
  });

  test("other custom data types are still restored", () => {
    const elements = createTable(true).state.elements;
    elements[0].dataType = ColumnDataType.Html;
    elements[2].dataType = ColumnDataType.Html;
    expect(getDataTypes(createTable(true, elements))).toEqual([ColumnDataType.Html, ColumnDataType.NestedTable, ColumnDataType.Html]);
  });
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
  tabulator.tabulatorTables = { getDataCount: () => 0, setFilter: () => {}, getRows: () => [] } as any;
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

test("full-text search skips nested table entries of hidden columns", () => {
  const survey = new SurveyModel(panelWithChoicesForFilterJson);
  const tabulator = new Tabulator(survey, panelWithChoicesForFilterData, { useNestedTables: true });
  const column = tabulator.getColumnByName("relatives");

  column.isVisible = false;
  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyFilter("mary"))).toEqual([]);
  column.location = QuestionLocation.Row;
  expect(getRespondentsPassingFilter(tabulator, () => tabulator.applyFilter("mary"))).toEqual(["Mark"]);
});
