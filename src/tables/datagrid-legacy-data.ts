// Makes data loading functions, written for Tabulator, work as a survey-core data source
import { FilterTreeCondition, IDataSource, toFilterTree } from "survey-core";
import { GetDataFn, TabulatorFilter } from "./table";

const filterTypes: { [operator: string]: string } = {
  equal: "=",
  notequal: "!=",
  contains: "like",
  less: "<",
  lessorequal: "<=",
  greater: ">",
  greaterorequal: ">=",
  anyof: "in",
};

export const legacyOperators: Array<string> = Object.keys(filterTypes);

// cell: JSON of the matrix column. An empty list means that the field can't be filtered
export function getLegacyOperators(cell: any): Array<string> {
  // other operators compare the whole list, and survey-core can't send such conditions
  if(cell.cellType === "checkbox" || cell.cellType === "tagbox") return ["contains", "anyof"];
  if(cell.sliderType === "range") return [];
  return legacyOperators;
}

export function toLegacyFilter(filter: string, getColumnName: (field: string) => string): Array<TabulatorFilter> {
  const tree: any = toFilterTree(filter);
  if(!tree) return [];
  const conditions: Array<FilterTreeCondition> = tree.and || [tree];
  return conditions.map(({ field, op, value }) => {
    if(!filterTypes[op]) {
      throw new Error("This filter can't be sent to a data loading function. Use an IDataSource object.");
    }
    return { field: getColumnName(field), type: filterTypes[op], value };
  });
}

export function createLegacyDataSource(getData: GetDataFn, getColumnName: (field: string) => string): IDataSource {
  // by filters, because the filter dialog also reads the source to count responses
  const totals: { [filter: string]: number } = {};
  return {
    capabilities: { paging: true, filtering: true, sorting: true },
    read: ({ skip, take, filter, sort }) => new Promise<any>((resolve, reject) => {
      if(!take && totals[filter] === 0) {
        resolve({ data: [], totalCount: 0 });
        return;
      }
      const limit = take || totals[filter];
      if(typeof limit !== "number") {
        throw new Error(filter in totals ?
          "All responses can't be requested: the data loading function has to return totalCount." :
          "All responses can't be requested: the number of responses is not known yet.");
      }
      const callback = (answer: any) => {
        if(answer?.error) {
          reject(answer.error);
        } else if(!Array.isArray(answer?.data)) {
          reject(new Error("The data loading function returned no data array."));
        } else {
          resolve(answer);
        }
      };
      const result: any = getData({
        offset: skip,
        limit,
        filter: toLegacyFilter(filter, getColumnName),
        sort: sort.map(({ field, direction }) => ({ field: getColumnName(field), direction })),
        callback,
      });
      if(typeof result?.then === "function") {
        // an async function that uses the callback returns a promise without an answer
        result.then((answer: any) => { if(answer) callback(answer); }, reject);
      } else if(result?.data || result?.error) {
        // the answer itself. Other values, such as a timer id, mean that the callback is used
        callback(result);
      }
    }).then(({ data, totalCount }) => {
      totals[filter] = totalCount;
      return { records: data, total: totalCount };
    }),
  };
}
