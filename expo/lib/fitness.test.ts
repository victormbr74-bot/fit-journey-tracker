import { expect, test } from "bun:test";

import { averageSpeedKmh, bmi, bmiCategory, haversineKm, level, parseNumber, runCalories } from "./fitness";

test("IMC is weight over height squared", () => {
  expect(bmi(80, 180)).toBe(24.7);
  expect(bmi(null, 180)).toBeNull();
  expect(bmiCategory(24.7)).toBe("Peso normal");
  expect(bmiCategory(27)).toBe("Sobrepeso");
});

test("levels follow the site: 100, 500 and 1000 points", () => {
  expect(level(99).name).toBe("Iniciante");
  expect(level(100).name).toBe("Dedicado");
  expect(level(500).name).toBe("Atleta");
  expect(level(1000).name).toBe("Campeão");
});

test("a run burns 60 kcal per km and speed is km over hours", () => {
  expect(runCalories(5)).toBe(300);
  expect(averageSpeedKmh(5, 1800)).toBe(10);
});

test("distance between two points one degree of latitude apart is about 111 km", () => {
  expect(haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1);
});

test("weights typed with a comma are read", () => {
  expect(parseNumber("82,4 kg")).toBe(82.4);
  expect(parseNumber("abc")).toBeNull();
});
