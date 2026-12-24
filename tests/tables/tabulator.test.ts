import { Question, SurveyModel } from "survey-core";
import { localization } from "../../src/localizationManager";
import { vi } from "vitest";
// eslint-disable-next-line surveyjs/no-imports-from-entries
import { Tabulator } from "../../src/entries/tabulator-umd";
import { TableExtensions } from "../../src/tables/extensions/tableextensions";
import { Table } from "../../src/tables/table";
import { ColumnDataType, QuestionLocation } from "../../src/tables/config";

vi.mock("tabulator-tables", async () => {
  const tabulatorModule = await vi.importActual<any>("tabulator-tables");
  return { default: tabulatorModule.TabulatorFull || tabulatorModule.Tabulator };
});

const trueTimeout = window.setTimeout;

function mockTimeout() {
  window.setTimeout = (callback) => { callback(); };
}
function restoreTimeout() {
  window.setTimeout = trueTimeout;
}

const json = {
  questions: [
    {
      type: "radiogroup",
      name: "car",
      title: "What car are you driving?",
      isRequired: true,
      colCount: 4,
      choices: ["None", "Ford", "Vauxhall"],
    },
    {
      type: "file",
      name: "photo",
    },
  ],
};

test("buildColumns method", () => {
  const survey = new SurveyModel(json);
  const tabulator = new Tabulator(survey, [], null);

  const columns = <any>tabulator["buildColumns"](survey);

  expect(JSON.stringify(columns)).toBe(
    '[{"name":"car","displayName":"What car are you driving?","dataType":0,"isVisible":true,"isPublic":true,"location":0},{"name":"photo","displayName":"photo","dataType":1,"isVisible":true,"isPublic":true,"location":0}]'
  );
});
test("getColumns method", () => {
  const survey = new SurveyModel(json);
  const tabulator = new Tabulator(survey, [], null);

  const columns = <any>tabulator["getColumns"]();

  expect(typeof columns[1].headerTooltip).toBe("function");
  expect(JSON.parse(JSON.stringify(columns))).toEqual(
    [{ "headerSort": false, "download": false, "resizable": false, "minWidth": 56, "width": 56 }, { "field": "car", "title": "What car are you driving?", "widthShrink": 1, "visible": true, "headerSort": false, "minWidth": 384, "formatter": "plaintext", "headerWordWrap": true }, { "field": "photo", "title": "photo", "widthShrink": 1, "visible": true, "headerSort": false, "minWidth": 384, "formatter": "html", "headerWordWrap": true }]
  );
});

const xssTitle = "Which of the following best describes you or your organization?<button id='xyz' onclick='alert();'>hello</button><img src='dymmy' onerror='alert(\"xss\");'>";
const xssJson = {
  questions: [
    {
      type: "text",
      name: "text",
      title: xssTitle,
    },
  ],
};

test("strip html from column titles by default to prevent xss", () => {
  const survey = new SurveyModel(xssJson);
  const tabulator = new Tabulator(survey, [], null);

  expect(tabulator.columns[0].displayName).toBe("Which of the following best describes you or your organization?hello");

  const columns = <any>tabulator["getColumns"]();
  expect(columns[1].title).toBe("Which of the following best describes you or your organization?hello");
});

test("keep html in column titles when stripHtmlFromTitles is false", () => {
  const survey = new SurveyModel(xssJson);
  const tabulator = new Tabulator(survey, [], { stripHtmlFromTitles: false });

  expect(tabulator.columns[0].displayName).toBe(xssTitle);
});

test("header tooltip content is escaped and cannot inject html", () => {
  const survey = new SurveyModel(xssJson);
  const tabulator = new Tabulator(survey, [], { stripHtmlFromTitles: false });

  const columns = <any>tabulator["getColumns"]();
  const tooltipContent = columns[1].headerTooltip(new MouseEvent("mousemove"), {
    getDefinition: () => ({ title: columns[1].title }),
  });

  // Tabulator injects tooltip content via innerHTML - emulate it
  const tooltipElement = document.createElement("div");
  tooltipElement.innerHTML = tooltipContent;
  expect(tooltipElement.querySelector("button")).toBeNull();
  expect(tooltipElement.querySelector("img")).toBeNull();
  expect(tooltipElement.textContent).toBe(xssTitle);
});

test("move column callback", () => {
  var json = {
    questions: [
      {
        name: "q1",
        type: "text",
      },
      {
        name: "q2",
        type: "text",
      },
      {
        name: "q3",
        type: "text",
      },
      {
        name: "q4",
        type: "text",
      },
    ],
  };
  const survey = new SurveyModel(json);
  const tabulator = new Tabulator(survey, [], null);
  const tableContainer = document.createElement("div");
  mockTimeout();
  tabulator.render(tableContainer);
  tabulator["tabulatorTables"].moveColumn("q1", "q3", true);
  const trueOrder = ["q2", "q3", "q1", "q4"];
  const order = tabulator.columns.map((column) => column.name);
  expect(order).toEqual(trueOrder);
  restoreTimeout();
});

test("check that tabulator takes into account column's width", () => {
  const tabulator = new Tabulator(new SurveyModel(null), [], null);
  tabulator.columns = [
    {
      name: "q1",
      displayName: "q1",
      dataType: 0,
      isVisible: true,
      isPublic: true,
      location: 0,
      width: 50,
    },
    {
      name: "q2",
      displayName: "q2",
      dataType: 0,
      isVisible: true,
      isPublic: true,
      location: 0,
    },
  ] as any;
  var tabulatorColumns = tabulator.getColumns();
  expect(tabulatorColumns[1].width).toBe(50);
  expect(tabulatorColumns[1].widthShrink).toBe(0);
  expect(tabulatorColumns[2].width).toBe(undefined);
  expect(tabulatorColumns[2].widthShrink).toBe(1);
});

test("check that tabulator take into account column's width after layout (check widthShrink)", async () => {
  mockTimeout();
  const tabulator = new Tabulator(new SurveyModel(null), [], null);
  const rendered = new Promise((resolve) => {
    tabulator.onAfterRender.add((sender, options) => {
      resolve(options);
    });
  });
  tabulator.columns = [
    {
      name: "q1",
      displayName: "q1",
      dataType: 0,
      isVisible: true,
      isPublic: true,
      location: 0,
    },
  ] as any;
  tabulator.render(document.createElement("table"));
  await rendered;
  expect(tabulator.isRendered).toBe(true);
  const columnDefinitions = tabulator.tabulatorTables.getColumnDefinitions();
  expect(columnDefinitions[1].width).toBe(undefined);
  expect(columnDefinitions[1].widthShrink).toBe(1);
  tabulator.setColumnWidth("q1", 150);
  expect(columnDefinitions[1].width).toBe(150);
  expect(columnDefinitions[1].widthShrink).toBe(0);
  restoreTimeout();
});

test("check that tabulator take into account downloadRowRange option", () => {
  const tabulator = new Tabulator(new SurveyModel(null), [], null);
  tabulator.render(document.createElement("table"));
  expect(tabulator.tabulatorTables.options.downloadRowRange).toBe("all");
  (<any>tabulator).options.tabulatorOptions.downloadRowRange = "active";
  tabulator.render(document.createElement("table"));
  expect(tabulator.tabulatorTables.options.downloadRowRange).toBe("active");
});

test.each(["ar", "fa", "he", "ar-SA"])("tabulator uses rtl mode for %s", (locale) => {
  const prevLocale = localization.currentLocale;
  mockTimeout();
  try {
    const survey = new SurveyModel(json);
    survey.locale = locale;
    const container = document.createElement("div");
    const tabulator = new Tabulator(survey, [], null);
    tabulator.render(container);
    expect(container.getAttribute("dir")).toBe("rtl");
    expect(tabulator.tabulatorTables.options.textDirection).toBe("rtl");
    expect(container.querySelector(".tabulator").classList.contains("tabulator-rtl")).toBe(true);
  } finally {
    localization.currentLocale = prevLocale;
    restoreTimeout();
  }
});

test("tabulator stays ltr for english", () => {
  const prevLocale = localization.currentLocale;
  mockTimeout();
  try {
    const survey = new SurveyModel(json);
    survey.locale = "en";
    const container = document.createElement("div");
    const tabulator = new Tabulator(survey, [], null);
    tabulator.render(container);
    expect(container.hasAttribute("dir")).toBe(false);
    expect(tabulator.tabulatorTables.options.textDirection).toBe("auto");
    expect(container.querySelector(".tabulator").classList.contains("tabulator-rtl")).toBe(false);
  } finally {
    localization.currentLocale = prevLocale;
    restoreTimeout();
  }
});

test("tabulator textDirection option overrides rtl locale direction", () => {
  const prevLocale = localization.currentLocale;
  mockTimeout();
  try {
    const survey = new SurveyModel(json);
    survey.locale = "ar";
    const tabulator = new Tabulator(survey, [], { tabulatorOptions: { textDirection: "ltr" } });
    tabulator.render(document.createElement("div"));
    expect(tabulator.tabulatorTables.options.textDirection).toBe("ltr");
  } finally {
    localization.currentLocale = prevLocale;
    restoreTimeout();
  }
});

test("tabulator switches to rtl when the locale changes", () => {
  const prevLocale = localization.currentLocale;
  mockTimeout();
  try {
    const survey = new SurveyModel(json);
    const container = document.createElement("div");
    const tabulator = new Tabulator(survey, [], null);
    tabulator.render(container);
    expect(tabulator.tabulatorTables.options.textDirection).toBe("auto");
    tabulator.locale = "fa";
    expect(container.getAttribute("dir")).toBe("rtl");
    expect(tabulator.tabulatorTables.options.textDirection).toBe("rtl");
    expect(container.querySelector(".tabulator").classList.contains("tabulator-rtl")).toBe(true);
  } finally {
    localization.currentLocale = prevLocale;
    restoreTimeout();
  }
});

test("check that tabulator take into account downloadHiddenColumns option", () => {
  const tabulator = new Tabulator(new SurveyModel(null), [], null);
  tabulator.columns = [
    {
      name: "q1",
      displayName: "q1",
      dataType: 0,
      isVisible: true,
      isPublic: true,
      location: 0,
    },
  ] as any;
  mockTimeout();
  tabulator.render(document.createElement("table"));
  expect(tabulator.tabulatorTables.getColumnDefinitions()[1].download).toBe(undefined);
  (<any>tabulator).options.downloadHiddenColumns = true;
  tabulator.render(document.createElement("table"));

  expect(tabulator.tabulatorTables.getColumnDefinitions()[1].download).toBe(
    true
  );
  restoreTimeout();
});

test("check that action column doesn't export", () => {
  const tabulator = new Tabulator(new SurveyModel(null), [], null);
  mockTimeout();
  tabulator.render(document.createElement("table"));
  expect(tabulator.tabulatorTables.getColumnDefinitions()[0].download).toBe(
    false
  );
  (<any>tabulator).options.downloadHiddenColumns = true;
  tabulator.render(document.createElement("table"));
  expect(tabulator.tabulatorTables.getColumnDefinitions()[0].download).toBe(
    false
  );
  restoreTimeout();
});

test("useNamesAsTitles option", () => {
  const surveyJson = {
    questions: [
      {
        type: "text",
        name: "str",
        title: "String",
      },
    ],
  };
  const survey = new SurveyModel(surveyJson);

  let tabulator = new Tabulator(survey, [], null);
  let columns = <any>tabulator.getColumns();
  expect(JSON.parse(JSON.stringify(columns))).toEqual(
    [{ "headerSort": false, "download": false, "resizable": false, "minWidth": 56, "width": 56 }, { "field": "str", "title": "String", "widthShrink": 1, "visible": true, "headerSort": false, "formatter": "plaintext", minWidth: 384, "headerWordWrap": true }]
  );

  tabulator = new Tabulator(survey, [], <any>{ useNamesAsTitles: true });
  columns = <any>tabulator.getColumns();
  expect(JSON.parse(JSON.stringify(columns))).toEqual(
    [{ "headerSort": false, "download": false, "resizable": false, "minWidth": 56, "width": 56 }, { "field": "str", "title": "str", "widthShrink": 1, "visible": true, "headerSort": false, "formatter": "plaintext", minWidth: 384, "headerWordWrap": true }]
  );
});

test("check pdf options before download", async () => {
  const surveyJson = {
    questions: [
      {
        type: "text",
        name: "question 1",
      },
      {
        type: "text",
        name: "question 2",
      },
      {
        type: "text",
        name: "question 3",
      },
      {
        type: "text",
        name: "question 4",
      },
      {
        type: "text",
        name: "question 5",
      },
      {
        type: "text",
        name: "question 6",
      },
    ],
  };
  const survey = new SurveyModel(surveyJson);
  mockTimeout();
  const tabulator = new Tabulator(survey, [], null);
  const rendered = new Promise((resolve) => {
    tabulator.onAfterRender.add((sender, options) => {
      resolve(options);
    });
  });
  tabulator.render(document.createElement("div"));
  await rendered;
  expect(tabulator.isRendered).toBe(true);
  let options = tabulator["getDownloadOptions"]("pdf");
  expect(options.jsPDF.format).toEqual([595.28, 1120.32]);
  tabulator.setColumnVisibility("question 1", false);
  options = tabulator["getDownloadOptions"]("pdf");
  expect(options.jsPDF.format).toEqual([595.28, 933.6]);
  tabulator.setColumnVisibility("question 2", false);
  options = tabulator["getDownloadOptions"]("pdf");
  expect(options.jsPDF).toEqual(undefined); //a4 default format
  tabulator.setColumnVisibility("question 3", false);
  options = tabulator["getDownloadOptions"]("pdf");
  expect(options.jsPDF).toEqual(undefined); //a4 default format
  restoreTimeout();
});

test("image and file export formatter", () => {
  const surveyJson = {
    questions: [
      {
        type: "signaturepad",
        name: "signature",
        title:
          "Signature",
      },
      {
        type: "file",
        title: "Please upload your photo",
        name: "image"
      }
    ],
  };
  const survey = new SurveyModel(surveyJson);
  const data = [{
    signature: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA",
    "image": [
      { "name": "file1.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" },
      { "name": "file2.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" }]
  }];

  const tabulator = new Tabulator(survey, data, null);
  const columns = <any>tabulator.getColumns();
  const accessorDownload: any = columns[1].accessorDownload;

  const fileCell = accessorDownload(undefined, undefined, undefined, undefined, { getDefinition: () => ({ field: "image" }) }, { getData: () => { return { "surveyOriginalData": data[0] }; } });
  expect(fileCell).toBe("file1.png, file2.png");

  const imageCell = accessorDownload(undefined, data[0], undefined, undefined, { getDefinition: () => ({ field: "signature" }) }, { getData: () => { return { "surveyOriginalData": data[0] }; } });
  expect(imageCell).toBe("signature");

  // After state introduces an extra column, download accessor must still resolve columns via refreshed cache.
  tabulator.state = {
    ...tabulator.state,
    elements: [
      ...tabulator.state.elements,
      {
        name: "extra",
        displayName: "extra",
        dataType: ColumnDataType.Text,
        isVisible: true,
        isPublic: true,
        location: 0,
      }
    ]
  };
  expect(tabulator.getColumnByName("extra")?.name).toBe("extra");
  expect(tabulator.getColumnByName("image")?.name).toBe("image");
});
test("check getDataPosition returns correct index", () => {
  const surveyJson = {
    questions: [
      {
        type: "text",
        name: "question1",
      },
    ],
  };
  const survey = new SurveyModel(surveyJson);
  const tabulator = new Tabulator(survey, [
    {
      question1: "test1"
    },
    {
      question1: "test2"
    },
    {
      question1: "test3"
    }
  ], null);
  mockTimeout();
  tabulator.render(document.createElement("div"));
  tabulator.tabulatorTables.rowManager.activeRows.forEach(row => tabulator["rowFormatter"](row));
  const rows = tabulator.getCreatedRows();
  expect(rows[2].getDataPosition()).toBe(2);
  tabulator["data"].splice(0, 1);
  expect(rows[2].getDataPosition()).toBe(1);
  tabulator["data"].splice(0, 1);
  expect(rows[2].getDataPosition()).toBe(0);
  restoreTimeout();
});

test("Tabulator allowSorting option", () => {
  TableExtensions.registerExtension({
    location: "column",
    name: "sort",
    visibleIndex: 1,
    render: function (table: Table, options: any) {
      const ext = document.createElement("div");
      ext.className = "sorting";
      return ext;
    },
  } as any);
  let tabulator = new Tabulator(new SurveyModel({ questions: [{ type: "text", name: "q1" }] }), [], undefined as any);
  let tableExtensions = new TableExtensions(tabulator);

  let tableNode = document.createElement("div");
  tableExtensions.render(tableNode, "column");

  expect(tableNode.innerHTML).toContain("sorting");

  tabulator = new Tabulator(new SurveyModel({ questions: [{ type: "text", name: "q1" }] }), [], { allowSorting: false } as any);
  tableExtensions = new TableExtensions(tabulator);

  tableNode = document.createElement("div");
  tableExtensions.render(tableNode, "column");

  expect(tableNode.innerHTML.indexOf("sorting")).toBe(-1);

  TableExtensions.unregisterExtension("column", "sort");
});
test("setFilter", () => {
  const surveyJson = {
    questions: [
      {
        type: "signaturepad",
        name: "signature",
        title:
          "Signature",
      },
      {
        type: "file",
        title: "Please upload your photo",
        name: "image"
      }
    ],
  };
  const survey = new SurveyModel(surveyJson);
  const data = [{
    signature: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA",
    "image": [
      { "name": "file1.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" },
      { "name": "file2.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" }]
  }];

  const tabulator = new Tabulator(survey, data);
  let results = [];
  tabulator.tabulatorTables = {
    setFilter: (customFilter, params) => {
      results = [
        {
          signature: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA",
          "image": [
            { "name": "file1.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" },
            { "name": "file2.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" }],
          surveyOriginalData: {
            signature: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA",
            "image": [
              { "name": "file1.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" },
              { "name": "file2.png", "type": "image/png", "content": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAADICAYAAABS39xVAA" }],
          },
        },
        {},
        {
          kay: undefined
        },
        {
          kay: "valid"
        },
        {
          kay: null
        },
        {
          kay: 0
        },
        {
          kay: 1
        },
        {
          kay: true
        },
        {
          kay: NaN
        }
      ].map((row) => {
        return customFilter(row, params);
      }) as any;
    },
  } as any;
  tabulator.applyFilter("data:image/png;base64,");
  expect(results).toStrictEqual([
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
});

test("onStateChanged for question ready from choicesByUrl", async () => {
  const surveyJson = {
    "pages": [
      {
        "name": "page1",
        "elements": [
          {
            "type": "text",
            "name": "question1",
            "inputType": "number"
          },
          {
            "type": "dropdown",
            "name": "question3",
            "choices": [
              {
                "value": "Item 1",
              },
              {
                "value": "Item 2",
              }
            ]
          },
          {
            "type": "dropdown",
            "name": "question5",
            "choicesByUrl": {
              "url": "https://someurl.com?mode=counties",
              "valueName": "value",
              "titleName": "text"
            }
          },
        ]
      }
    ]
  };
  const survey = new SurveyModel(surveyJson);
  const tabulator = new Tabulator(survey, [{}, {}, {}, {}, {}, {}, {}, {}, {}, {}]);
  expect(tabulator["getColumns"]().length).toBe(4);
  let stateChangedCounter = 0;
  tabulator.onStateChanged.add((sender, options) => {
    stateChangedCounter++;
  });
  tabulator.render(document.createElement("div"));
  const allQuestions = survey.getAllQuestions();
  for(let index in allQuestions) {
    setTimeout(() => {
      allQuestions[index]["isReadyValue"] = true;
      allQuestions[index].onReadyChanged.fire(allQuestions[index], {
        question: allQuestions[index],
        isReady: true,
        oldIsReady: false,
      });
    }, 1);
    await allQuestions[index].waitForQuestionIsReady();
  }
  expect(stateChangedCounter).toBe(0);
});

test("check splitMultiSelectIntoColumns option in Tabulator", () => {
  const surveyJson = {
    questions: [
      {
        type: "checkbox",
        name: "fav_cars",
        title: "Favorite Cars",
        choices: [
          { value: "car1", text: "Car 1" },
          { value: "car2", text: "Car 2" },
          { value: "car3", text: "Car 3" }
        ]
      }
    ]
  };

  const survey = new SurveyModel(surveyJson);
  const data = [
    { fav_cars: ["car1", "car2"] },
    { fav_cars: ["car2"] },
    { fav_cars: [] }
  ];

  const tabulator = new Tabulator(survey, data, { splitMultiSelectIntoColumns: true });
  const columns = tabulator.getColumns();

  // First column is the actions column, next 3 are the flattened checkbox columns
  expect(columns.length).toBe(4);
  expect(columns[1].field).toBe("fav_cars.car1");
  expect(columns[1].title).toBe("Favorite Cars - Car 1");
  expect(columns[2].field).toBe("fav_cars.car2");
  expect(columns[2].title).toBe("Favorite Cars - Car 2");
  expect(columns[3].field).toBe("fav_cars.car3");
  expect(columns[3].title).toBe("Favorite Cars - Car 3");
});

test("check splitMultiSelectIntoColumns option with order mode in Tabulator", () => {
  const surveyJson = {
    questions: [
      {
        type: "checkbox",
        name: "fav_cars",
        title: "Favorite Cars",
        choices: [
          { value: "car1", text: "Car 1" },
          { value: "car2", text: "Car 2" },
          { value: "car3", text: "Car 3" }
        ]
      }
    ]
  };

  const survey = new SurveyModel(surveyJson);
  const data = [
    { fav_cars: ["car1", "car2"] },
    { fav_cars: ["car2"] },
    { fav_cars: [] }
  ];

  const tabulator = new Tabulator(survey, data, { splitMultiSelectIntoColumns: true, multiSelectColumnValueFormat: "selectionOrder" });
  const columns = tabulator.getColumns();

  // Verify columns are created correctly
  expect(columns.length).toBe(4);
  expect(columns[1].field).toBe("fav_cars.car1");
  expect(columns[2].field).toBe("fav_cars.car2");
  expect(columns[3].field).toBe("fav_cars.car3");
});

test("should default to nested tables disabled", () => {
  const json = { questions: [{ type: "text", name: "q1" }] };
  const survey = new SurveyModel(json);
  const tabulator = new Tabulator(survey, []);

  expect(tabulator.options.useNestedTables).toBeTruthy();
});

test("should allow enabling nested tables via options", () => {
  const json = { questions: [{ type: "text", name: "q1" }] };
  const survey = new SurveyModel(json);
  const tabulator = new Tabulator(survey, [], { useNestedTables: "tabulator" });

  expect(tabulator.options.useNestedTables).toBe("tabulator");
});

test("tabulator redraws on container width change outside of ResizeObserver callback (#420)", async () => {
  const observers: Array<{ callback: () => void, target: Element, disconnected: boolean }> = [];
  vi.stubGlobal("ResizeObserver", class {
    private entry: { callback: () => void, target: Element, disconnected: boolean };
    constructor(callback: () => void) {
      this.entry = { callback, target: null, disconnected: false };
      observers.push(this.entry);
    }
    observe(target: Element) { this.entry.target = target; }
    unobserve() { }
    disconnect() { this.entry.disconnected = true; }
  });
  const frames: Array<FrameRequestCallback> = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => { frames[handle - 1] = undefined; });
  const runFrames = () => frames.splice(0).forEach(callback => callback && callback(0));

  mockTimeout();
  const survey = new SurveyModel({ questions: [{ type: "text", name: "q1" }] });
  const tabulator = new Tabulator(survey, [{ q1: "a" }]);
  const rendered = new Promise((resolve) => {
    tabulator.onAfterRender.add(() => resolve(undefined));
  });
  tabulator.render(document.createElement("div"));
  await rendered;
  restoreTimeout();

  expect(tabulator.tabulatorTables.options.autoResize).toBe(false);
  const containerObserver = observers.filter(o => o.target === tabulator["tableContainer"]);
  expect(containerObserver.length).toBe(1);

  const container = tabulator["tableContainer"] as HTMLElement;
  let width = 0;
  Object.defineProperty(container, "clientWidth", { configurable: true, get: () => width });
  const redraw = vi.spyOn(tabulator.tabulatorTables, "redraw").mockImplementation(() => undefined);

  width = 500;
  containerObserver[0].callback();
  expect(redraw).toHaveBeenCalledTimes(0);
  runFrames();
  expect(redraw).toHaveBeenCalledTimes(1);

  containerObserver[0].callback();
  runFrames();
  expect(redraw).toHaveBeenCalledTimes(1);

  width = 400;
  containerObserver[0].callback();
  containerObserver[0].callback();
  runFrames();
  expect(redraw).toHaveBeenCalledTimes(2);

  tabulator.destroy();
  expect(containerObserver[0].disconnected).toBe(true);
  vi.unstubAllGlobals();
});

describe("Empty table placeholder", () => {
  const noMatchingResponses = "No responses match your search or filters.";
  const noDataToDisplay = "No data to display";
  const placeholderJson = { elements: [{ type: "text", name: "q1" }, { type: "text", name: "q2" }] };
  const responses = [{ q1: "alpha", q2: "one" }, { q1: "beta", q2: "two" }];
  let table: Tabulator;

  async function renderTable(data: any, options: any = {}): Promise<Tabulator> {
    const host = document.createElement("div");
    document.body.appendChild(host);
    table = new Tabulator(new SurveyModel(placeholderJson), data, options);
    table.render(host);
    await settle();
    return table;
  }
  // Tabulator builds the table and applies loaded data asynchronously
  const settle = () => new Promise(resolve => trueTimeout(resolve, 20));
  const getText = () => table["tableContainer"].querySelector(".tabulator-placeholder")?.textContent;

  // jsdom has no layout, and Tabulator does not render rows of an invisible table
  beforeEach(() => { vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(1000); });

  afterEach(() => {
    vi.restoreAllMocks();
    const host = table["renderResult"];
    table.destroy();
    host.remove();
    localization.currentLocale = "";
  });

  test("there are no responses", async () => {
    await renderTable([]);
    expect(getText()).toBe(noDataToDisplay);
  });

  test("search and column filters without matches", async () => {
    await renderTable(responses);
    expect(getText()).toBeUndefined();
    table.applyFilter("missing");
    expect(getText()).toBe(noMatchingResponses);
    table.applyFilter("");
    expect(getText()).toBeUndefined();
    table.applyColumnFilter("q1", "missing");
    expect(getText()).toBe(noMatchingResponses);
    table.applyColumnFilter("q1", "alpha");
    expect(getText()).toBeUndefined();
  });

  test("filters do not matter if there are no responses", async () => {
    await renderTable([]);
    table.applyFilter("missing");
    expect(getText()).toBe(noDataToDisplay);
    table.applyFilter("");
    expect(getText()).toBe(noDataToDisplay);
    table.applyColumnFilter("q1", "");
    expect(getText()).toBe(noDataToDisplay);
  });

  test("the last response is removed", async () => {
    await renderTable(responses);
    table.applyFilter("alpha");
    table.getCreatedRows().filter(row => (<any>row.getRowData()).q1 === "alpha")[0].remove();
    expect(getText()).toBe(noMatchingResponses);
    table.applyFilter("");
    expect(getText()).toBeUndefined();
    table.tabulatorTables.getRows()[0].delete();
    expect(getText()).toBe(noDataToDisplay);
  });

  test("remote data", async () => {
    let finishLoading: () => void;
    await renderTable(({ callback }: any) => {
      finishLoading = () => callback({ data: [], totalCount: 0 });
    });
    // a redraw while the first page is loading
    table.layout(true);
    expect(getText()?.trim()).toBe("");
    const load = async () => { await settle(); finishLoading(); await settle(); };
    await load();
    expect(getText()).toBe(noDataToDisplay);
    table.applyFilter("missing");
    await load();
    expect(getText()).toBe(noMatchingResponses);
    table.applyFilter("");
    await load();
    expect(getText()).toBe(noDataToDisplay);
    table.applyColumnFilter("q1", "missing");
    await load();
    expect(getText()).toBe(noMatchingResponses);
    table.applyColumnFilter("q1", "");
    await load();
    expect(getText()).toBe(noDataToDisplay);
    table.tabulatorTables.setFilter([[{ field: "q1", type: "like", value: "a" }, { field: "q2", type: "like", value: "" }]] as any);
    await load();
    expect(getText()).toBe(noMatchingResponses);
  });

  test("text follows the locale", async () => {
    localization.locales["de"].noDataToDisplay = "Keine Daten";
    try {
      await renderTable([]);
      table.locale = "de";
      await settle();
      expect(getText()).toBe("Keine Daten");
    } finally {
      delete localization.locales["de"].noDataToDisplay;
    }
  });

  test("tabulatorOptions.placeholder wins", async () => {
    await renderTable([], { tabulatorOptions: { placeholder: "Custom" } });
    expect(getText()).toBe("Custom");
  });
});

describe("no visible columns banner (#905)", () => {
  const twoColumnsJson = {
    questions: [
      { type: "text", name: "q1" },
      { type: "text", name: "q2" },
    ],
  };
  let tabulator: Tabulator;
  let target: HTMLElement;

  async function renderTable(columnsData: Array<any> = [], surveyJson: any = twoColumnsJson, data: Array<any> = [{ q1: "a", q2: "b" }]) {
    tabulator = new Tabulator(new SurveyModel(surveyJson), data, undefined, columnsData);
    target = document.createElement("div");
    document.body.appendChild(target);
    const rendered = new Promise((resolve) => {
      tabulator.onAfterRender.add(() => resolve(undefined));
    });
    tabulator.render(target);
    await rendered;
  }
  const getBannerTexts = () => Array.from(target.querySelectorAll(".sa-tabulator__no-visible-columns")).map(el => el.textContent);
  const isGridShown = () => (<HTMLElement>target.querySelector(".sa-tabulator__table-container")).style.display !== "none";
  const expectBanner = (text = "No columns to display.") => {
    expect(getBannerTexts()).toEqual([text]);
    expect(isGridShown()).toBe(false);
  };
  const expectGrid = () => {
    expect(getBannerTexts()).toEqual([]);
    expect(isGridShown()).toBe(true);
  };
  const hiddenColumnsData = () => [
    { name: "q1", displayName: "q1", dataType: 0, isVisible: false, isPublic: true, location: QuestionLocation.Column },
    { name: "q2", displayName: "q2", dataType: 0, isVisible: true, isPublic: true, location: QuestionLocation.Row },
  ];

  afterEach(() => {
    tabulator.destroy();
    target.remove();
    localization.currentLocale = "";
  });

  test("replaces the grid and keeps the toolbar when columnsData has no displayed column", async () => {
    await renderTable(hiddenColumnsData());
    expectBanner();
    expect(target.querySelector(".sa-tabulator__header .sa-table__show-column")).toBeTruthy();
  });

  test("is not rendered when there are visible columns", async () => {
    await renderTable();
    expectGrid();
  });

  test("follows setColumnVisibility", async () => {
    await renderTable();
    tabulator.setColumnVisibility("q1", false);
    expectGrid();
    tabulator.setColumnVisibility("q2", false);
    expectBanner();
    tabulator.setColumnVisibility("q2", true);
    expectGrid();
  });

  test("follows hideAllColumns and showAllColumns", async () => {
    await renderTable();
    tabulator.hideAllColumns();
    expectBanner();
    tabulator.showAllColumns();
    expectGrid();
  });

  test("follows setColumnLocation", async () => {
    await renderTable();
    tabulator.setColumnLocation("q1", QuestionLocation.Row);
    expectGrid();
    tabulator.setColumnLocation("q2", QuestionLocation.Row);
    expectBanner();
    tabulator.setColumnLocation("q1", QuestionLocation.Column);
    expectGrid();
  });

  test("is not rendered over a hidden column that was moved from the detail row to the grid", async () => {
    await renderTable([
      { ...hiddenColumnsData()[0], location: QuestionLocation.Row },
      { ...hiddenColumnsData()[1], location: QuestionLocation.Column },
    ]);
    tabulator.setColumnLocation("q1", QuestionLocation.Column);
    tabulator.setColumnVisibility("q2", false);
    expect(tabulator.tabulatorTables.getColumn("q1").isVisible()).toBe(true);
    expectGrid();
  });

  test("follows state and resetState", async () => {
    await renderTable();
    tabulator.state = <any>{ elements: hiddenColumnsData() };
    expectBanner();
    tabulator.resetState();
    expectGrid();
  });

  test("is localized", async () => {
    const deutsch = localization.locales["de"];
    localization.locales["de"] = { ...deutsch, noVisibleColumns: "Keine Spalten" };
    try {
      await renderTable(hiddenColumnsData());
      tabulator.locale = "de";
      expectBanner("Keine Spalten");
    } finally {
      localization.locales["de"] = deutsch;
    }
  });

  test("is rendered for a survey without columns and rows", async () => {
    await renderTable([], { questions: [] }, []);
    expectBanner();
  });
});

describe("full-text search looks only at what users can see", () => {
  const searchData = [
    { name: "Anna", city: "Paris", note: "blue" },
    { name: "Bob", city: "Annaberg", note: "green" },
    { name: "Carl", city: "Rome", note: "annex" },
    { name: "Dora", city: "Oslo", note: "red" },
    {},
  ];
  let tabulator: any;

  async function renderTable(data: any = searchData, options: any = {}) {
    const survey = new SurveyModel({
      questions: ["name", "city", "note"].map(name => ({ type: "text", name }))
    });
    tabulator = new Tabulator(survey, data, options);
    const rendered = new Promise<void>((resolve) => tabulator.onAfterRender.add(() => resolve()));
    tabulator.render(document.createElement("div"));
    await rendered;
    return tabulator;
  }
  const foundNames = () => tabulator.tabulatorTables.getData("active").map((row: any) => row.name);

  afterEach(() => {
    tabulator.destroy();
  });

  test("hidden columns are skipped", async () => {
    await renderTable();
    tabulator.setColumnVisibility("city", false);
    tabulator.applyFilter("ann");
    expect(foundNames()).toStrictEqual(["Anna", "Carl"]);
  });

  test("columns located in the detail row are searched, even if they are hidden as grid columns", async () => {
    await renderTable();
    tabulator.setColumnLocation("city", QuestionLocation.Row);
    tabulator.setColumnLocation("note", QuestionLocation.Row);
    tabulator.setColumnVisibility("note", false);
    tabulator.applyFilter("ann");
    expect(foundNames()).toStrictEqual(["Anna", "Bob", "Carl"]);
  });

  test("an empty search shows all rows, including rows without visible text", async () => {
    await renderTable();
    tabulator.applyFilter("ann");
    tabulator.applyFilter("");
    expect(foundNames().length).toBe(5);
    tabulator.hideAllColumns();
    expect(foundNames().length).toBe(5);
  });

  test("results are updated when column visibility changes", async () => {
    await renderTable();
    tabulator.applyFilter("ann");
    expect(foundNames()).toStrictEqual(["Anna", "Bob", "Carl"]);
    tabulator.setColumnVisibility("city", false);
    expect(foundNames()).toStrictEqual(["Anna", "Carl"]);
    tabulator.setColumnVisibility("city", true);
    expect(foundNames()).toStrictEqual(["Anna", "Bob", "Carl"]);
  });

  test("results are updated when column location changes", async () => {
    await renderTable();
    tabulator.setColumnVisibility("city", false);
    tabulator.applyFilter("ann");
    tabulator.setColumnLocation("city", QuestionLocation.Row);
    expect(foundNames()).toStrictEqual(["Anna", "Bob", "Carl"]);
  });

  test("results are updated once when all columns are hidden or shown", async () => {
    await renderTable();
    tabulator.applyFilter("ann");
    const refreshFilter = vi.spyOn(tabulator.tabulatorTables, "refreshFilter");
    tabulator.hideAllColumns();
    expect(foundNames()).toStrictEqual([]);
    expect(refreshFilter).toHaveBeenCalledTimes(1);
    tabulator.showAllColumns();
    expect(foundNames()).toStrictEqual(["Anna", "Bob", "Carl"]);
    expect(refreshFilter).toHaveBeenCalledTimes(2);
  });

  test("rows are not filtered again if there is no active search", async () => {
    await renderTable();
    const refreshFilter = vi.spyOn(tabulator.tabulatorTables, "refreshFilter");
    const changeColumns = () => {
      tabulator.setColumnVisibility("city", false);
      tabulator.setColumnLocation("note", QuestionLocation.Row);
      tabulator.hideAllColumns();
      tabulator.showAllColumns();
    };
    changeColumns();
    tabulator.applyFilter("ann");
    tabulator.applyFilter("");
    changeColumns();
    expect(refreshFilter).toHaveBeenCalledTimes(0);
  });

  test("a column filter replaces the search", async () => {
    await renderTable();
    tabulator.applyFilter("ann");
    tabulator.applyColumnFilter("note", "red");
    expect(foundNames()).toStrictEqual(["Dora"]);
    tabulator.setColumnVisibility("city", false);
    expect(foundNames()).toStrictEqual(["Dora"]);
  });

  test("the search doesn't come back after the table is re-rendered", async () => {
    await renderTable();
    tabulator.applyFilter("ann");
    const rendered = new Promise<void>((resolve) => tabulator.onAfterRender.add(() => resolve()));
    tabulator.refresh(true);
    await rendered;
    tabulator.setColumnVisibility("city", false);
    expect(foundNames().length).toBe(5);
  });

  test("the current page is kept while it exists", async () => {
    await renderTable(searchData, { pageSize: 1 });
    tabulator.applyFilter("ann");
    tabulator.setPageNumber(2);
    tabulator.setColumnVisibility("city", false);
    expect(foundNames()).toStrictEqual(["Anna", "Carl"]);
    expect(tabulator.getPageNumber()).toBe(2);
    tabulator.setColumnVisibility("note", false);
    expect(foundNames()).toStrictEqual(["Anna"]);
    expect(tabulator.getPageNumber()).toBe(1);
  });

  test("remote data: the search is passed to the data callback, column changes don't request data", async () => {
    const requests: Array<any> = [];
    await renderTable((params: any) => {
      requests.push(params);
      return Promise.resolve({ data: searchData, totalCount: searchData.length });
    });
    await vi.waitFor(() => expect(foundNames().length).toBe(5));
    tabulator.applyFilter("ann");
    await vi.waitFor(() => expect(requests.length).toBe(2));
    expect(requests[1].filter).toStrictEqual([{ field: expect.any(Function), type: { value: "ann" }, value: undefined }]);
    tabulator.setColumnVisibility("city", false);
    tabulator.setColumnLocation("note", QuestionLocation.Row);
    tabulator.hideAllColumns();
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(requests.length).toBe(2);
  });
});

describe("move a hidden column from the detail row to the grid", () => {
  let tabulator: Tabulator;
  let target: HTMLElement;

  async function renderTable(q1: any) {
    const survey = new SurveyModel({ elements: [{ type: "text", name: "q1" }, { type: "text", name: "q2" }] });
    tabulator = new Tabulator(survey, [{ q1: "a", q2: "b" }]);
    Object.assign(tabulator.getColumnByName("q1"), q1);
    target = document.createElement("div");
    const rendered = new Promise<void>(resolve => tabulator.onAfterRender.add(() => resolve()));
    tabulator.render(target);
    await rendered;
  }
  const isInGrid = () => tabulator.tabulatorTables.getColumn("q1").isVisible();

  afterEach(() => {
    tabulator.destroy();
  });

  test("the column becomes visible and stays in the grid after refresh", async () => {
    await renderTable({ isVisible: false, location: QuestionLocation.Row });
    const states: Array<any> = [];
    const visibilityChanges: Array<any> = [];
    tabulator.onStateChanged.add((_, state) => { states.push(state); });
    tabulator.onColumnsVisibilityChanged.add((_, options) => { visibilityChanges.push(options); });

    tabulator.setColumnLocation("q1", QuestionLocation.Column);
    expect(isInGrid()).toBe(true);
    expect(tabulator.getColumnByName("q1").isVisible).toBe(true);
    expect(visibilityChanges).toEqual([{ columnName: "q1", columnVisibility: true }]);
    expect(states.length).toBe(1);
    expect(states[0].elements[0]).toMatchObject({ name: "q1", isVisible: true, location: QuestionLocation.Column });

    const rendered = new Promise<void>(resolve => tabulator.onAfterRender.add(() => resolve()));
    tabulator.refresh(true);
    await rendered;
    expect(isInGrid()).toBe(true);
  });

  test("a hidden grid column stays hidden if its location doesn't change", async () => {
    await renderTable({ isVisible: false });
    tabulator.setColumnLocation("q1", QuestionLocation.Column);
    expect(isInGrid()).toBe(false);
    expect(tabulator.getColumnByName("q1").isVisible).toBe(false);
  });

  test("a visible column doesn't raise a visibility change", async () => {
    await renderTable({ location: QuestionLocation.Row });
    let counter = 0;
    tabulator.onColumnsVisibilityChanged.add(() => { counter++; });
    tabulator.setColumnLocation("q1", QuestionLocation.Column);
    expect(isInGrid()).toBe(true);
    expect(counter).toBe(0);
  });
});
