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

export const GoalId = z.enum(["lose_weight", "gain_muscle", "maintain", "endurance"]);

export const ProfileInput = z.object({
  name: z.string().trim().min(2).max(80),
  birthdate: z.iso.date(),
  weightKg: z.number().min(20).max(400),
  heightCm: z.number().min(80).max(250),
  goal: GoalId,
  muscleGroups: z.array(z.string().max(30)).max(12),
  trainingFrequency: z.number().int().min(1).max(7),
});

export function ageFromBirthdate(birthdate: string, today: Date = new Date()): number {
  const born = new Date(`${birthdate}T00:00:00Z`);
  let age = today.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < born.getUTCMonth() ||
    (today.getUTCMonth() === born.getUTCMonth() && today.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) age -= 1;
  return Math.max(0, age);
}

export const WorkoutPlan = z.object({
  name: z.string(),
  description: z.string(),
  daysPerWeek: z.number(),
  days: z.array(
    z.object({
      id: z.string(),
      dayName: z.string(),
      focus: z.string(),
      estimatedMinutes: z.number(),
      exercises: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          sets: z.number(),
          reps: z.string(),
          restSeconds: z.number(),
          muscleGroup: z.string(),
        }),
      ),
    }),
  ),
});

export const DietPlan = z.object({
  name: z.string(),
  description: z.string(),
  dailyCalories: z.number(),
  bmr: z.number(),
  tdee: z.number(),
  deficit: z.number(),
  proteinGrams: z.number(),
  carbsGrams: z.number(),
  fatGrams: z.number(),
  meals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      time: z.string(),
      totalCalories: z.number(),
      totalProtein: z.number(),
      totalCarbs: z.number(),
      totalFat: z.number(),
      items: z.array(
        z.object({
          name: z.string(),
          portion: z.string(),
          calories: z.number(),
          protein: z.number(),
          carbs: z.number(),
          fat: z.number(),
        }),
      ),
    }),
  ),
});
