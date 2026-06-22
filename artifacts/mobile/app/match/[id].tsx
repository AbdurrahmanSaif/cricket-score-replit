import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import {
  ballLabel,
  batterStats,
  bowlerStats,
  bowlerOversString,
  currentOverBalls,
  inningsRuns,
  inningsWickets,
  legalBalls,
  oversString,
  requiredRate,
  runRate,
  yetToBat,
} from "@/lib/calc";
import { useStore } from "@/lib/store";
import type { Ball, ExtraType, InningsState, Match, WicketType } from "@/lib/types";

type InputMode =
  | "normal"
  | "extra"
  | "wicket"
  | "fielder"
  | "bowlerSelect"
  | "batterSelect"
  | "inningsEnd"
  | "setup2nd"
  | "matchEnd";

const WICKET_TYPES: { type: WicketType; label: string; needsFielder: boolean }[] = [
  { type: "bowled", label: "Bowled", needsFielder: false },
  { type: "caught", label: "Caught", needsFielder: true },
  { type: "lbw", label: "LBW", needsFielder: false },
  { type: "runout", label: "Run Out", needsFielder: true },
  { type: "stumped", label: "Stumped", needsFielder: true },
  { type: "hitwicket", label: "Hit Wicket", needsFielder: false },
  { type: "retired", label: "Retired Hurt", needsFielder: false },
];

function getBallColor(
  b: Ball,
  colors: { runBlue: string; boundaryPurple: string; wicketRed: string; wideYellow: string; nbOrange: string; dotGray: string; liveGreen: string }
): string {
  if (b.wicket) return b.wicket.type === "retired" ? colors.wideYellow : colors.wicketRed;
  if (b.extra === "wd") return colors.wideYellow;
  if (b.extra === "nb") return colors.nbOrange;
  const total = (b.batRuns ?? 0) + b.extraRuns;
  if (total === 6) return colors.boundaryPurple;
  if (total === 4) return colors.runBlue;
  if (total === 0) return colors.dotGray;
  return colors.liveGreen;
}

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const match = useStore((s) => s.matches.find((m) => m.id === id));
  const players = useStore((s) => s.players);
  const storeRecordBall = useStore((s) => s.recordBall);
  const storeUndo = useStore((s) => s.undoLastBall);
  const storeSetBowler = useStore((s) => s.setBowler);
  const storeSetNewBatter = useStore((s) => s.setNewBatter);
  const storeSwapStrike = useStore((s) => s.swapStrike);
  const storeStartSecondInnings = useStore((s) => s.startSecondInnings);
  const storeEndInnings = useStore((s) => s.endInnings);
  const storeEndMatch = useStore((s) => s.endMatch);

  const [inputMode, setInputMode] = useState<InputMode>("normal");
  const [selectedExtra, setSelectedExtra] = useState<"wd" | "nb" | "b" | "lb" | null>(null);
  const [selectedWicketType, setSelectedWicketType] = useState<WicketType | null>(null);
  const [batterPosition, setBatterPosition] = useState<"striker" | "nonStriker">("striker");
  const [setup2ndStriker, setSetup2ndStriker] = useState("");
  const [setup2ndNonStriker, setSetup2ndNonStriker] = useState("");
  const [setup2ndBowler, setSetup2ndBowler] = useState("");
  const [setup2ndStep, setSetup2ndStep] = useState<"striker" | "nonStriker" | "bowler">("striker");

  const pName = useCallback(
    (pid: string | null | undefined) => {
      if (!pid) return "—";
      return match?.playerNames?.[pid] ?? players.find((p) => p.id === pid)?.name ?? "Unknown";
    },
    [match, players]
  );

  const tName = useCallback(
    (tid: string | null | undefined) => {
      if (!tid) return "—";
      return match?.teamNames?.[tid]?.shortName ?? tid;
    },
    [match]
  );

  const refreshState = useCallback(() => {
    const m = useStore.getState().matches.find((x) => x.id === id);
    if (!m) return;
    const inn = m.innings[m.currentInnings];
    if (!inn) return;

    if (m.status === "completed") { setInputMode("matchEnd"); return; }
    if (inn.closed && m.currentInnings === 0) { setInputMode("inningsEnd"); return; }
    if (inn.pendingNewOver) { setInputMode("bowlerSelect"); return; }
    if (!inn.strikerId) { setBatterPosition("striker"); setInputMode("batterSelect"); return; }
    if (!inn.nonStrikerId) { setBatterPosition("nonStriker"); setInputMode("batterSelect"); return; }
    setInputMode("normal");
  }, [id]);

  useEffect(() => {
    if (match) refreshState();
  }, []);

  if (!match) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.notFound, { color: colors.foreground }]}>Match not found</Text>
      </View>
    );
  }

  const inn = match.innings[match.currentInnings];
  const totalRuns = inn ? inningsRuns(inn) : 0;
  const totalWkts = inn ? inningsWickets(inn) : 0;
  const rr = inn ? runRate(inn) : 0;
  const rrr = inn && match.currentInnings === 1 ? requiredRate(inn, match.overs) : null;
  const overStr = inn ? oversString(inn) : "0.0";
  const overBalls = inn ? currentOverBalls(inn) : [];
  const yetToBatIds = inn ? yetToBat(inn) : [];
  const retiredIds = inn?.retiredIds ?? [];

  const striker = inn?.strikerId ? batterStats(inn, inn.strikerId, players) : null;
  const nonStriker = inn?.nonStrikerId ? batterStats(inn, inn.nonStrikerId, players) : null;
  const currentBowlerStats = inn?.bowlerId ? bowlerStats(inn, inn.bowlerId) : null;

  const availableBatters = [
    ...yetToBatIds.map((pid) => ({ id: pid, label: pName(pid), sub: "Yet to bat" })),
    ...retiredIds.map((pid) => ({ id: pid, label: pName(pid), sub: "Retired" })),
  ];

  const bowlingXI = inn?.bowlingXI ?? [];
  const availableBowlers = bowlingXI
    .filter((pid) => pid !== inn?.previousBowlerId)
    .map((pid) => ({ id: pid, label: pName(pid) }));

  const allBowlers = bowlingXI.map((pid) => ({ id: pid, label: pName(pid) }));

  const fieldingTeamPlayers = (inn?.bowlingTeamId === match.teamAId ? match.playingXIA : match.playingXIB)
    .map((pid) => ({ id: pid, label: pName(pid) }));

  const handleRun = (runs: number, extra: ExtraType = null) => {
    if (!inn?.strikerId || !inn?.bowlerId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    storeRecordBall(match.id, { runs, extra });
    setSelectedExtra(null);
    setSelectedWicketType(null);
    refreshState();
  };

  const handleWicket = (type: WicketType, fielderId?: string) => {
    if (!inn?.strikerId || !inn?.bowlerId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    if (type === "retired") {
      const retiredStore = useStore.getState().retireBatter;
      retiredStore(match.id, inn.strikerId);
      setInputMode("batterSelect");
      setBatterPosition("striker");
      setSelectedWicketType(null);
      return;
    }

    storeRecordBall(match.id, {
      runs: 0,
      extra: null,
      wicket: { type, outPlayerId: inn.strikerId, fielderId },
    });
    setSelectedWicketType(null);
    setInputMode("normal");
    refreshState();
  };

  const handleUndo = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    storeUndo(match.id);
    refreshState();
  };

  const handleBowlerSelect = (bowlerId: string) => {
    storeSetBowler(match.id, bowlerId);
    refreshState();
  };

  const handleBatterSelect = (batterId: string, pos: "striker" | "nonStriker") => {
    storeSetNewBatter(match.id, batterId, pos);
    refreshState();
  };

  const handleStartSecondInnings = () => {
    setSetup2ndStep("striker");
    setSetup2ndStriker("");
    setSetup2ndNonStriker("");
    setSetup2ndBowler("");
    setInputMode("setup2nd");
  };

  const handleConfirmSecondInnings = () => {
    if (!setup2ndStriker || !setup2ndNonStriker || !setup2ndBowler) return;
    storeStartSecondInnings(match.id, {
      strikerId: setup2ndStriker,
      nonStrikerId: setup2ndNonStriker,
      bowlerId: setup2ndBowler,
    });
    setInputMode("normal");
  };

  const inn2BattingXI = (() => {
    if (!match || match.innings.length < 1) return [];
    const inn1 = match.innings[0];
    const batTeam2 = inn1.bowlingTeamId;
    const xi2 = batTeam2 === match.teamAId ? match.playingXIA : match.playingXIB;
    return xi2.map((pid) => ({ id: pid, label: pName(pid) }));
  })();
  const inn2BowlingXI = (() => {
    if (!match || match.innings.length < 1) return [];
    const inn1 = match.innings[0];
    const bowlTeam2 = inn1.battingTeamId;
    const xi2 = bowlTeam2 === match.teamAId ? match.playingXIA : match.playingXIB;
    return xi2.map((pid) => ({ id: pid, label: pName(pid) }));
  })();

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const renderBallDot = ({ item, index }: { item: Ball; index: number }) => {
    const label = ballLabel(item);
    const bgColor = getBallColor(item, colors);
    return (
      <View key={index} style={[styles.ballDot, { backgroundColor: bgColor }]}>
        <Text style={styles.ballDotText}>{label}</Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.surface ?? colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTeams, { color: colors.mutedForeground }]}>
            {tName(match.teamAId)} vs {tName(match.teamBId)}
          </Text>
          <Text style={[styles.headerOvers, { color: colors.mutedForeground }]}>
            {match.overs} overs
          </Text>
        </View>
        <View style={styles.headerRight}>
          {match.status === "live" && inn && !inn.closed && inn.balls.length > 0 && (
            <TouchableOpacity onPress={handleUndo} style={styles.headerBtn}>
              <Feather name="rotate-ccw" size={20} color={colors.accent} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => router.push(`/scorecard/${match.id}/${match.slug ?? "match"}/batting`)}
            style={styles.headerBtn}
          >
            <Feather name="bar-chart-2" size={20} color={colors.foreground} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 280 }}>
        {/* Score */}
        {inn && (
          <View style={[styles.scoreSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.battingTeam}>
              <Text style={[styles.battingTeamName, { color: colors.primary }]}>
                {tName(inn.battingTeamId)}
              </Text>
              {match.status === "live" && (
                <View style={[styles.liveDot, { backgroundColor: colors.liveGreen }]} />
              )}
            </View>
            <View style={styles.scoreRow}>
              <Text style={[styles.bigScore, { color: colors.foreground }]}>
                {totalRuns}/{totalWkts}
              </Text>
              <Text style={[styles.overs, { color: colors.mutedForeground }]}>
                ({overStr} ov)
              </Text>
            </View>
            <View style={styles.rateRow}>
              <Text style={[styles.rateText, { color: colors.mutedForeground }]}>
                RR: {rr.toFixed(2)}
              </Text>
              {inn.target !== undefined && (
                <>
                  <Text style={[styles.rateText, { color: colors.accent }]}>
                    Target: {inn.target}
                  </Text>
                  {rrr !== null && (
                    <Text style={[styles.rateText, { color: colors.liveGreen }]}>
                      Need: {inn.target - totalRuns} @ {rrr.toFixed(2)}
                    </Text>
                  )}
                </>
              )}
              {match.currentInnings === 0 && match.innings[0] && (
                <Text style={[styles.rateText, { color: colors.mutedForeground }]}>
                  Innings 1
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Batters */}
        {inn && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <BatterRow
              name={pName(inn.strikerId)}
              stats={striker}
              isStriker
              colors={colors}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <BatterRow
              name={pName(inn.nonStrikerId)}
              stats={nonStriker}
              isStriker={false}
              colors={colors}
            />
          </View>
        )}

        {/* Bowler */}
        {inn?.bowlerId && currentBowlerStats && (
          <View style={[styles.card, styles.bowlerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.bowlerLeft}>
              <Text style={[styles.bowlerName, { color: colors.foreground }]}>{pName(inn.bowlerId)}</Text>
              <Text style={[styles.bowlerFigures, { color: colors.mutedForeground }]}>
                {bowlerOversString(currentBowlerStats)}-{currentBowlerStats.maidens}-{currentBowlerStats.runsConceded}-{currentBowlerStats.wickets}
              </Text>
            </View>
            <Text style={[styles.economy, { color: colors.primary }]}>
              Eco {currentBowlerStats.economy.toFixed(2)}
            </Text>
          </View>
        )}

        {/* Over balls */}
        {inn && overBalls.length > 0 && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.overLabel, { color: colors.mutedForeground }]}>This Over</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.ballsRow}>
                {overBalls.map((b, i) => (
                  <View key={i} style={[styles.ballDot, { backgroundColor: getBallColor(b, colors) }]}>
                    <Text style={styles.ballDotText}>{ballLabel(b)}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Previous innings score if 2nd innings */}
        {match.currentInnings === 1 && match.innings[0] && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.prevLabel, { color: colors.mutedForeground }]}>
              {tName(match.innings[0].battingTeamId)} (1st) —{" "}
              <Text style={{ color: colors.foreground, fontWeight: "700" }}>
                {inningsRuns(match.innings[0])}/{inningsWickets(match.innings[0])}
              </Text>{" "}
              ({oversString(match.innings[0])} ov)
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Input panel */}
      <View style={[styles.inputPanel, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 8) }]}>
        {inputMode === "matchEnd" && (
          <MatchEndPanel match={match} colors={colors} />
        )}
        {inputMode === "inningsEnd" && (
          <InningsEndPanel
            match={match}
            inn={inn!}
            colors={colors}
            onStart2nd={handleStartSecondInnings}
            onEndMatch={() => {
              Alert.alert("End Match", "End match without 2nd innings?", [
                { text: "Cancel", style: "cancel" },
                { text: "End", style: "destructive", onPress: () => { storeEndMatch(match.id, "Match ended"); setInputMode("matchEnd"); } },
              ]);
            }}
            pName={pName}
          />
        )}
        {inputMode === "setup2nd" && (
          <Setup2ndPanel
            step={setup2ndStep}
            batters={inn2BattingXI.filter((p) => p.id !== (setup2ndStep === "nonStriker" ? setup2ndStriker : ""))}
            bowlers={inn2BowlingXI}
            striker={setup2ndStriker}
            nonStriker={setup2ndNonStriker}
            bowler={setup2ndBowler}
            onSelectStriker={(id) => { setSetup2ndStriker(id); setSetup2ndStep("nonStriker"); }}
            onSelectNonStriker={(id) => { setSetup2ndNonStriker(id); setSetup2ndStep("bowler"); }}
            onSelectBowler={(id) => { setSetup2ndBowler(id); }}
            onConfirm={handleConfirmSecondInnings}
            colors={colors}
          />
        )}
        {inputMode === "bowlerSelect" && (
          <SelectPanel
            title="Select New Bowler"
            items={availableBowlers.length > 0 ? availableBowlers : allBowlers}
            onSelect={handleBowlerSelect}
            colors={colors}
          />
        )}
        {inputMode === "batterSelect" && (
          <SelectPanel
            title={batterPosition === "striker" ? "New Batsman (on strike)" : "New Batsman (non-strike)"}
            items={availableBatters}
            onSelect={(id) => handleBatterSelect(id, batterPosition)}
            colors={colors}
          />
        )}
        {inputMode === "wicket" && (
          <WicketPanel
            colors={colors}
            onType={(type, needsFielder) => {
              if (type === "retired") {
                handleWicket("retired");
                return;
              }
              if (needsFielder) {
                setSelectedWicketType(type);
                setInputMode("fielder");
              } else {
                handleWicket(type);
                setInputMode("normal");
                refreshState();
              }
            }}
            onCancel={() => setInputMode("normal")}
          />
        )}
        {inputMode === "fielder" && selectedWicketType && (
          <FielderPanel
            players={fieldingTeamPlayers}
            colors={colors}
            wicketType={selectedWicketType}
            onSelect={(fielderId) => {
              handleWicket(selectedWicketType, fielderId || undefined);
              setInputMode("normal");
              refreshState();
            }}
            onSkip={() => {
              handleWicket(selectedWicketType);
              setInputMode("normal");
              refreshState();
            }}
            onCancel={() => { setSelectedWicketType(null); setInputMode("wicket"); }}
          />
        )}
        {inputMode === "extra" && selectedExtra && (
          <ExtraRunPad
            extraType={selectedExtra}
            colors={colors}
            onRun={(runs) => handleRun(runs, selectedExtra)}
            onCancel={() => { setSelectedExtra(null); setInputMode("normal"); }}
          />
        )}
        {inputMode === "normal" && match.status === "live" && inn && !inn.closed && (
          <RunPad
            colors={colors}
            onRun={handleRun}
            onExtra={(et) => { setSelectedExtra(et); setInputMode("extra"); }}
            onWicket={() => setInputMode("wicket")}
            onSwap={() => { storeSwapStrike(match.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            canInput={!!(inn.strikerId && inn.bowlerId && !inn.pendingNewOver)}
          />
        )}
      </View>
    </View>
  );
}

function BatterRow({
  name, stats, isStriker, colors,
}: {
  name: string;
  stats: ReturnType<typeof batterStats> | null;
  isStriker: boolean;
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
}) {
  return (
    <View style={styles.batterRow}>
      <View style={styles.batterLeft}>
        <Text style={[styles.batterName, { color: name === "—" ? colors.mutedForeground : colors.foreground }]}>
          {name}{isStriker ? " *" : ""}
        </Text>
      </View>
      {stats && (
        <View style={styles.batterStats}>
          <Text style={[styles.batterRuns, { color: colors.foreground }]}>{stats.runs}</Text>
          <Text style={[styles.batterBalls, { color: colors.mutedForeground }]}>({stats.balls})</Text>
          <Text style={[styles.batterExtra, { color: colors.mutedForeground }]}>4s:{stats.fours}</Text>
          <Text style={[styles.batterExtra, { color: colors.mutedForeground }]}>6s:{stats.sixes}</Text>
          <Text style={[styles.batterSR, { color: colors.primary }]}>{stats.sr.toFixed(0)}</Text>
        </View>
      )}
    </View>
  );
}

function RunPad({
  colors, onRun, onExtra, onWicket, onSwap, canInput,
}: {
  colors: any;
  onRun: (runs: number) => void;
  onExtra: (et: "wd" | "nb" | "b" | "lb") => void;
  onWicket: () => void;
  onSwap: () => void;
  canInput: boolean;
}) {
  const opacity = canInput ? 1 : 0.4;
  return (
    <View style={[styles.runPad, { opacity }]} pointerEvents={canInput ? "auto" : "none"}>
      <View style={styles.runRow}>
        {[0, 1, 2, 3, 4, 5, 6].map((r) => (
          <TouchableOpacity
            key={r}
            style={[styles.runBtn, {
              backgroundColor: r === 4 ? colors.runBlue : r === 6 ? colors.boundaryPurple : r === 0 ? colors.secondary : colors.secondary,
              borderColor: r === 4 ? colors.runBlue : r === 6 ? colors.boundaryPurple : colors.border,
            }]}
            onPress={() => onRun(r)}
          >
            <Text style={[styles.runBtnText, { color: r === 4 || r === 6 ? "#fff" : colors.foreground }]}>
              {r}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.extraRow}>
        {(["wd", "nb", "b", "lb"] as const).map((et) => (
          <TouchableOpacity
            key={et}
            style={[styles.extraBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            onPress={() => onExtra(et)}
          >
            <Text style={[styles.extraBtnText, { color: colors.wideYellow }]}>
              {et === "wd" ? "Wd" : et === "nb" ? "Nb" : et === "b" ? "B" : "Lb"}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.extraBtn, { backgroundColor: colors.wicketRed, borderColor: colors.wicketRed }]}
          onPress={onWicket}
        >
          <Text style={[styles.extraBtnText, { color: "#fff" }]}>W</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.extraBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          onPress={onSwap}
        >
          <Feather name="refresh-cw" size={16} color={colors.foreground} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ExtraRunPad({
  extraType, colors, onRun, onCancel,
}: {
  extraType: "wd" | "nb" | "b" | "lb";
  colors: any;
  onRun: (runs: number) => void;
  onCancel: () => void;
}) {
  const label = extraType === "wd" ? "Wide" : extraType === "nb" ? "No Ball" : extraType === "b" ? "Bye" : "Leg Bye";
  const maxRuns = 7;
  return (
    <View>
      <View style={styles.extraHeader}>
        <Text style={[styles.extraTitle, { color: colors.wideYellow }]}>{label} — select runs</Text>
        <TouchableOpacity onPress={onCancel}>
          <Feather name="x" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
      <View style={styles.runRow}>
        {Array.from({ length: maxRuns + 1 }, (_, i) => i).map((r) => (
          <TouchableOpacity
            key={r}
            style={[styles.runBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            onPress={() => onRun(r)}
          >
            <Text style={[styles.runBtnText, { color: colors.foreground }]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function WicketPanel({
  colors, onType, onCancel,
}: {
  colors: any;
  onType: (type: WicketType, needsFielder: boolean) => void;
  onCancel: () => void;
}) {
  return (
    <View>
      <View style={styles.extraHeader}>
        <Text style={[styles.extraTitle, { color: colors.wicketRed }]}>Wicket — select type</Text>
        <TouchableOpacity onPress={onCancel}>
          <Feather name="x" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
      <View style={styles.wicketGrid}>
        {WICKET_TYPES.map((wt) => (
          <TouchableOpacity
            key={wt.type}
            style={[styles.wicketBtn, { backgroundColor: wt.type === "retired" ? colors.secondary : colors.wicketRed + "22", borderColor: wt.type === "retired" ? colors.border : colors.wicketRed }]}
            onPress={() => onType(wt.type, wt.needsFielder)}
          >
            <Text style={[styles.wicketBtnText, { color: wt.type === "retired" ? colors.mutedForeground : colors.wicketRed }]}>
              {wt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function FielderPanel({
  players, colors, wicketType, onSelect, onSkip, onCancel,
}: {
  players: { id: string; label: string }[];
  colors: any;
  wicketType: WicketType;
  onSelect: (id: string) => void;
  onSkip: () => void;
  onCancel: () => void;
}) {
  const label = wicketType === "caught" ? "Fielder (catcher)" : wicketType === "stumped" ? "Wicket-keeper" : "Fielder (run out)";
  return (
    <View style={{ maxHeight: 220 }}>
      <View style={styles.extraHeader}>
        <Text style={[styles.extraTitle, { color: colors.foreground }]}>{label}</Text>
        <TouchableOpacity onPress={onCancel}>
          <Feather name="x" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
      <ScrollView>
        <TouchableOpacity
          style={[styles.playerItem, { borderColor: colors.border }]}
          onPress={onSkip}
        >
          <Text style={[styles.playerItemText, { color: colors.mutedForeground }]}>No fielder</Text>
        </TouchableOpacity>
        {players.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={[styles.playerItem, { borderColor: colors.border }]}
            onPress={() => onSelect(p.id)}
          >
            <Text style={[styles.playerItemText, { color: colors.foreground }]}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

function SelectPanel({
  title, items, onSelect, colors,
}: {
  title: string;
  items: { id: string; label: string; sub?: string }[];
  onSelect: (id: string) => void;
  colors: any;
}) {
  return (
    <View style={{ maxHeight: 220 }}>
      <Text style={[styles.selectTitle, { color: colors.foreground }]}>{title}</Text>
      {items.length === 0 ? (
        <Text style={[styles.noItems, { color: colors.mutedForeground }]}>No players available</Text>
      ) : (
        <ScrollView>
          {items.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.playerItem, { borderColor: colors.border }]}
              onPress={() => onSelect(p.id)}
            >
              <Text style={[styles.playerItemText, { color: colors.foreground }]}>{p.label}</Text>
              {p.sub && <Text style={[styles.playerSub, { color: colors.mutedForeground }]}>{p.sub}</Text>}
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function InningsEndPanel({
  match, inn, colors, onStart2nd, onEndMatch, pName,
}: {
  match: Match;
  inn: InningsState;
  colors: any;
  onStart2nd: () => void;
  onEndMatch: () => void;
  pName: (id: string | null | undefined) => string;
}) {
  const runs = inningsRuns(inn);
  const wkts = inningsWickets(inn);
  const os = oversString(inn);
  const batTeam = match.teamNames?.[inn.battingTeamId]?.name ?? inn.battingTeamId;
  return (
    <View style={styles.endPanel}>
      <Text style={[styles.endTitle, { color: colors.foreground }]}>1st Innings Complete</Text>
      <Text style={[styles.endScore, { color: colors.primary }]}>{batTeam}: {runs}/{wkts} ({os} ov)</Text>
      <View style={styles.endBtns}>
        <TouchableOpacity style={[styles.endBtn, { backgroundColor: colors.primary }]} onPress={onStart2nd}>
          <Text style={[styles.endBtnText, { color: colors.primaryForeground }]}>Start 2nd Innings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.endBtn, { backgroundColor: colors.secondary }]} onPress={onEndMatch}>
          <Text style={[styles.endBtnText, { color: colors.destructive }]}>End Match</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Setup2ndPanel({
  step, batters, bowlers, striker, nonStriker, bowler,
  onSelectStriker, onSelectNonStriker, onSelectBowler, onConfirm, colors,
}: {
  step: "striker" | "nonStriker" | "bowler";
  batters: { id: string; label: string }[];
  bowlers: { id: string; label: string }[];
  striker: string; nonStriker: string; bowler: string;
  onSelectStriker: (id: string) => void;
  onSelectNonStriker: (id: string) => void;
  onSelectBowler: (id: string) => void;
  onConfirm: () => void;
  colors: any;
}) {
  const titles = { striker: "Select Opener (striker)", nonStriker: "Select Opener (non-striker)", bowler: "Select Opening Bowler" };
  const items = step === "bowler" ? bowlers : batters;
  const onSelect = step === "striker" ? onSelectStriker : step === "nonStriker" ? onSelectNonStriker : onSelectBowler;

  return (
    <View style={{ maxHeight: 240 }}>
      <Text style={[styles.selectTitle, { color: colors.foreground }]}>2nd Innings: {titles[step]}</Text>
      {step === "bowler" && striker && nonStriker && (
        <TouchableOpacity
          style={[styles.confirmBtn, { backgroundColor: colors.primary, opacity: bowler ? 1 : 0.4, marginBottom: 8 }]}
          onPress={onConfirm}
          disabled={!bowler}
        >
          <Text style={[styles.confirmBtnText, { color: colors.primaryForeground }]}>Start 2nd Innings</Text>
        </TouchableOpacity>
      )}
      <ScrollView>
        {items.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={[styles.playerItem, { borderColor: (step === "striker" ? striker : step === "nonStriker" ? nonStriker : bowler) === p.id ? colors.primary : colors.border }]}
            onPress={() => onSelect(p.id)}
          >
            <Text style={[styles.playerItemText, { color: colors.foreground }]}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

function MatchEndPanel({ match, colors }: { match: Match; colors: any }) {
  return (
    <View style={styles.endPanel}>
      <Text style={[styles.endTitle, { color: colors.foreground }]}>Match Complete</Text>
      {match.result && (
        <Text style={[styles.endScore, { color: colors.primary }]}>{match.result}</Text>
      )}
      <TouchableOpacity
        style={[styles.endBtn, { backgroundColor: colors.primary }]}
        onPress={() => router.push(`/scorecard/${match.id}/${match.slug ?? "match"}/batting`)}
      >
        <Text style={[styles.endBtnText, { color: colors.primaryForeground }]}>View Scorecard</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  notFound: { flex: 1, textAlign: "center", marginTop: 100, fontSize: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  headerBtn: { padding: 8 },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTeams: { fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  headerOvers: { fontSize: 11 },
  headerRight: { flexDirection: "row", alignItems: "center" },
  scroll: { flex: 1 },
  scoreSection: {
    margin: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  battingTeam: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  battingTeamName: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  scoreRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  bigScore: { fontSize: 44, fontWeight: "700", fontFamily: "Inter_700Bold" },
  overs: { fontSize: 16, fontWeight: "400" },
  rateRow: { flexDirection: "row", gap: 16, marginTop: 4, flexWrap: "wrap" },
  rateText: { fontSize: 13 },
  card: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  bowlerCard: { flexDirection: "row", alignItems: "center" },
  bowlerLeft: { flex: 1 },
  bowlerName: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  bowlerFigures: { fontSize: 13, marginTop: 2 },
  economy: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  divider: { height: 1, marginVertical: 10 },
  batterRow: { flexDirection: "row", alignItems: "center" },
  batterLeft: { flex: 1 },
  batterName: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  batterStats: { flexDirection: "row", alignItems: "center", gap: 6 },
  batterRuns: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold" },
  batterBalls: { fontSize: 13 },
  batterExtra: { fontSize: 12 },
  batterSR: { fontSize: 12, fontWeight: "600" },
  overLabel: { fontSize: 11, marginBottom: 8, fontWeight: "500", textTransform: "uppercase", letterSpacing: 0.5 },
  ballsRow: { flexDirection: "row", gap: 6 },
  ballDot: {
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  ballDotText: { color: "#fff", fontSize: 11, fontWeight: "700", fontFamily: "Inter_700Bold" },
  prevLabel: { fontSize: 13 },
  inputPanel: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingTop: 12,
    paddingHorizontal: 14,
  },
  runPad: {},
  runRow: { flexDirection: "row", gap: 6, marginBottom: 8 },
  runBtn: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 52,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  runBtnText: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold" },
  extraRow: { flexDirection: "row", gap: 6 },
  extraBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  extraBtnText: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  extraHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  extraTitle: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  wicketGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wicketBtn: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
  wicketBtnText: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  playerItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
  playerItemText: { fontSize: 15, fontWeight: "500" },
  playerSub: { fontSize: 12 },
  selectTitle: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold", marginBottom: 8 },
  noItems: { fontSize: 14, textAlign: "center", paddingVertical: 12 },
  endPanel: { gap: 10 },
  endTitle: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold" },
  endScore: { fontSize: 15, fontWeight: "600" },
  endBtns: { flexDirection: "row", gap: 10 },
  endBtn: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  endBtnText: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  confirmBtn: { borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  confirmBtnText: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
});
