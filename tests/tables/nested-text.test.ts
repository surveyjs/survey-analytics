import { SurveyModel } from "survey-core";
import { formatNestedRows, getNestedColumns } from "../../src/tables/nested-text";
import { IColumn } from "../../src/tables/config";
import { Table } from "../../src/tables/table";

const json = {
  elements: [
    {
      type: "matrixdynamic",
      name: "orders",
      columns: [
        { name: "item", cellType: "dropdown", choices: [{ value: 1, text: "Pen" }] },
        { name: "qty", cellType: "text" },
      ],
    },
  ],
};

test("formatNestedRows writes a header and choice texts", () => {
  const q = new SurveyModel(json).getQuestionByName("orders");

  expect(formatNestedRows(getNestedColumns(q), q, [{ item: 1, qty: 2 }, { item: 1 }])).toBe("[item | qty]\nPen | 2\nPen | ");
});

class ReversedColumnsTable extends Table {
  protected createColumns(): Array<IColumn> {
    return super.createColumns().reverse();
  }
  public applyData(names: Array<string>): void {
    this.updateColumnsFromData(names.map(name => ({ name }) as any));
  }
  public applyFilter(): void { }
  public applyColumnFilter(): void { }
  public sortByColumn(): void { }
}

test("a table subclass can create columns and update them from data", () => {
  const survey = new SurveyModel({ elements: [{ type: "text", name: "first" }, { type: "text", name: "second" }] });
  const table = new ReversedColumnsTable(survey, []);
  expect(table.columns.map(c => c.name)).toEqual(["second", "first"]);

  table.applyData(["first", "second"]);
  expect(table.columns.map(c => c.name)).toEqual(["first", "second"]);
});
