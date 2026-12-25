import { ComponentCollection, ItemValue, settings, SurveyModel } from "survey-core";
import { getGridColumns, getValueByPath, IGridColumn, isDetailByDefault } from "../../src/tables/datagrid-columns";
import { ITableOptions } from "../../src/tables/table-interfaces";
import { Table } from "../../src/tables/table";

class TestTable extends Table {
  public applyFilter(): void { }
  public applyColumnFilter(): void { }
  public sortByColumn(): void { }
}

function map(elements: Array<any>, options: ITableOptions = {}, setup?: (survey: SurveyModel) => void) {
  const survey = new SurveyModel({ elements });
  setup?.(survey);
  const table = new TestTable(survey, [], options);
  return getGridColumns(table.columns, survey, options);
}

function createGrid(columns: Array<IGridColumn>, record: any) {
  const survey = new SurveyModel({ elements: [{ type: "matrixdynamic", name: "grid", rowCount: 0, columns: columns.map(c => c.cell) }] });
  survey.data = { grid: [record] };
  return (survey.getQuestionByName("grid") as any).visibleRows[0];
}

const choices = [{ value: 1, text: "A" }];

test.each([
  { type: "text", inputType: "number" },
  { type: "comment" },
  { type: "boolean", labelTrue: "Yep", valueTrue: "y", valueFalse: "n" },
  { type: "rating", rateMax: 7 },
  { type: "slider", min: 1, max: 9, step: 2 },
  { type: "expression", displayStyle: "currency", currency: "EUR" },
])("$type keeps its type and properties", (json) => {
  const [column] = map([{ name: "q", title: "Question", ...json }]);

  const { type, ...props } = json;
  expect(column.field).toBe("q");
  expect(column.path).toEqual(["q"]);
  expect(column.cell).toEqual({ name: "q", title: "Question", cellType: type, ...props });
  expect(column.detail).toEqual({ name: "q", title: "Question", type, ...props });
});

test.each(["dropdown", "radiogroup", "checkbox", "tagbox"])("%s keeps its type and choices", (type) => {
  const [column] = map([{ type, name: "q", choices, showOtherItem: true, otherText: "Else", showNoneItem: true, noneText: "No" }]);

  expect(column.cell).toEqual({ name: "q", title: "q", cellType: type, choices, showOtherItem: true, otherText: "Else", showNoneItem: true, noneText: "No" });
});

// no network in tests
beforeAll(() => { settings.web.onBeforeRequestChoices = (_, options) => { options.request.send = () => { }; }; });
afterAll(() => { settings.web.onBeforeRequestChoices = undefined; });

function getShownText(elements: Array<any>, record: any, field: string) {
  const survey = new SurveyModel({ elements });
  const table = new TestTable(survey, [record], {});
  table.refresh(true);
  const column = getGridColumns(table.columns, survey, {}).filter(c => c.field === field)[0];
  const value = table.getTableData()[0][column.column.name];
  return createGrid([column], { [column.field]: value }).cells[0].question.displayValue;
}

test("choices from another question become text", () => {
  const elements = [
    { type: "checkbox", name: "source", choices: [{ value: 1, text: "A" }, { value: 2, text: "B" }] },
    { type: "dropdown", name: "q", choicesFromQuestion: "source", choicesFromQuestionMode: "selected" },
  ];
  const column = map(elements)[1];

  expect(column.cell.cellType).toBe("text");
  expect(column.path).toBeUndefined();
  expect(getShownText(elements, { source: [2], q: 2 }, "q")).toBe("B");
});

test("matrix cells with choices from a URL or another question become text", () => {
  const elements = [
    { type: "checkbox", name: "source", choices: [{ value: 1, text: "A" }, { value: 2, text: "B" }] },
    {
      type: "matrixdropdown", name: "m", rows: ["row1"], choices,
      columns: [{ name: "fromQuestion", choicesFromQuestion: "source" }, { name: "fromUrl", choicesByUrl: { url: "x" } }],
    },
  ];
  const columns = map(elements).slice(1);

  expect(columns.map(c => [c.cell.cellType, c.path])).toEqual([["text", undefined], ["text", undefined]]);
  expect(getShownText(elements, { source: [2], m: { row1: { fromQuestion: 2 } } }, "m.row1.fromQuestion")).toBe("B");
});

test("choices from a URL are taken without built-in items", () => {
  const [column] = map(
    [{ type: "checkbox", name: "q", choicesByUrl: { url: "x" }, showOtherItem: true, showSelectAllItem: true }], {},
    survey => {
      const question = <any>survey.getQuestionByName("q");
      const items = [question.selectAllItem, new ItemValue(1, "A"), question.otherItem];
      Object.defineProperty(question, "visibleChoices", { get: () => items });
    });

  expect(column.cell.cellType).toBe("checkbox");
  expect(column.cell.choices).toEqual(choices);
});

test("single-select matrix gives one column per row", () => {
  const columns = map([{ type: "matrix", name: "quality", rows: ["price", "speed"], columns: [{ value: 1, text: "Bad" }] }]);

  expect(columns.map(c => c.field)).toEqual(["quality.price", "quality.speed"]);
});

test("matrix row", () => {
  const json = { type: "matrix", name: "quality", rows: ["price"], columns: [{ value: 1, text: "Bad" }, "good"] };
  const [column] = map([json]);

  expect(column.field).toBe("quality.price");
  expect(column.path).toEqual(["quality", "price"]);
  expect(column.cell.cellType).toBe("dropdown");
  expect(column.cell.choices).toEqual([{ value: 1, text: "Bad" }, { value: "good", text: "good" }]);
  expect(createGrid([column], { "quality.price": 1 }).cells[0].question.displayValue).toBe("Bad");
  expect(map([{ ...json, cellType: "checkbox" }])[0].cell.cellType).toBe("checkbox");
});

test("matrixdropdown cell", () => {
  const [first, second] = map([{
    type: "matrixdropdown", name: "m", rows: ["row1"], choices,
    columns: [{ name: "col1" }, { name: "col2", cellType: "boolean", valueName: "flag" }],
  }]);

  expect(first.field).toBe("m.row1.col1");
  expect(first.path).toEqual(["m", "row1", "col1"]);
  expect(first.cell.cellType).toBe("dropdown");
  expect(first.cell.choices).toEqual(choices);
  expect(second.path).toEqual(["m", "row1", "flag"]);
  expect(second.cell.cellType).toBe("boolean");
});

test("valueName is used as the field", () => {
  const [column] = map([{ type: "text", name: "z", valueName: "zz" }]);

  expect(column.field).toBe("zz");
  expect(column.column.name).toBe("z");
  expect(column.cell.name).toBe("zz");
});

test("composite question", () => {
  ComponentCollection.Instance.add({ name: "gridaddress", elementsJSON: [{ type: "text", name: "city" }] });
  try {
    const [column] = map([{ type: "gridaddress", name: "address" }]);

    expect(column.field).toBe("address.city");
    expect(column.path).toEqual(["address", "city"]);
  } finally {
    ComponentCollection.Instance.clear();
  }
});

test("custom question types are text", () => {
  ComponentCollection.Instance.add({ name: "gridcustom", questionJSON: { type: "dropdown", choices: [1] } });
  try {
    const [column] = map([{ type: "gridcustom", name: "q" }]);

    expect(column.path).toBeUndefined();
    expect(column.cell.cellType).toBe("text");
  } finally {
    ComponentCollection.Instance.clear();
  }
});

test("comments, Other text and unsupported types are text", () => {
  const columns = map([
    { type: "dropdown", name: "q", choices, showCommentArea: true },
    { type: "dropdown", name: "o", choices, showOtherItem: true, storeOthersAsComment: true },
    { type: "ranking", name: "r", choices },
  ]);

  expect(columns.map(c => [c.field, c.cell.cellType])).toEqual([["q", "dropdown"], ["q-Comment", "text"], ["o", "dropdown"], ["o-Comment", "text"], ["r", "text"]]);
  expect(columns[1].path).toBeUndefined();
  expect(columns[1].detail).toEqual({ name: "q-Comment", title: columns[1].column.displayName, type: "text" });
});

test("split checkboxes and saved custom columns are text", () => {
  const split = map([{ type: "checkbox", name: "q", choices }], { splitMultiSelectIntoColumns: true });
  expect(split[0].cell).toEqual({ name: "q.1", title: "q - A", cellType: "text" });

  const survey = new SurveyModel();
  const table = new TestTable(survey, []);
  table.state = { elements: [{ name: "extra", displayName: "Extra" } as any] };
  expect(getGridColumns(table.columns, survey, {})[0].cell).toEqual({ name: "extra", title: "Extra", cellType: "text" });
});

test.each([
  { type: "matrixdynamic", columns: [{ name: "a" }], rowCount: 2, minRowCount: 1 },
  { type: "paneldynamic", templateElements: [{ type: "text", name: "a" }], panelCount: 2, minPanelCount: 1 },
  { type: "file" },
  { type: "signaturepad" },
])("$type shows text in the table and the question in details", (json) => {
  const [column] = map([{
    name: "q", valueName: "v", visibleIf: "false", enableIf: "false", requiredIf: "false", isRequired: true,
    validators: [{ type: "expressionvalidator" }], defaultValueExpression: "1", setValueIf: "true",
    setValueExpression: "1", resetValueIf: "true", startWithNewLine: false, ...json,
  }]);

  expect(column.field).toBe("v");
  expect(column.path).toEqual(["v"]);
  expect(column.cell).toEqual({ name: "q", title: "q", cellType: "text" });
  expect(column.detail).toMatchObject({ type: json.type, name: "v", title: "q" });
  ["valueName", "visibleIf", "enableIf", "requiredIf", "isRequired", "validators", "defaultValueExpression",
    "setValueIf", "setValueExpression", "resetValueIf", "startWithNewLine"].forEach(key => expect(column.detail).not.toHaveProperty(key));
  Object.keys(json).filter(key => /Count$/.test(key)).forEach(key => expect(column.detail[key]).toBe(0));
  expect(isDetailByDefault(column.column)).toBe(true);
});

function createDetails(column: IGridColumn, value: any) {
  const survey = new SurveyModel({ elements: [column.detail] });
  survey.data = { [column.field]: value };
  return <any>survey.getQuestionByName(column.field);
}

test.each([
  { type: "matrixdynamic", columns: [{ name: "a" }] },
  { type: "paneldynamic", templateElements: [{ type: "text", name: "a" }] },
  { type: "file" },
  { type: "signaturepad" },
])("a conditional $type is visible in details", (json) => {
  const [column] = map([{ name: "q", visibleIf: "false", ...json }]);

  expect(createDetails(column, undefined).isVisible).toBe(true);
});

const hidden = {
  visible: false, visibleIf: "{x}=1", enableIf: "{x}=1", requiredIf: "{x}=1", isRequired: true,
  validators: [{ type: "expressionvalidator" }], defaultValue: "d", defaultValueExpression: "'d'", setValueIf: "true",
  setValueExpression: "'d'", resetValueIf: "true",
};
const hiddenChoices = [{ value: { visibleIf: "kept" }, text: "A", visibleIf: "{x}=1", enableIf: "{x}=1" }];

test("nested columns of a dynamic matrix have no conditions", () => {
  const [column] = map([{
    type: "matrixdynamic", name: "q", columnsVisibleIf: "{x}=1", rowsVisibleIf: "{x}=1",
    columns: [{ name: "a", cellType: "text", valueName: "va", ...hidden }, { name: "b", cellType: "dropdown", choices: hiddenChoices }],
    detailPanelMode: "underRow", detailElements: [{ type: "text", name: "d", ...hidden }],
  }]);
  const question = createDetails(column, [{ va: "1" }]);
  const row = question.visibleRows[0];
  row.showDetailPanel();

  expect(row.cells.map((c: any) => [c.question.name, c.question.isVisible])).toEqual([["a", true], ["b", true]]);
  expect(row.cells[0].question.value).toBe("1");
  expect(row.detailPanel.questions[0].isVisible).toBe(true);
  expect(column.detail.columns[1].choices).toEqual([{ value: { visibleIf: "kept" }, text: "A" }]);
  expect(JSON.stringify(column.detail)).not.toMatch(/\{x\}|validators|defaultValue|setValue|resetValueIf|isRequired/);
});

test("nested elements of a dynamic panel have no conditions", () => {
  const [column] = map([{
    type: "paneldynamic", name: "q", templateVisibleIf: "{x}=1",
    templateElements: [{
      type: "panel", name: "p", visibleIf: "{x}=1", elements: [
        { type: "text", name: "a", valueName: "va", ...hidden },
        { type: "checkbox", name: "b", choices: hiddenChoices, choicesVisibleIf: "{x}=1", choicesEnableIf: "{x}=1" },
      ],
    }],
  }]);
  const question = createDetails(column, [{ va: "1" }]);
  const panel = question.visiblePanels[0];
  const nested = panel.getQuestionByName("a");

  expect([nested.isVisible, nested.value]).toEqual([true, "1"]);
  expect(panel.getQuestionByName("b").visibleChoices.length).toBe(1);
  expect(JSON.stringify(column.detail)).not.toMatch(/\{x\}|validators|defaultValue|setValue|resetValueIf|isRequired/);
});

test("nested expressions of details questions show the stored value", () => {
  const [matrix, panel] = map([
    {
      type: "matrixdynamic", name: "m",
      columns: [{ name: "a", cellType: "expression", expression: "{x}+1", totalType: "sum", totalExpression: "sumInArray({m}, 'a')" }],
    },
    { type: "paneldynamic", name: "p", templateElements: [{ type: "expression", name: "a", expression: "{x}+1" }] },
  ]);
  const row = createDetails(matrix, [{ a: 5 }]).visibleRows[0];
  const nested = createDetails(panel, [{ a: 5 }]).visiblePanels[0].getQuestionByName("a");

  expect(row.cells[0].question.value).toBe(5);
  expect(nested.value).toBe(5);
  expect(matrix.detail.columns[0]).toMatchObject({ totalType: "sum", totalExpression: "sumInArray({m}, 'a')" });
});

describe("elements without a value are not shown in details", () => {
  const html = { type: "html", name: "h", html: "<b>{panel.a}</b>" };
  const image = { type: "image", name: "i", imageLink: "{panel.a}" };
  const getNames = (questions: Array<any>) => questions.map(question => question.name);

  test("in a dynamic panel", () => {
    const [column] = map([{ type: "paneldynamic", name: "q", templateElements: [{ type: "text", name: "a" }, html, image, { type: "comment", name: "b" }] }]);

    expect(getNames(createDetails(column, [{ a: "1" }]).visiblePanels[0].questions)).toEqual(["a", "b"]);
  });

  test("in the detail panel of a dynamic matrix", () => {
    const [column] = map([{
      type: "matrixdynamic", name: "q", columns: [{ name: "a", cellType: "text" }],
      detailPanelMode: "underRow", detailElements: [html, { type: "text", name: "b" }, image],
    }]);
    const row = createDetails(column, [{ a: "1", b: "2" }]).visibleRows[0];
    row.showDetailPanel();

    expect(getNames(row.detailPanel.questions)).toEqual(["b"]);
  });

  test("in nested panels", () => {
    const [column] = map([{
      type: "paneldynamic", name: "q", templateElements: [
        { type: "panel", name: "p", elements: [html, { type: "text", name: "a" }] },
        { type: "paneldynamic", name: "d", templateElements: [{ type: "text", name: "c" }, html] },
      ],
    }]);
    const panel = createDetails(column, [{ a: "1", d: [{ c: "2" }] }]).visiblePanels[0];

    expect(getNames(panel.questions)).toEqual(["a", "d"]);
    expect(getNames(panel.getQuestionByName("d").visiblePanels[0].questions)).toEqual(["c"]);
  });

  test("in the cells of a dynamic matrix", () => {
    const [column] = map([{ type: "matrixdynamic", name: "q", columns: [{ name: "a", cellType: "text" }, { name: "h", cellType: "html" }, { name: "b" }] }]);

    expect(getNames(createDetails(column, [{ a: "1" }]).visibleRows[0].cells.map((cell: any) => cell.question))).toEqual(["a", "b"]);
  });
});

test("Refuse and Don't know items keep their texts", () => {
  const items = { showRefuseItem: true, refuseText: "Pass", showDontKnowItem: true, dontKnowText: "No idea" };
  const [column] = map([{ type: "radiogroup", name: "q", choices, ...items }]);

  expect(column.cell).toMatchObject(items);
  expect(column.detail).toMatchObject(items);
});

test("cell and detail names of a details question differ", () => {
  const [column] = map([{ type: "file", name: "q" }]);

  expect(column.field).toBe("q");
  expect(column.detail.name).toBe("q");
  expect(column.cell.name).toBe("q_text");
});

test("other columns are not in details by default", () => {
  const columns = map([{ type: "text", name: "q" }, { type: "file", name: "f", showCommentArea: true }]);

  expect(columns.map(c => isDetailByDefault(c.column))).toEqual([false, true, false]);
});

test("a file cell of a matrix is in details by default", () => {
  const [column] = map([{ type: "matrixdropdown", name: "m", rows: ["row1"], columns: [{ name: "col1", cellType: "file" }] }]);

  expect(column.cell.cellType).toBe("text");
  expect(column.detail).toMatchObject({ type: "file", name: "m.row1.col1" });
  expect(isDetailByDefault(column.column)).toBe(true);
});

test("two questions with one valueName", () => {
  const columns = map([{ type: "text", name: "z", valueName: "zz" }, { type: "text", name: "second", valueName: "zz" }]);

  expect(columns.map(c => c.field)).toEqual(["zz", "second"]);
  expect(columns[1].path).toBeUndefined();
});

test("a text column never repeats a taken name", () => {
  const columns = map([{ type: "text", name: "b", valueName: "a" }, { type: "text", name: "a" }]);

  expect(columns.map(c => c.field)).toEqual(["a", "a_text"]);
});

test("conditions and defaults are not copied", () => {
  const [column, rating] = map([
    {
      type: "dropdown", name: "q", visibleIf: "false", enableIf: "false", isRequired: true, defaultValue: 1,
      validators: [{ type: "expressionvalidator" }], choices: [{ value: 1, text: "A", visibleIf: "false" }],
    },
    { type: "rating", name: "r", defaultValue: 1, rateValues: [{ value: 1, text: "A", visibleIf: "false" }] },
  ]);

  expect(column.cell).toEqual({ name: "q", title: "q", cellType: "dropdown", choices });
  expect(column.detail).toEqual({ name: "q", title: "q", type: "dropdown", choices });
  expect(rating.cell).toEqual({ name: "r", title: "r", cellType: "rating", rateValues: choices });
});

test("nested questions of choices are not copied", () => {
  const columns = map([{ type: "radiogroup", name: "q", choices: [{ value: 1, text: "A", elements: [{ type: "text", name: "inner" }] }] }]);

  expect(columns[0].cell.choices).toEqual(choices);
  expect(columns[1].path).toEqual(["inner"]);
});

test("lazy loading choices become text", () => {
  const [column] = map([{ type: "dropdown", name: "q", choicesLazyLoadEnabled: true }]);

  expect(column.cell.cellType).toBe("text");
  expect(column.path).toBeUndefined();
});

test("choice texts from survey events become text", () => {
  const columns = map(
    [{ type: "dropdown", name: "q", choices }, { type: "text", name: "t" }], {},
    survey => survey.onGetChoiceDisplayValue.add(() => { }));

  expect(columns.map(c => c.cell.cellType)).toEqual(["text", "text"]);
  expect(columns.map(c => !!c.path)).toEqual([false, true]);
});

test("useValuesAsLabels makes all columns text", () => {
  const columns = map([{ type: "dropdown", name: "q", choices }, { type: "file", name: "f" }], { useValuesAsLabels: true });

  expect(columns.map(c => [c.field, c.path, c.cell.cellType, c.detail.type])).toEqual([["q", undefined, "text", "text"], ["f", undefined, "text", "text"]]);
});

test("a value missing from choices is shown as is", () => {
  const row = createGrid(map([{ type: "dropdown", name: "q", choices }]), { q: "old" });

  expect(row.cells[0].question.displayValue).toBe("old");
});

test("getValueByPath", () => {
  const response = { a: { b: 0 }, c: "text" };

  expect(getValueByPath(response, ["a", "b"])).toBe(0);
  expect(getValueByPath(response, ["a", "x"])).toBeUndefined();
  expect(getValueByPath(response, ["x", "b"])).toBeUndefined();
  expect(getValueByPath(response, ["c", "length"])).toBeUndefined();
  expect(getValueByPath(undefined, ["a"])).toBeUndefined();
});
