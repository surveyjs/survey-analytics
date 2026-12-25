// Texts of nested tables (matrix and dynamic panel answers), shared by the table views
import { ItemValue, Question } from "survey-core";

export interface INestedColumn { title: string, field: string }

// Titles are returned as is, each table view processes them on its own
export function getNestedColumns(question: Question): Array<INestedColumn> {
  let items: any[] = [];
  if(question.getType() === "matrixdynamic") {
    items = (question as any).columns;
  } else if(question.getType() === "paneldynamic") {
    items = (question as any).template.questions;
  }
  return items.map((item: any) => ({
    title: item.title || item.name,
    field: item.name,
  }));
}

export function getNestedCellDisplayValue(question: Question, field: string, value: any): any {
  if(value === undefined || value === null) return value;
  let choices: any[];
  const questionType = question.getType();
  if(questionType === "paneldynamic") {
    const panelQuestion = question as any;
    const templateQuestion = panelQuestion.template.questions.find((q: any) => q.name === field);
    if(templateQuestion) {
      choices = templateQuestion.choices;
    }
  } else if(questionType === "matrixdynamic" || questionType === "matrixdropdown") {
    const matrixQuestion = question as any;
    const column = matrixQuestion.columns.find((col: any) => col.name === field);
    if(column) {
      choices = column.choices;
    }
  }
  if(choices && choices.length > 0) {
    if(Array.isArray(value)) {
      return value.map((v: any) => {
        const item = ItemValue.getItemByValue(choices, v);
        return item ? item.locText.textOrHtml : v;
      });
    }
    const item = ItemValue.getItemByValue(choices, value);
    if(item) {
      return item.locText.textOrHtml;
    }
  }
  return value;
}

// Text of a nested table cell as it is rendered: choice texts instead of values, objects as JSON
export function getNestedCellText(question: Question, field: string, value: any): string {
  const displayValue = question ? getNestedCellDisplayValue(question, field, value) : value;
  return displayValue !== undefined && displayValue !== null ? (typeof displayValue === "object" ? JSON.stringify(displayValue) : String(displayValue)) : "";
}

export function formatNestedRows(columns: Array<INestedColumn>, question: Question, rows: Array<any>): string {
  if(!Array.isArray(rows) || rows.length === 0) {
    return "";
  }

  const header = columns.map(col => col.title).join(" | ");
  const lines = rows.map(rowData => {
    return columns.map(col => getNestedCellText(question, col.field, rowData[col.field])).join(" | ");
  });

  return `[${header}]\n${lines.join("\n")}`;
}
