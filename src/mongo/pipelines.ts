import { Document } from "mongodb";

export function createMatchStage(surveyId: string, conditions: Array<Document>): Document {
  const surveyCondition = { postid: { $eq: surveyId } };
  return { $match: conditions.length > 0 ? { $and: [surveyCondition, ...conditions] } : surveyCondition };
}

export function createPipeline(surveyId: string, questionId: string, visualizerType: string, questionType: string, conditions: Array<Document> = []): any[] {
  const matchStage = createMatchStage(surveyId, conditions);
  const [pivotValueName, pivotSeriesName] = (questionId || "").split("|");
  const singleChoicePipeline = [
    matchStage,
    { $project: { value: "$json." + questionId } },
    { $match: { value: { $exists: true } } },
    {
      $group: {
        _id: "$value",
        count: { $sum: 1 },
      }
    },
    { $sort: { _id: 1 } }
  ];
  const multipleChoicePipeline = [
    matchStage,
    { $project: { value: "$json." + questionId } },
    { $match: { value: { $exists: true } } },
    { $unwind: "$value" },
    {
      $group: {
        _id: "$value",
        count: { $sum: 1 },
      }
    },
    { $sort: { _id: 1 } }
  ];
  const numberPipeline = [
    matchStage,
    { $project: { value: "$json." + questionId } },
    { $match: { value: { $exists: true } } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        average: { $avg: "$value" },
        min: { $min: "$value" },
        max: { $max: "$value" },
        values: { $push: "$value" }
      }
    }
  ];
  const histogramPipeline = [
    matchStage,
    { $project: { value: "$json." + questionId } },
    { $match: { value: { $exists: true } } },
    {
      $bucketAuto: {
        groupBy: "$value",
        buckets: 10,
        output: {
          count: { $sum: 1 },
          minValue: { $min: "$value" },
          maxValue: { $max: "$value" }
        }
      }
    },
    {
      $project: {
        _id: 0,
        start: "$minValue",
        end: "$maxValue",
        label: {
          $concat: [
            { $toString: { $round: ["$minValue", 2] } },
            " - ",
            { $toString: { $round: ["$maxValue", 2] } }
          ]
        },
        count: 1
      }
    },
    { $sort: { start: 1, end: 1 } }
  ];
  const matrixPipeline = [
    matchStage,
    { $project: { value: "$json." + questionId } },
    { $match: { value: { $exists: true } } },
    { $project: { pairs: { $objectToArray: "$value" } } },
    { $unwind: "$pairs" },
    {
      $group: {
        _id: { series: "$pairs.k", value: "$pairs.v" },
        count: { $sum: 1 }
      }
    },
    { $sort: { "_id.series": 1, "_id.value": 1 } }
  ];
  const pivotPipeline = [
    matchStage,
    { $project: { value: "$json." + pivotValueName, series: "$json." + pivotSeriesName } },
    { $match: { value: { $exists: true }, series: { $exists: true } } },
    {
      $group: {
        _id: { series: "$series", value: "$value" },
        count: { $sum: 1 }
      }
    },
    { $sort: { "_id.series": 1, "_id.value": 1 } }
  ];
  const wordcloudPipeline = [
    matchStage,
    { $project: { value: "$json." + questionId } },
    { $match: { value: { $exists: true } } },
    { $project: { words: { $split: [{ $toLower: "$value" }, " "] } } },
    { $unwind: "$words" },
    { $match: { words: { $ne: "" } } },
    {
      $group: {
        _id: "$words",
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ];
  const mongoPipelines = {
    "boolean": singleChoicePipeline,
    "radiogroup": singleChoicePipeline,
    "dropdown": singleChoicePipeline,
    "checkbox": multipleChoicePipeline,
    "tagbox": multipleChoicePipeline,
    "number": numberPipeline,
    "rating": numberPipeline,
    "histogram": histogramPipeline,
    "matrix": matrixPipeline,
    "pivot": pivotPipeline,
    "wordcloud": wordcloudPipeline
  };
  const pipeline = mongoPipelines[visualizerType] || mongoPipelines[questionType];
  if(!pipeline) {
    // An empty pipeline would return all documents of the collection
    throw new Error("No summary is available for the \"" + visualizerType + "\" visualizer and the \"" + questionType + "\" question type");
  }
  return pipeline;
}
