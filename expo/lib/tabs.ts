import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// The app's tabs, defined once: the phone layout and the Quick view layout both map over this list.
export const tabs: {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}[] = [
  { name: "index", title: "Início", sf: { default: "house", selected: "house.fill" }, md: "home", web: "home" },
  { name: "treino", title: "Treino", sf: { default: "dumbbell", selected: "dumbbell.fill" }, md: "fitness_center", web: "fitness_center" },
  { name: "dieta", title: "Dieta", sf: { default: "fork.knife", selected: "fork.knife" }, md: "restaurant", web: "restaurant" },
  { name: "corrida", title: "Corrida", sf: { default: "figure.run", selected: "figure.run" }, md: "directions_run", web: "directions_run" },
];
