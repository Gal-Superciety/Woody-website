/** Keep the existing elapsed-time contract for the server and saved runs. */
export function runDurationMs(seconds) {
  return Math.min(7_200_000, Math.max(1_000, Math.round(seconds * 1_000)));
}

/** A run recap shows measured time; countdown and historic bests keep their own format. */
export function formatElapsedTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1_000));
  return `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1_000) % 60).padStart(2, '0')}.${String(ms % 1_000).padStart(3, '0')}`;
}
