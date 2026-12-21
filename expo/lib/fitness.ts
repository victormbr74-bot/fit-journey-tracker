// Pure fitness rules shared by the screens. Level thresholds mirror the website's src/lib/leveling.ts.

export type Point = { lat: number; lng: number };

export const GOALS = [
  { id: "lose_weight", label: "Perder peso" },
  { id: "gain_muscle", label: "Ganhar massa" },
  { id: "maintain", label: "Manter forma" },
  { id: "endurance", label: "Resistência" },
] as const;

export type GoalId = (typeof GOALS)[number]["id"];

export const MUSCLE_GROUPS = [
  { id: "chest", label: "Peito" },
  { id: "back", label: "Costas" },
  { id: "legs", label: "Pernas" },
  { id: "shoulders", label: "Ombros" },
  { id: "arms", label: "Braços" },
  { id: "core", label: "Abdômen" },
  { id: "glutes", label: "Glúteos" },
] as const;

export function goalLabel(goal: string | null): string {
  return GOALS.find((g) => g.id === goal)?.label ?? "Manter forma";
}

export function bmi(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const meters = heightCm / 100;
  return Math.round((weightKg / (meters * meters)) * 10) / 10;
}

export function bmiCategory(value: number): string {
  if (value < 18.5) return "Abaixo do peso";
  if (value < 25) return "Peso normal";
  if (value < 30) return "Sobrepeso";
  return "Obesidade";
}

export function level(points: number): { name: string; floor: number; next: number } {
  if (points < 100) return { name: "Iniciante", floor: 0, next: 100 };
  if (points < 500) return { name: "Dedicado", floor: 100, next: 500 };
  if (points < 1000) return { name: "Atleta", floor: 500, next: 1000 };
  return { name: "Campeão", floor: 1000, next: 2000 };
}

export function haversineKm(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Same rule as the website's running screen: 60 kcal per km. */
export function runCalories(distanceKm: number): number {
  return Math.round(distanceKm * 60);
}

export function averageSpeedKmh(distanceKm: number, seconds: number): number {
  if (seconds <= 0) return 0;
  return Math.min(60, Math.round((distanceKm / (seconds / 3600)) * 10) / 10);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export function formatNumber(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",").replace(/,0+$/, "");
}

/** Accepts "82,4", "82.4" and "82,4 kg"; returns null when it is not a number. */
export function parseNumber(text: string): number | null {
  const match = text.replace(",", ".").match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : null;
}

export function toIsoDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function fromIsoDate(value: string | null): Date | null {
  const parts = value?.slice(0, 10).split("-").map(Number);
  if (!parts || parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function formatDay(iso: string): string {
  const date = new Date(iso);
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}
