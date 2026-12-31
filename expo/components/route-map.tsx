import { View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";

import type { Point } from "@/lib/fitness";
import { useThemeColors } from "@/lib/theme";

const SIZE = 300;
const PAD = 24;

/** The path of a run, scaled to fit; it draws the line walked, not street tiles. */
export function RouteMap({ route }: { route: Point[] }) {
  const colors = useThemeColors();
  const lats = route.map((p) => p.lat);
  const lngs = route.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const minLng = Math.min(...lngs);
  const span = Math.max(Math.max(...lats) - minLat, Math.max(...lngs) - minLng, 0.0002);
  const scale = (SIZE - PAD * 2) / span;
  const x = (p: Point) => PAD + (p.lng - minLng) * scale;
  const y = (p: Point) => SIZE - PAD - (p.lat - minLat) * scale;
  const last = route[route.length - 1];

  return (
    <View
      className="w-full overflow-hidden rounded-card bg-card"
      style={{ aspectRatio: 1.6 }}
      accessibilityRole="image"
      accessibilityLabel="Percurso da corrida"
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${SIZE} ${SIZE}`} preserveAspectRatio="xMidYMid meet">
        {route.length > 1 ? (
          <Polyline
            points={route.map((p) => `${x(p)},${y(p)}`).join(" ")}
            fill="none"
            stroke={colors.primary}
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {last ? <Circle cx={x(last)} cy={y(last)} r={8} fill={colors.primary} stroke={colors.card} strokeWidth={3} /> : null}
      </Svg>
    </View>
  );
}
