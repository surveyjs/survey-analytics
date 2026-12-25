import { Helpers } from "survey-core";
import { getNestedDataRows } from "./statisticCalculators";

export function countAnswered(responses: Array<any>, dataNames: Array<string>, dataPath?: string): number {
  return responses.filter(response =>
    !!response && getNestedDataRows(response, dataPath).some(row => dataNames.some(name => !Helpers.isValueEmpty(row?.[name])))
  ).length;
}
