// Decides how each table column is shown in the DataGrid
import { ItemValue, Question, QuestionMatrixModel, QuestionSelectBase, Serializer, SurveyModel } from "survey-core";
import { CommentColumn, FlattenedCheckboxColumn, MatrixColumn, MatrixDropdownColumn } from "./columns";
import { IColumn } from "./config";
import { ITableOptions } from "./table-interfaces";

export interface IGridColumn {
  column: IColumn;
  field: string; // key in the record, matrix column name, and field name in requests
  path?: Array<string>; // place of the value in the response; undefined for a text column
  cell: any; // JSON of the matrix column
  detail: any; // JSON of the question in the details panel
}

// Questions of these types are shown in details, the table shows their text
const detailTypes = ["matrixdynamic", "paneldynamic", "file", "signaturepad"];
const choiceTypes = ["dropdown", "radiogroup", "checkbox", "tagbox"];
const choiceProperties = ["showOtherItem", "otherText", "showNoneItem", "noneText",
  "showRefuseItem", "refuseText", "showDontKnowItem", "dontKnowText"];

// Only these properties are copied, so conditions, validators and default values can't run in the grid
const copiedProperties: { [type: string]: Array<string> } = {
  text: ["inputType", "maskType", "maskSettings"],
  comment: [],
  boolean: ["labelTrue", "labelFalse", "valueTrue", "valueFalse"],
  rating: ["rateType", "rateValues", "rateMin", "rateMax", "rateStep"],
  slider: ["sliderType", "min", "max", "step"],
  expression: ["displayStyle", "currency", "minimumFractionDigits", "maximumFractionDigits"],
  dropdown: choiceProperties,
  radiogroup: choiceProperties,
  checkbox: choiceProperties,
  tagbox: choiceProperties,
};

// Conditions, validators, default values and expressions (they would replace stored values),
// removed from every element of a details question
const removedProperties = ["visible", "visibleIf", "enableIf", "requiredIf", "isRequired", "validators", "defaultValue",
  "defaultValueExpression", "defaultRowValue", "defaultPanelValue", "setValueIf", "setValueExpression", "resetValueIf",
  "rowsVisibleIf", "columnsVisibleIf", "templateVisibleIf", "choicesVisibleIf", "choicesEnableIf", "expression"];
const nestedCollections = ["columns", "rows", "items", "elements", "templateElements", "detailElements", "choices", "rateValues"];

interface IColumnSource {
  path: Array<string>;
  type: string;
  props: any;
}

export function getValueByPath(response: any, path: Array<string>): any {
  return path.reduce((value, key) => !!value && typeof value === "object" ? value[key] : undefined, response);
}

// The table shows a text made in the browser, not the value from the response
export function isTextColumn({ path, field, cell }: IGridColumn): boolean {
  return !path || cell.name !== field;
}

export function isDetailByDefault(column: IColumn): boolean {
  return !(column instanceof CommentColumn) && detailTypes.indexOf(getColumnQuestion(column)?.getType()) > -1;
}

// The question that holds the value of the column: the cell question for a multi-select matrix
export function getColumnQuestion(column: IColumn): Question {
  return column instanceof MatrixDropdownColumn ? column["col"].templateQuestion : column["question"];
}

export function getGridColumns(columns: Array<IColumn>, survey: SurveyModel, options: ITableOptions): Array<IGridColumn> {
  const takenNames = new Set<string>();
  const takeName = (name: string): string => {
    while(takenNames.has(name)) {
      name += "_text";
    }
    takenNames.add(name);
    return name;
  };

  return columns.map(column => {
    const title = column.displayName;
    const source = options.useValuesAsLabels ? undefined : getColumnSource(column, survey);
    if(!source || takenNames.has(source.path.join("."))) {
      const name = takeName(column.name);
      return { column, field: name, cell: { name, title, cellType: "text" }, detail: { name, title, type: "text" } };
    }

    const { path, type, props } = source;
    const field = takeName(path.join("."));
    const detail = { ...props, name: field, title, type };
    const cell = detailTypes.indexOf(type) > -1
      ? { name: takeName(column.name), title, cellType: "text" }
      : { ...props, name: field, title, cellType: type };
    return { column, field, path, cell, detail };
  });
}

// Returns undefined for a column that can only be shown as text
function getColumnSource(column: IColumn, survey: SurveyModel): IColumnSource {
  const owner: Question = column["question"];
  if(!owner || column instanceof CommentColumn || column instanceof FlattenedCheckboxColumn) return undefined;

  const path = getQuestionPath(owner, survey);
  if(column instanceof MatrixColumn) {
    const matrix = <QuestionMatrixModel>owner;
    path.push(String(column["row"].value));
    return { path, type: matrix.isMultiSelect ? "checkbox" : "dropdown", props: { choices: toChoices(matrix.columns) } };
  }
  const question = getColumnQuestion(column);
  let matrixChoices: Array<ItemValue> = [];
  if(column instanceof MatrixDropdownColumn) {
    matrixChoices = (<any>owner).choices;
    path.push(String(column["row"].value), question.getValueName());
  }

  const type = question.getType();
  if(detailTypes.indexOf(type) > -1) {
    return { path, type, props: getDetailProperties(question, survey) };
  }
  if(!copiedProperties[type]) return undefined;
  if(choiceTypes.indexOf(type) > -1 && hasForeignChoices(<QuestionSelectBase>question, column, survey)) return undefined;
  return { path, type, props: getCopiedProperties(question, matrixChoices) };
}

// Choices the grid can't have: they depend on the developer's survey events or on the last processed record,
// and survey-core doesn't load them from a URL for the cell question of a matrix column
function hasForeignChoices(question: QuestionSelectBase, column: IColumn, survey: SurveyModel): boolean {
  return question.choicesLazyLoadEnabled || !survey.onGetChoiceDisplayValue.isEmpty || !!question.choicesFromQuestion ||
    column instanceof MatrixDropdownColumn && !!question.choicesByUrl?.url;
}

// A question inside a composite stores its value in the composite, not in the survey
function getQuestionPath(question: Question, survey: SurveyModel): Array<string> {
  const path = [question.getValueName()];
  for(let data = (<any>question).data; !!data && data !== survey; data = data.data) {
    path.unshift(data.getValueName());
  }
  return path;
}

function toChoices(items: Array<ItemValue>): Array<{ value: any, text: string }> {
  return items.map(item => ({ value: item.value, text: item.text }));
}

function getCopiedProperties(question: Question, matrixChoices: Array<ItemValue>): any {
  const type = question.getType();
  const json = question.toJSON();
  const res: any = {};
  copiedProperties[type].forEach(name => {
    if(json[name] !== undefined) {
      res[name] = json[name];
    }
  });
  if(res.rateValues) {
    res.rateValues = toChoices((<any>question).rateValues);
  }
  if(choiceTypes.indexOf(type) > -1) {
    const select = <QuestionSelectBase>question;
    let choices = select.choices.length > 0 ? select.choices : matrixChoices;
    if(select.choicesByUrl?.url) {
      choices = select.visibleChoices.filter(item => !select.isBuiltInChoice(item) && !select.isSelectAllItem(item));
    }
    res.choices = toChoices(choices);
  }
  return res;
}

function getDetailProperties(question: Question, survey: SurveyModel): any {
  const res = question.toJSON();
  // only the question itself loses valueName, nested values are stored under it
  delete res.valueName;
  delete res.startWithNewLine;
  prepareNested(res, survey);
  if(question.getType() === "matrixdynamic") {
    res.rowCount = res.minRowCount = 0;
  } else if(question.getType() === "paneldynamic") {
    res.panelCount = res.minPanelCount = 0;
  }
  return res;
}

// Takes the JSON of a question, column, panel or choice; values are not touched
function prepareNested(json: any, survey: SurveyModel): void {
  if(!json || typeof json !== "object") return;
  removedProperties.forEach(name => delete json[name]);
  // the grid survey has no question to take the choices from
  const choicesOwner = json.choicesFromQuestion && survey.getQuestionByName(json.choicesFromQuestion);
  if(choicesOwner instanceof QuestionSelectBase) {
    delete json.choicesFromQuestion;
    json.choices = toChoices(choicesOwner.choices);
  }
  nestedCollections.forEach(name => {
    if(Array.isArray(json[name])) {
      // details show only answers
      json[name] = json[name].filter((item: any) => !Serializer.isDescendantOf(item?.type || item?.cellType, "nonvalue"));
      json[name].forEach((item: any) => prepareNested(item, survey));
    }
  });
}
