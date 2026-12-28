import { Helpers } from "survey-core";
import { NpsVisualizer } from "./nps";

export type MetricType = "nps" | "share";

// Returns null if nobody answered
export function calculateMetric(answers: Array<any>, metric: MetricType, metricValues: Array<any> = []): number | null {
  if(metric === "nps") {
    const { promoters, detractors, total } = NpsVisualizer.countGroups(answers.map(value => ({ value, count: 1 })));
    return total > 0 ? (promoters - detractors) / total * 100 : null;
  }
  const given = answers.filter(answer => !Helpers.isValueEmpty(answer));
  const expected = metricValues.map(String);
  const matching = given.filter(answer => [].concat(answer).some(value => expected.indexOf(String(value)) !== -1));
  return given.length > 0 ? matching.length / given.length * 100 : null;
}
