import { gzipSync, gunzipSync } from "node:zlib";
import { stripAnswersForClient } from "./exam-utils";

// Keep question bodies with the server-only session until Start. The console
// only needs IDs, section names and difficulty to show its instructions.
export function prepareExam(questions: any[]) {
  const safe = stripAnswersForClient(questions);
  return {
    questionData: gzipSync(JSON.stringify(safe)),
    preview: safe.map(({ id, difficulty, inferredSubject, chapterSource }) => ({
      id, difficulty, inferredSubject, chapterSource,
    })),
  };
}

export function unpackQuestions(data: Buffer) {
  return JSON.parse(gunzipSync(data).toString("utf8"));
}
