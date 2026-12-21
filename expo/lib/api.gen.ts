// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface AddRunInput {
  durationSeconds: number;
  distanceKm: number;
  avgSpeedKmh: number;
  calories: number;
  /**
   * @maxItems 5000
   */
  route: {
    lat: number;
    lng: number;
  }[];
}
export interface AddRunOutput {
  run: {
    id: string;
    durationSeconds: number;
    distanceKm: number;
    avgSpeedKmh: number;
    calories: number;
    route: {
      lat: number;
      lng: number;
    }[];
    recordedAt: string;
  };
  points: number;
  pointsEarned: number;
}
export function addRun(input: AddRunInput): Promise<AddRunOutput> {
  return api.post<AddRunOutput>(`/api/public/runs`, input);
}

export interface AddWeightInput {
  weightKg: number;
}
export interface AddWeightOutput {
  entry: {
    id: string;
    weightKg: number;
    recordedAt: string;
  };
  points: number;
  pointsEarned: number;
}
export function addWeight(input: AddWeightInput): Promise<AddWeightOutput> {
  return api.post<AddWeightOutput>(`/api/public/weights`, input);
}

export interface DeleteAccountOutput {
  deleted: boolean;
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/me`);
}

export interface GetDietPlanOutput {
  name: string;
  description: string;
  dailyCalories: number;
  bmr: number;
  tdee: number;
  deficit: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  meals: {
    id: string;
    name: string;
    time: string;
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
    items: {
      name: string;
      portion: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    }[];
  }[];
}
export function getDietPlan(): Promise<GetDietPlanOutput> {
  return api.get<GetDietPlanOutput>(`/api/public/diet-plan`);
}

export interface GetMeOutput {
  id: string;
  name: string;
  handle: string;
  email: string;
  profileType: string;
  birthdate: string | null;
  age: number | null;
  weightKg: number | null;
  heightCm: number | null;
  goal: string | null;
  muscleGroups: string[];
  trainingFrequency: number | null;
  points: number;
  hasPersonalPackage: boolean;
  hasNutritionistPackage: boolean;
}
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`);
}

export interface GetWorkoutPlanOutput {
  name: string;
  description: string;
  daysPerWeek: number;
  days: {
    id: string;
    dayName: string;
    focus: string;
    estimatedMinutes: number;
    exercises: {
      id: string;
      name: string;
      sets: number;
      reps: string;
      restSeconds: number;
      muscleGroup: string;
    }[];
  }[];
}
export function getWorkoutPlan(): Promise<GetWorkoutPlanOutput> {
  return api.get<GetWorkoutPlanOutput>(`/api/public/workout-plan`);
}

export interface ListRunsOutput {
  runs: {
    id: string;
    durationSeconds: number;
    distanceKm: number;
    avgSpeedKmh: number;
    calories: number;
    route: {
      lat: number;
      lng: number;
    }[];
    recordedAt: string;
  }[];
}
export function listRuns(): Promise<ListRunsOutput> {
  return api.get<ListRunsOutput>(`/api/public/runs`);
}

export interface ListWeightsOutput {
  weights: {
    id: string;
    weightKg: number;
    recordedAt: string;
  }[];
}
export function listWeights(): Promise<ListWeightsOutput> {
  return api.get<ListWeightsOutput>(`/api/public/weights`);
}

export interface SaveMeInput {
  name: string;
  birthdate: string;
  weightKg: number;
  heightCm: number;
  goal: "lose_weight" | "gain_muscle" | "maintain" | "endurance";
  /**
   * @maxItems 12
   */
  muscleGroups: string[];
  trainingFrequency: number;
}
export interface SaveMeOutput {
  id: string;
  name: string;
  handle: string;
  email: string;
  profileType: string;
  birthdate: string | null;
  age: number | null;
  weightKg: number | null;
  heightCm: number | null;
  goal: string | null;
  muscleGroups: string[];
  trainingFrequency: number | null;
  points: number;
  hasPersonalPackage: boolean;
  hasNutritionistPackage: boolean;
}
export function saveMe(input: SaveMeInput): Promise<SaveMeOutput> {
  return api.put<SaveMeOutput>(`/api/public/me`, input);
}
