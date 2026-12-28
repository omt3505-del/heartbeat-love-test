import test from "node:test";
import assert from "node:assert/strict";

import { QUESTIONS, TYPES } from "../data.js";
import { scoreAnswers } from "../engine.js";

test("题库结构完整，12种类型都被均衡覆盖", () => {
  assert.equal(TYPES.length, 12);
  assert.equal(new Set(TYPES.map((type) => type.id)).size, 12);
  assert.equal(QUESTIONS.length, 18);

  const counts = Object.fromEntries(TYPES.map((type) => [type.id, 0]));
  for (const question of QUESTIONS) {
    assert.equal(question.choices.length, 4);
    assert.equal(new Set(question.choices.map((choice) => choice.type)).size, 4);
    for (const choice of question.choices) {
      assert.ok(Object.hasOwn(counts, choice.type));
      assert.ok(choice.text.trim().length > 0);
      counts[choice.type] += 1;
    }
  }
  for (const count of Object.values(counts)) assert.equal(count, 6);
});

test("每种类型都有一组明确的偏好答案", () => {
  for (const target of TYPES) {
    const answers = QUESTIONS.map((question) => {
      const preferred = question.choices.find((choice) => choice.type === target.id);
      return preferred ? preferred.type : question.choices[0].type;
    });
    const ranking = scoreAnswers(answers);
    assert.equal(ranking[0].type.id, target.id, `${target.name} should be able to rank first`);
  }
});

test("计分确定且不依赖运行时间或随机数", () => {
  const answers = QUESTIONS.map((_, index) => QUESTIONS[index].choices[index % 4].type);
  const first = scoreAnswers(answers);
  const second = scoreAnswers(answers);
  assert.deepEqual(first, second);
  assert.equal(first.length, 12);
  assert.equal(first[0].tendency, 100);
  for (let i = 1; i < first.length; i += 1) {
    assert.ok(first[i - 1].raw >= first[i].raw);
  }
});

test("12种结果文案与互补拍档数据完整", () => {
  const ids = new Set(TYPES.map((type) => type.id));
  const copyFields = ["name", "emoji", "tagline", "summary", "love", "spark", "hidden", "tip", "pairNote"];
  for (const type of TYPES) {
    for (const field of copyFields) assert.ok(type[field].trim().length > 0, `${type.id}.${field}`);
    assert.equal(type.tags.length, 3);
    assert.equal(type.colors.length, 2);
    assert.ok(ids.has(type.pairedWith));
    assert.notEqual(type.pairedWith, type.id);
  }
});
