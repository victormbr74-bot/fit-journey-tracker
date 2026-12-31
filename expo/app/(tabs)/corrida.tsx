import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";

import { LoadError } from "@/components/load-error";
import { LiveTime } from "@/components/native";
import { RouteMap } from "@/components/route-map";
import { SkeletonRows } from "@/components/skeleton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { addRun, listRuns } from "@/lib/api.gen";
import { averageSpeedKmh, formatDay, formatDuration, formatNumber, haversineKm, type Point, runCalories } from "@/lib/fitness";
import { impact, success } from "@/lib/haptics";
import { KeepAwake, Location } from "@/lib/native-optional";
import { useTabScreenContentStyle } from "@/lib/tab-screen";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const KEEP_AWAKE_TAG = "soufit-run";
type Finished = { durationSeconds: number; distanceKm: number; route: Point[] };

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <View className="flex-1">
      <View className="flex-row items-baseline gap-inline">
        <Text className="text-[28px] font-bold" style={{ fontVariant: ["tabular-nums"] }}>
          {value}
        </Text>
        <Text variant="caption">{unit}</Text>
      </View>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

export default function RunScreen() {
  const { me, setMe } = useAccount();
  const colors = useThemeColors();
  const contentStyle = useTabScreenContentStyle();
  const toast = useToast();
  const { state, retry, setData } = useLoad(listRuns);

  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [route, setRoute] = useState<Point[]>([]);
  const [distanceKm, setDistanceKm] = useState(0);
  const [, setTick] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [unsaved, setUnsaved] = useState<Finished | null>(null);
  const [saving, setSaving] = useState(false);
  const watcher = useRef<{ remove: () => void } | null>(null);
  const lastPoint = useRef<Point | null>(null);

  const stopWatching = () => {
    watcher.current?.remove();
    watcher.current = null;
    KeepAwake?.deactivateKeepAwake(KEEP_AWAKE_TAG)?.catch?.(() => undefined);
  };

  useEffect(() => stopWatching, []);

  const start = async () => {
    if (!Location) {
      setProblem("Esta versão do app ainda não tem acesso à localização. Atualize o app para marcar corridas.");
      return;
    }
    setProblem(null);
    setStarting(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setProblem("Sem acesso à localização não dá para marcar o percurso. Libere a localização do SouFIT nos ajustes do celular.");
        return;
      }
      lastPoint.current = null;
      setRoute([]);
      setDistanceKm(0);
      setUnsaved(null);
      watcher.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 },
        (position) => {
          if ((position.coords.accuracy ?? 0) > 50) return;
          const point = { lat: position.coords.latitude, lng: position.coords.longitude };
          const previous = lastPoint.current;
          const step = previous ? haversineKm(previous, point) : 0;
          if (previous && step < 0.003) return;
          lastPoint.current = point;
          setRoute((prev) => (prev.length < 5000 ? [...prev, point] : prev));
          setDistanceKm((prev) => prev + step);
          setTick((n) => n + 1);
        },
      );
      KeepAwake?.activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
      setStartedAt(new Date());
      impact();
    } catch {
      setProblem("Não foi possível iniciar a localização. Tente de novo.");
    } finally {
      setStarting(false);
    }
  };

  const save = async (run: Finished) => {
    if (!me) return;
    setSaving(true);
    setProblem(null);
    try {
      const result = await addRun({
        durationSeconds: run.durationSeconds,
        distanceKm: Math.round(run.distanceKm * 1000) / 1000,
        avgSpeedKmh: averageSpeedKmh(run.distanceKm, run.durationSeconds),
        calories: runCalories(run.distanceKm),
        route: run.route,
      });
      setMe({ ...me, points: result.points });
      setData((data) => ({ runs: [result.run, ...data.runs] }));
      setUnsaved(null);
      setRoute([]);
      setDistanceKm(0);
      success();
      toast.show({ message: `Corrida salva. +${result.pointsEarned} pontos` });
    } catch {
      setUnsaved(run);
      setProblem("A corrida não foi salva. Ela continua aqui: tente salvar de novo.");
    } finally {
      setSaving(false);
    }
  };

  const finish = () => {
    if (!startedAt) return;
    stopWatching();
    const run = {
      durationSeconds: Math.max(1, Math.round((Date.now() - startedAt.getTime()) / 1000)),
      distanceKm,
      route,
    };
    setStartedAt(null);
    void save(run);
  };

  const running = startedAt !== null;
  const elapsed = startedAt ? (Date.now() - startedAt.getTime()) / 1000 : 0;
  const shownDistance = unsaved?.distanceKm ?? distanceKm;
  const shownSeconds = unsaved?.durationSeconds ?? elapsed;
  const shownRoute = unsaved?.route ?? route;

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={contentStyle}>
      <Text variant="title">Corrida</Text>

      <View className="mt-group items-center">
        {running && startedAt ? (
          <LiveTime date={startedAt} format="timer" size={64} weight="bold" color={colors.primary} />
        ) : (
          <Text className="text-[64px] font-bold leading-[76px] text-primary" style={{ fontVariant: ["tabular-nums"] }}>
            {formatDuration(unsaved?.durationSeconds ?? 0)}
          </Text>
        )}
        <Text variant="caption">Tempo</Text>
      </View>

      <View className="mt-group flex-row">
        <Stat label="Distância" value={shownDistance.toFixed(2).replace(".", ",")} unit="km" />
        <Stat label="Velocidade" value={formatNumber(averageSpeedKmh(shownDistance, shownSeconds))} unit="km/h" />
        <Stat label="Calorias" value={String(runCalories(shownDistance))} unit="kcal" />
      </View>

      {running || shownRoute.length > 0 ? (
        <View className="mt-group">
          <RouteMap route={shownRoute} />
        </View>
      ) : null}

      <View className="mt-group gap-stack">
        {running ? (
          <Button onPress={finish}>Finalizar corrida</Button>
        ) : unsaved ? (
          <Button onPress={() => save(unsaved)} disabled={saving} className={saving ? "opacity-60" : undefined}>
            {saving ? "Salvando…" : "Salvar corrida"}
          </Button>
        ) : (
          <Button onPress={start} disabled={starting || saving} className={starting || saving ? "opacity-60" : undefined}>
            {saving ? "Salvando…" : starting ? "Iniciando…" : "Iniciar corrida"}
          </Button>
        )}
        {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
        {!running && !unsaved && !problem ? (
          <Text variant="caption" className="text-center">
            Usa a localização do celular para marcar o percurso. Mantenha o app aberto durante a corrida.
          </Text>
        ) : null}
      </View>

      <View className="mt-group gap-item">
        <Text variant="subtitle">Corridas recentes</Text>
        {state.status === "loading" ? <SkeletonRows rows={2} /> : null}
        {state.status === "error" || state.status === "unavailable" ? (
          <LoadError what="suas corridas" unavailable={state.status === "unavailable"} onRetry={retry} />
        ) : null}
        {state.status === "ready" && state.data.runs.length === 0 ? (
          <Text className="text-muted-foreground">Suas corridas aparecem aqui depois da primeira.</Text>
        ) : null}
        {state.status === "ready" && state.data.runs.length > 0 ? (
          <Card className="px-inset">
            {state.data.runs.slice(0, 10).map((run, index) => (
              <View
                key={run.id}
                className={`min-h-[56px] flex-row items-center justify-between py-stack ${index > 0 ? "border-t-hairline border-border" : ""}`}
              >
                <View>
                  <Text className="font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
                    {run.distanceKm.toFixed(2).replace(".", ",")} km
                  </Text>
                  <Text variant="caption">{formatDay(run.recordedAt)}</Text>
                </View>
                <Text className="text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {formatDuration(run.durationSeconds)} · {formatNumber(run.avgSpeedKmh)} km/h
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </View>
    </ScrollView>
  );
}
