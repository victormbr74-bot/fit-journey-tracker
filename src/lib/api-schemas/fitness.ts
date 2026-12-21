import { z } from "zod/v4";

export const Me = z.object({
  id: z.uuid(),
  name: z.string(),
  handle: z.string(),
  email: z.string(),
  profileType: z.string(),
  birthdate: z.string().nullable(),
  age: z.number().nullable(),
  weightKg: z.number().nullable(),
  heightCm: z.number().nullable(),
  goal: z.string().nullable(),
  muscleGroups: z.array(z.string()),
  trainingFrequency: z.number().nullable(),
  points: z.number(),
  hasPersonalPackage: z.boolean(),
  hasNutritionistPackage: z.boolean(),
});

export const WeightEntry = z.object({
  id: z.uuid(),
  weightKg: z.number(),
  recordedAt: z.iso.datetime({ offset: true }),
});

export const RoutePoint = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

export const Run = z.object({
  id: z.uuid(),
  durationSeconds: z.number(),
  distanceKm: z.number(),
  avgSpeedKmh: z.number(),
  calories: z.number(),
  route: z.array(RoutePoint),
  recordedAt: z.iso.datetime({ offset: true }),
});

type ProfileRow = {
  id: string;
  name: string;
  handle: string;
  email: string;
  profile_type: string;
  birthdate: string | null;
  age: number | null;
  weight: number | null;
  height: number | null;
  goal: string | null;
  muscle_groups: string[] | null;
  training_frequency: number | null;
  points: number | null;
  has_personal_package: boolean;
  has_nutritionist_package: boolean;
};

export const PROFILE_COLUMNS =
  "id, name, handle, email, profile_type, birthdate, age, weight, height, goal, muscle_groups, training_frequency, points, has_personal_package, has_nutritionist_package";
export const WEIGHT_COLUMNS = "id, weight, recorded_at";
export const RUN_COLUMNS = "id, duration, distance, avg_speed, calories, route, recorded_at";

const num = (value: unknown): number | null => (value === null || value === undefined ? null : Number(value));
const iso = (value: string | null): string => new Date(value ?? Date.now()).toISOString();

export const toMe = (row: ProfileRow) => ({
  id: row.id,
  name: row.name,
  handle: row.handle,
  email: row.email,
  profileType: row.profile_type,
  birthdate: row.birthdate,
  age: num(row.age),
  weightKg: num(row.weight),
  heightCm: num(row.height),
  goal: row.goal,
  muscleGroups: row.muscle_groups ?? [],
  trainingFrequency: num(row.training_frequency),
  points: num(row.points) ?? 0,
  hasPersonalPackage: row.has_personal_package,
  hasNutritionistPackage: row.has_nutritionist_package,
});

export const toWeightEntry = (row: { id: string; weight: number; recorded_at: string | null }) => ({
  id: row.id,
  weightKg: Number(row.weight),
  recordedAt: iso(row.recorded_at),
});

export const toRun = (row: {
  id: string;
  duration: number;
  distance: number;
  avg_speed: number | null;
  calories: number | null;
  route: unknown;
  recorded_at: string | null;
}) => {
  const parsedRoute = z.array(RoutePoint).safeParse(row.route);
  return {
    id: row.id,
    durationSeconds: Number(row.duration),
    distanceKm: Number(row.distance),
    avgSpeedKmh: Number(row.avg_speed ?? 0),
    calories: Number(row.calories ?? 0),
    route: parsedRoute.success ? parsedRoute.data : [],
    recordedAt: iso(row.recorded_at),
  };
};
