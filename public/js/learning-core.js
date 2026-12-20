import { CONTENT_VERSION, CULTURE_TOPICS, CRAFT_STEPS, QUESTIONS } from './knowledge.js';

export function emptyProgress() {
  return { version: CONTENT_VERSION, read: [], seen: [], craftCompleted: false, bestScore: null, attempts: 0, mistakes: [] };
}
export function loadProgress(storage, key) {
  try {
    const p = JSON.parse(storage.getItem(key));
    if (!p || p.version !== CONTENT_VERSION) return emptyProgress();
    const ids = (values, pool) => [...new Set(Array.isArray(values) ? values : [])].filter(id => pool.some(x => x.id === id));
    return { ...emptyProgress(), read: ids(p.read, CULTURE_TOPICS), seen: ids(p.seen, CRAFT_STEPS), mistakes: ids(p.mistakes, QUESTIONS),
      craftCompleted: p.craftCompleted === true, bestScore: Number.isInteger(p.bestScore) && p.bestScore >= 0 && p.bestScore <= QUESTIONS.length ? p.bestScore : null,
      attempts: Number.isInteger(p.attempts) && p.attempts >= 0 ? p.attempts : 0 };
  } catch { return emptyProgress(); }
}
export function saveProgress(storage, key, progress) {
  try { storage.setItem(key, JSON.stringify(progress)); return true; } catch { return false; }
}
export function makeQuiz(ids) {
  const pool = ids ? QUESTIONS.filter(q => ids.includes(q.id)) : QUESTIONS;
  return { ids: pool.map(q => q.id), index: 0, answers: {}, complete: false, review: !!ids };
}
export function answerQuiz(quiz, selected) {
  const id = quiz.ids[quiz.index];
  const q = QUESTIONS.find(q => q.id === id);
  if (quiz.complete || !q || Object.hasOwn(quiz.answers, id) || !Number.isInteger(selected) || selected < 0 || selected >= q.options.length) return false;
  quiz.answers[id] = selected;
  return true;
}
export function nextQuiz(quiz) {
  if (quiz.complete || !Object.hasOwn(quiz.answers, quiz.ids[quiz.index])) return false;
  if (quiz.index + 1 === quiz.ids.length) quiz.complete = true;
  else quiz.index++;
  return true;
}
export function quizResult(quiz) {
  const mistakes = quiz.ids.filter(id => quiz.answers[id] !== QUESTIONS.find(q => q.id === id)?.answer);
  return { score: quiz.ids.length - mistakes.length, total: quiz.ids.length, mistakes };
}
export function commitQuiz(progress, quiz) {
  if (!quiz.complete || quiz.recorded) return false;
  const result = quizResult(quiz);
  progress.mistakes = [...new Set([...progress.mistakes.filter(id => !quiz.ids.includes(id)), ...result.mistakes])];
  if (!quiz.review) {
    progress.bestScore = Math.max(progress.bestScore ?? 0, result.score);
    progress.attempts++;
  }
  quiz.recorded = true;
  return true;
}
export function chooseCraftStep(order, id) {
  if (order.length >= CRAFT_STEPS.length || id !== CRAFT_STEPS[order.length].id) return false;
  order.push(id);
  return true;
}
