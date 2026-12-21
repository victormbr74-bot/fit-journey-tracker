// Points rules shared by the website and the phone API, so both award the same amounts.
export const WEIGHT_ENTRY_POINTS = 10;
export const RUN_POINTS_PER_KM = 20;

export function pointsForWeightEntry(): number {
  return WEIGHT_ENTRY_POINTS;
}

export function pointsForRun(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  return Math.floor(distanceKm * RUN_POINTS_PER_KM);
}
