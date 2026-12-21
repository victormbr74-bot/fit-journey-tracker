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
