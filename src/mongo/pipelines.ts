import { Document } from "mongodb";

export function createMatchStage(surveyId: string, conditions: Array<Document>): Document {
  const surveyCondition = { postid: { $eq: surveyId } };
  return { $match: conditions.length > 0 ? { $and: [surveyCondition, ...conditions] } : surveyCondition };
}

export function createPipeline(surveyId: string, questionId: string, visualizerType: string, questionType: string, conditions: Array<Document> = []): any[] {
  if((questionId || "").indexOf(".") !== -1) {
    // MongoDB would look for a nested value and find nothing
    throw new Error("A question name can't contain a dot: \"" + questionId + "\"");
  }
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
    // Numbers can be stored as text
    { $project: { value: { $convert: { input: "$json." + questionId, to: "double", onError: null, onNull: null } } } },
    { $match: { value: { $ne: null } } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        average: { $avg: "$value" },
        min: { $min: "$value" },
        max: { $max: "$value" }
      }
    }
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
    "average": numberPipeline,
    "card": numberPipeline,
    // $unwind keeps single answers as is, so this pipeline suits all choice questions and ratings
    "selectBase": multipleChoicePipeline,
    // The browser groups answers into intervals and NPS groups
    "histogram": singleChoicePipeline,
    "nps": singleChoicePipeline,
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
