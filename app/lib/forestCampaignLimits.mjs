export const FOREST_CHAPTER_COUNT = 5;
export const FOREST_SHADOW_BOSS_CHAPTER = 3;
export const FOREST_CHAPTERS = Object.freeze(Array.from(
  { length: FOREST_CHAPTER_COUNT }, (_, index) => index + 1,
));

// The original campaign stopped recording unlocks at 3. A saved time on
// chapter 3 is enough to start chapter 4 without rewriting old records.
export function forestUnlockedChapter(storedLevel, bestTimes) {
  const level = Number(storedLevel);
  const oldFinalTime = Number(bestTimes?.[FOREST_SHADOW_BOSS_CHAPTER]);
  const normalized = Number.isFinite(level)
    ? Math.max(1, Math.min(FOREST_CHAPTER_COUNT, Math.trunc(level)))
    : 1;
  return normalized === FOREST_SHADOW_BOSS_CHAPTER &&
    Number.isInteger(oldFinalTime) && oldFinalTime >= 1 && oldFinalTime <= 7200
    ? FOREST_SHADOW_BOSS_CHAPTER + 1
    : normalized;
}
