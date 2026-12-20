import assert from 'node:assert/strict';
import { CULTURE_TOPICS, CRAFT_STEPS, QUESTIONS, SOURCES } from './public/js/knowledge.js';
import { emptyProgress, loadProgress, saveProgress, makeQuiz, answerQuiz, nextQuiz, quizResult, commitQuiz, chooseCraftStep } from './public/js/learning-core.js';
import { cultureForDay } from './engine/culture.js';
import { simulate } from './engine/engine.js';

for (const pool of [CULTURE_TOPICS, CRAFT_STEPS, QUESTIONS]) {
  assert.equal(new Set(pool.map(x => x.id)).size, pool.length, '条目 ID 必须唯一');
  for (const item of pool) assert.ok(item.sourceIds.length && item.sourceIds.every(id => SOURCES[id]?.url.startsWith('https://')), '学习内容必须能追溯到出处');
}
for (const q of QUESTIONS) {
  assert.ok(q.answer >= 0 && q.answer < q.options.length);
  assert.ok(CULTURE_TOPICS.some(t => t.id === q.topicId));
}
const progress = emptyProgress(), quiz = makeQuiz();
assert.equal(nextQuiz(quiz), false, '未答题不能跳过');
assert.equal(answerQuiz(quiz, -1), false, '拒绝非法选项');
for (let i = 0; i < QUESTIONS.length; i++) {
  const q = QUESTIONS[i];
  assert.equal(answerQuiz(quiz, i === 0 ? (q.answer + 1) % q.options.length : q.answer), true);
  assert.equal(answerQuiz(quiz, q.answer), false, '同一题只能提交一次');
  assert.equal(nextQuiz(quiz), true);
}
assert.equal(quiz.complete, true);
assert.equal(quizResult(quiz).score, QUESTIONS.length - 1);
assert.equal(commitQuiz(progress, quiz), true);
assert.equal(commitQuiz(progress, quiz), false, '结果不可重复计次');
assert.equal(progress.attempts, 1);
assert.deepEqual(progress.mistakes, [QUESTIONS[0].id]);
const retry = makeQuiz(progress.mistakes);
answerQuiz(retry, QUESTIONS[0].answer); nextQuiz(retry); commitQuiz(progress, retry);
assert.deepEqual(progress.mistakes, [], '重练答对后移出错题集');
assert.equal(progress.bestScore, QUESTIONS.length - 1, '错题分数不能覆盖完整测验成绩');
const order = [];
assert.equal(chooseCraftStep(order, 'jar'), false);
assert.equal(order.length, 0, '选错工序不推进');
for (const s of CRAFT_STEPS) assert.equal(chooseCraftStep(order, s.id), true);
assert.equal(chooseCraftStep(order, 'jar'), false, '完成后不重复推进');
const saved = new Map();
const storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
progress.craftCompleted = true; progress.read = [CULTURE_TOPICS[0].id];
assert.equal(saveProgress(storage, 'alice', progress), true);
assert.deepEqual(loadProgress(storage, 'alice'), progress, '刷新后保留学习成果');
assert.deepEqual(loadProgress(storage, 'bob'), emptyProgress(), '账号学习成果隔离');
storage.setItem('bad', '{broken'); assert.deepEqual(loadProgress(storage, 'bad'), emptyProgress());
assert.equal(saveProgress({ setItem() { throw new Error('quota'); } }, 'alice', progress), false);
assert.equal(cultureForDay(9).title, cultureForDay(1).title, '每日知识按八道工序循环');
const day = await simulate({ name: '米酒学堂测试', seed: 'nanchang-learning', skipLLM: true });
const text = JSON.stringify(day);
assert.ok(text.includes('南昌米酒'));
assert.ok(!/贵州|茅台|赤水河|重阳下沙|12987|菌群丰度|存活半径/.test(text), '主线不可混入旧产区与工艺');
assert.ok(day.residents.some(r => r.id === 'chen' && r.name === '陈守酿'));
console.log(`PASS：${CULTURE_TOPICS.length} 个专题、${CRAFT_STEPS.length} 道工序、${QUESTIONS.length} 道题；答题防重复、错题重练、排序、存档、账号隔离与主题一致性通过。`);
