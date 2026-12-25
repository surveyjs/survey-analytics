// CSV export of DataGrid. The texts of the cells are the same as in the CSV export of Tabulator
import { SurveyModel } from "survey-core";
import { ColumnDataType, IColumn } from "./config";
import { formatNestedRows, getNestedColumns } from "./nested-text";

// Excel and other programs run a cell that starts with one of these characters as a formula
export function escapeCellFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
}

export function toCsv(titles: Array<string>, rows: Array<Array<string>>, delimiter: string = ","): string {
  const quote = (text: string) => "\"" + String(text).replace(/"/g, "\"\"") + "\"";
  return [titles, ...rows].map(row => row.map(quote).join(delimiter)).join("\r\n");
}

// text: the display text of the column for the response
export function getCsvCell(column: IColumn, response: any, text: any, survey: SurveyModel): string {
  if(column.dataType === ColumnDataType.Image) return column.name;
  // the mark of a selected item in a split multi-select column
  if(column.dataType === ColumnDataType.Html && text === "&#10004;") return "+";
  const files = response[column.name];
  if(column.dataType === ColumnDataType.FileLink && Array.isArray(files)) {
    return escapeCellFormula(files.map(file => file.name).join(", "));
  }
  if(column.dataType === ColumnDataType.NestedTable && Array.isArray(text)) {
    const question = survey.getQuestionByName(column.name);
    if(!question) return "";
    const nestedColumns = getNestedColumns(question).map(({ title, field }) => ({ title: column["processText"](title), field }));
    return formatNestedRows(nestedColumns, question, text);
  }
  // onGetQuestionValue can set a value of any type
  if(typeof text !== "string") {
    text = text === undefined || text === null ? "" : JSON.stringify(text);
  }
  return escapeCellFormula(text);
}

export function saveCsvFile(text: string, fileName: string): void {
  // the byte order mark makes Excel read the file as UTF-8
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // some browsers read the file after the click
  setTimeout(() => URL.revokeObjectURL(url));
}
