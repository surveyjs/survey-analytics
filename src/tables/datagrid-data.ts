// Creates the DataGrid records from survey responses
import { IColumn } from "./config";
import { getColumnQuestion, getValueByPath, IGridColumn, isDetailByDefault } from "./datagrid-columns";
import { formatNestedRows, getNestedColumns } from "./nested-text";

export const responseKey = "surveyOriginalData";
// identifies a record: survey-core gives only copies of records
export const rowIdKey = "surveyRowId";
// texts changed by onGetQuestionValue
export const gridTextsKey = "surveyGridTexts";

// texts: display texts by column names
export function createRecord(response: any, texts: any, gridColumns: Array<IGridColumn>): any {
  const record: any = { [responseKey]: response };
  gridColumns.forEach(({ column, field, path, cell }) => {
    if(path) {
      record[field] = getValueByPath(response, path);
    }
    if(!path || cell.name !== field) {
      record[cell.name] = getText(column, response, texts[column.name], path);
    }
  });
  return record;
}

function getText(column: IColumn, response: any, text: any, path: Array<string>): any {
  if(!isDetailByDefault(column)) {
    return text === "&#10004;" ? "\u2714" : text;
  }
  const question = getColumnQuestion(column);
  const type = question.getType();
  if(type === "signaturepad") return "";

  const value = getValueByPath(response, path || [question.getValueName()]);
  if(type === "file") {
    return Array.isArray(value) ? value.map(file => file.name).join(", ") : "";
  }
  const nestedColumns = getNestedColumns(question).map(({ title, field }) => ({ title: column["processText"](title), field }));
  // the text is an array of rows if nested tables are used, onGetQuestionValue can replace it
  return formatNestedRows(nestedColumns, question, Array.isArray(text) ? text : value);
}
