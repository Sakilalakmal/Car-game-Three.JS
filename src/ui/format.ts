export function formatTime(ms: number | null): string {
  if (ms === null) {
    return '--:--.---';
  }
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000)
    .toString()
    .padStart(3, '0');
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${millis}`;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
