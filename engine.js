import { QUESTIONS, TYPES } from "./data.js";

export const PRIMARY_POINTS = 1;
export const AFFINITY_POINTS = 0.3;

const typeIndex = new Map(TYPES.map((type, index) => [type.id, index]));

function stableHash(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function tiePriority(typeIndexValue, seed) {
  let x = (seed ^ Math.imul(typeIndexValue + 1, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}

/**
 * Calculate an entertainment-style type ranking from selected type IDs.
 * Each answer gives full points to its primary type and a small affinity
 * bonus to that type's suggested companion. Ties are resolved consistently
 * for the same answer pattern, without using time or randomness.
 */
export function scoreAnswers(answerTypeIds) {
  if (!Array.isArray(answerTypeIds) || answerTypeIds.length !== QUESTIONS.length) {
    throw new Error(`Expected ${QUESTIONS.length} answers`);
  }

  const raw = Array(TYPES.length).fill(0);
  for (const id of answerTypeIds) {
    if (!typeIndex.has(id)) throw new Error(`Unknown type: ${id}`);
    const primaryIndex = typeIndex.get(id);
    raw[primaryIndex] += PRIMARY_POINTS;
    const pairedId = TYPES[primaryIndex].pairedWith;
    if (typeIndex.has(pairedId)) {
      raw[typeIndex.get(pairedId)] += AFFINITY_POINTS;
    }
  }

  const seed = stableHash(answerTypeIds.join("|"));
  const ranking = TYPES.map((type, index) => ({
    type,
    index,
    raw: Number(raw[index].toFixed(2)),
  })).sort((a, b) => {
    if (b.raw !== a.raw) return b.raw - a.raw;
    return tiePriority(a.index, seed) - tiePriority(b.index, seed);
  });

  const highest = ranking[0].raw || 1;
  return ranking.map((entry, rank) => ({
    ...entry,
    rank: rank + 1,
    tendency: Math.max(1, Math.round((entry.raw / highest) * 100)),
  }));
}

export function answerIdSet() {
  return new Set(QUESTIONS.flatMap((question) => question.choices.map((choice) => choice.type)));
}
