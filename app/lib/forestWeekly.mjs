const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ROTATION_EPOCH = Date.UTC(2026, 11, 7); // Monday, 00:00 UTC

const GOALS = [
  { title: 'Portal Scout', description: 'Reach the portal in Level 1 to complete the challenge.' },
  { title: 'Coin Collector', description: 'Finish any run with at least 250 points.' },
  { title: 'Quick Escape', description: 'Reach the Level 1 portal in 60 seconds or less.' },
  { title: 'Deep Woods Explorer', description: 'Reach the portal in Level 2 to complete the challenge.' },
];

export function getForestWeek(now = new Date()) {
  const relativeWeek = Math.floor((now.getTime() - ROTATION_EPOCH) / WEEK_MS);
  const start = new Date(ROTATION_EPOCH + relativeWeek * WEEK_MS);
  const end = new Date(start.getTime() + WEEK_MS);
  const challenge = GOALS[((relativeWeek % GOALS.length) + GOALS.length) % GOALS.length];
  return { start: start.toISOString(), end: end.toISOString(), challenge };
}
