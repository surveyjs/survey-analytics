import { Db, Document } from "mongodb";
import { roundSummary, transformers, transformPivotSummaries } from "./result-transformers";
import { createMatchStage, createPipeline } from "./pipelines";
import { createFilterConditions, IFilterItem } from "./filters";
import { checkAggregation, checkField, createSeriesSummary, createSummaryPipeline, ISummary, ISummarySeries } from "./summaries";

export type { IFilterItem, ISummarySeries };

export interface ISummaryRequestOptions {
  allowedFilterFields?: Array<string>;
  // A MongoDB condition that always applies. It is trusted: never build it from browser input.
  requiredFilter?: Document;
}

export interface ISummaryOptions extends ISummaryRequestOptions {
  // For gauges, bullet charts, and cards
  aggregation?: string;
  // From 0 to 100. 90 by default
  percentile?: number;
  // For pivot charts
  categoryField?: string;
  series?: Array<ISummarySeries>;
}

export class MongoDbAdapter {
  constructor(private db: Db, private getId: () => string) {
  }

  create(collectionName: string, object) {
    object.id = object.id || this.getId();
    return new Promise((resolve, reject) => {
      this.db.collection(collectionName).insertOne(object)
        .then((results) => {
          resolve(object.id);
        })
        .catch((e) => {
          reject(JSON.stringify(e));
        });
    });
  }

  retrieve(collectionName: string, filter: Array<IFilterItem>) {
    filter = filter || [];
    const query = {};
    filter.forEach(fi => query[fi.field] = fi.value);
    return new Promise((resolve, reject) => {
      this.db.collection(collectionName).find(query).toArray()
        .then((results) => {
          resolve(results);
        })
        .catch((e) => {
          reject(JSON.stringify(e));
        });
    });
  }

  update(collectionName: string, object) {
    return new Promise((resolve, reject) => {
      this.db.collection(collectionName).updateOne({ id: object.id }, { $set: object })
        .then((results) => {
          resolve(results);
        })
        .catch((e) => {
          reject(JSON.stringify(e));
        });
    });
  }

  delete(collectionName: string, id) {
    return new Promise((resolve, reject) => {
      this.db.collection(collectionName).deleteMany({ id: id })
        .then((results) => {
          resolve(results);
        })
        .catch((e) => {
          reject(JSON.stringify(e));
        });
    });
  }

  retrievePaginated(collectionName: string, filter, order, offset: number, limit: number) {
    filter = filter || [];
    let query = {};
    filter.forEach(fi => {
      if(!!fi.value) {
        let val = fi.value;
        query[fi.field] = val;
      }
    });
    let sort = {};
    order.forEach(fi => {
      sort[fi.field] = fi.value == "desc" ? -1 : 1;
    });
    return new Promise((resolve, reject) => {
      this.db.collection(collectionName).count(query).then(count => {
        this.db.collection(collectionName).find(query).sort(sort).skip(offset).limit(limit).toArray()
          .then((results) => {
            const result = { data: results, totalCount: count };
            resolve(result);
          })
          .catch((e) => {
            reject(JSON.stringify(e));
          });
      });
    });
  }

  async retrieveSummary(collectionName: string, surveyId: string, questionId: string, questionType: string, visualizerType: string, filter: Array<IFilterItem>, options: ISummaryOptions = {}): Promise<any> {
    const matchStage = createMatchStage(surveyId, this.createConditions(filter, options));
    const { aggregation, percentile, categoryField, series = [] } = options;
    if(categoryField !== undefined) {
      if(!Array.isArray(series)) throw new Error("Invalid series: " + JSON.stringify(series));
      checkField(categoryField);
      const summaries: Array<ISummary> = series.length > 0
        ? series.map(item => createSeriesSummary(categoryField, item, percentile))
        : [{ categoryField, field: categoryField, aggregation: "count" }];
      const results = await Promise.all(summaries.map(summary => this.calculateSummary(collectionName, matchStage, summary)));
      return transformPivotSummaries(summaries, results);
    }
    if(aggregation !== undefined) checkAggregation(aggregation);
    const result = await this.retrieveQuestionSummary(collectionName, surveyId, questionId, questionType, visualizerType, filter, options);
    const isNumberSummary = (transformers[visualizerType] || transformers[questionType]) === transformers.number;
    // The result always contains the average under the "average" name
    if(isNumberSummary && aggregation !== undefined && aggregation !== "avg" && result.values.indexOf(aggregation) === -1) {
      const [summary] = await this.calculateSummary(collectionName, matchStage, { field: checkField(questionId), aggregation, percentile });
      result.values.push(aggregation);
      result.data[0].push(roundSummary(summary?.value));
    }
    return result;
  }

  private async calculateSummary(collectionName: string, matchStage: Document, summary: ISummary): Promise<Array<any>> {
    // Sorting the answers of a large survey can need more memory than MongoDB allows by default
    const pipeline = createSummaryPipeline(matchStage, summary);
    return this.db.collection(collectionName).aggregate(pipeline, { allowDiskUse: true }).toArray();
  }

  private retrieveQuestionSummary(collectionName: string, surveyId: string, questionId: string, questionType: string, visualizerType: string, filter: Array<IFilterItem>, options: ISummaryRequestOptions): Promise<any> {
    return new Promise((resolve, reject) => {
      const pipeline = createPipeline(surveyId, questionId, visualizerType, questionType, this.createConditions(filter, options));
      this.db.collection(collectionName).aggregate(pipeline).toArray()
        .then((results) => {
          const transformer = transformers[visualizerType] || transformers[questionType] || (r => r);
          const result = transformer(results);
          resolve(result);
        })
        .catch((e) => {
          reject(JSON.stringify(e));
        });
    });
  }

  async retrieveCount(collectionName: string, surveyId: string, filter: Array<IFilterItem>, options?: ISummaryRequestOptions): Promise<number> {
    const { $match } = createMatchStage(surveyId, this.createConditions(filter, options));
    return this.db.collection(collectionName).countDocuments($match);
  }

  private createConditions(filter: Array<IFilterItem>, options: ISummaryRequestOptions = {}): Array<Document> {
    const conditions = createFilterConditions(filter, options.allowedFilterFields);
    return options.requiredFilter ? [options.requiredFilter, ...conditions] : conditions;
  }
}
