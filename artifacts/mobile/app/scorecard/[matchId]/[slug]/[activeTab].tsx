import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";
import {
  batterStats,
  bowlerStats,
  bowlerOversString,
  inningsRuns,
  inningsWickets,
  oversString,
} from "@/lib/calc";
import { useStore } from "@/lib/store";
import type { InningsState, Player } from "@/lib/types";

const TABS = ["Batting", "Bowling", "Info"] as const;
type Tab = (typeof TABS)[number];

export default function ScorecardScreen() {
  const { matchId, activeTab } = useLocalSearchParams<{
    matchId: string;
    activeTab: string;
  }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const match = useStore((s) => s.matches.find((m) => m.id === matchId));
  const allPlayers = useStore((s) => s.players);

  const initTab: Tab =
    activeTab === "bowling" ? "Bowling" : activeTab === "info" ? "Info" : "Batting";
  const [tab, setTab] = useState<Tab>(initTab);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  if (!match) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.notFound, { color: colors.foreground }]}>Match not found</Text>
      </View>
    );
  }

  const pName = (pid: string | null | undefined) => {
    if (!pid) return "—";
    return match.playerNames?.[pid] ?? allPlayers.find((p) => p.id === pid)?.name ?? "Unknown";
  };

  const tName = (tid: string | null | undefined, short = false) => {
    if (!tid) return "—";
    const tn = match.teamNames?.[tid];
    if (short) return tn?.shortName ?? tid;
    return tn?.name ?? tid;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Custom header */}
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            {tName(match.teamAId, true)} vs {tName(match.teamBId, true)}
          </Text>
          {match.result && (
            <Text style={[styles.headerResult, { color: colors.primary }]}>{match.result}</Text>
          )}
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabBtn, tab === t && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
          >
            <Text style={[styles.tabText, { color: tab === t ? colors.primary : colors.mutedForeground }]}>
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 40 }}>
        {tab === "Batting" &&
          match.innings.map((inn, idx) => (
            <BattingCard
              key={idx}
              inn={inn}
              inningsNum={idx + 1}
              pName={pName}
              tName={tName}
              allPlayers={allPlayers}
              colors={colors}
            />
          ))}
        {tab === "Bowling" &&
          match.innings.map((inn, idx) => (
            <BowlingCard
              key={idx}
              inn={inn}
              inningsNum={idx + 1}
              pName={pName}
              tName={tName}
              colors={colors}
            />
          ))}
        {tab === "Info" && (
          <InfoCard match={match} pName={pName} tName={tName} colors={colors} />
        )}
      </ScrollView>
    </View>
  );
}

function BattingCard({
  inn, inningsNum, pName, tName, allPlayers, colors,
}: {
  inn: InningsState;
  inningsNum: number;
  pName: (id?: string | null) => string;
  tName: (id?: string | null, short?: boolean) => string;
  allPlayers: Player[];
  colors: any;
}) {
  const totalRuns = inningsRuns(inn);
  const totalWkts = inningsWickets(inn);
  const overStr = oversString(inn);

  const extras = inn.balls.reduce((s, b) => s + b.extraRuns, 0);
  const wides = inn.balls.filter((b) => b.extra === "wd").reduce((s, b) => s + b.extraRuns, 0);
  const nbs = inn.balls.filter((b) => b.extra === "nb").reduce((s, b) => s + (inn.balls[0]?.extraRuns ?? 0), 0);
  const byes = inn.balls.filter((b) => b.extra === "b").reduce((s, b) => s + b.extraRuns, 0);
  const lbs = inn.balls.filter((b) => b.extra === "lb").reduce((s, b) => s + b.extraRuns, 0);

  const battedIds = useMemo(() => {
    const seen = new Set<string>();
    const order: string[] = [];
    if (inn.strikerId && !seen.has(inn.strikerId)) { seen.add(inn.strikerId); order.push(inn.strikerId); }
    if (inn.nonStrikerId && !seen.has(inn.nonStrikerId)) { seen.add(inn.nonStrikerId); order.push(inn.nonStrikerId); }
    for (const b of inn.balls) {
      if (!seen.has(b.batterId)) { seen.add(b.batterId); order.push(b.batterId); }
    }
    for (const id of inn.battingOrder) {
      if (!seen.has(id)) { seen.add(id); order.push(id); }
    }
    return order;
  }, [inn]);

  return (
    <View style={styles.inningsSection}>
      <View style={[styles.inningsHeader, { backgroundColor: colors.secondary }]}>
        <Text style={[styles.inningsTitle, { color: colors.primary }]}>
          {tName(inn.battingTeamId)} — {inningsNum === 1 ? "1st" : "2nd"} Innings
        </Text>
        <Text style={[styles.inningsScore, { color: colors.foreground }]}>
          {totalRuns}/{totalWkts} ({overStr} ov)
        </Text>
      </View>

      {/* Column headers */}
      <View style={[styles.row, styles.tableHeader, { backgroundColor: colors.muted }]}>
        <Text style={[styles.playerCol, styles.headerText, { color: colors.mutedForeground }]}>Batter</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>R</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>B</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>4s</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>6s</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>SR</Text>
      </View>

      {battedIds.map((pid) => {
        const stats = batterStats(inn, pid, allPlayers);
        const isCurrentStriker = inn.strikerId === pid;
        const isCurrentNS = inn.nonStrikerId === pid;
        const isCurrent = isCurrentStriker || isCurrentNS;
        const notYetBat = stats.balls === 0 && !stats.out && !isCurrent && !stats.retired;
        return (
          <View key={pid} style={[styles.row, styles.tableRow, { borderBottomColor: colors.border }]}>
            <View style={styles.playerCol}>
              <Text style={[styles.batterName, { color: isCurrent ? colors.primary : colors.foreground }]}>
                {pName(pid)}{isCurrentStriker ? " *" : isCurrentNS ? " †" : ""}
              </Text>
              {!notYetBat && (
                <Text style={[styles.outDesc, { color: colors.mutedForeground }]}>
                  {stats.out ? (stats.outDesc ?? "out") : stats.retired ? "retired hurt" : isCurrent ? "batting" : "not out"}
                </Text>
              )}
              {notYetBat && (
                <Text style={[styles.outDesc, { color: colors.mutedForeground }]}>did not bat</Text>
              )}
            </View>
            <Text style={[styles.numCol, styles.cellText, { color: colors.foreground, fontWeight: "700" }]}>
              {notYetBat ? "-" : stats.runs}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {notYetBat ? "-" : stats.balls}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {notYetBat ? "-" : stats.fours}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {notYetBat ? "-" : stats.sixes}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {notYetBat ? "-" : stats.sr.toFixed(1)}
            </Text>
          </View>
        );
      })}

      <View style={[styles.extrasRow, { borderTopColor: colors.border }]}>
        <Text style={[styles.extrasLabel, { color: colors.mutedForeground }]}>
          Extras: {extras} (wd {wides}, nb {nbs}, b {byes}, lb {lbs})
        </Text>
      </View>
      <View style={[styles.totalRow, { backgroundColor: colors.secondary }]}>
        <Text style={[styles.totalText, { color: colors.foreground }]}>
          Total: {totalRuns}/{totalWkts} ({overStr} ov)
        </Text>
      </View>
    </View>
  );
}

function BowlingCard({
  inn, inningsNum, pName, tName, colors,
}: {
  inn: InningsState;
  inningsNum: number;
  pName: (id?: string | null) => string;
  tName: (id?: string | null, short?: boolean) => string;
  colors: any;
}) {
  const bowlerIds = useMemo(() => {
    const seen = new Set<string>();
    const order: string[] = [];
    for (const b of inn.balls) {
      if (!seen.has(b.bowlerId)) { seen.add(b.bowlerId); order.push(b.bowlerId); }
    }
    if (inn.bowlerId && !seen.has(inn.bowlerId)) { order.push(inn.bowlerId); }
    return order;
  }, [inn]);

  return (
    <View style={styles.inningsSection}>
      <View style={[styles.inningsHeader, { backgroundColor: colors.secondary }]}>
        <Text style={[styles.inningsTitle, { color: colors.primary }]}>
          {tName(inn.bowlingTeamId)} — Bowling ({inningsNum === 1 ? "1st" : "2nd"} Innings)
        </Text>
      </View>

      <View style={[styles.row, styles.tableHeader, { backgroundColor: colors.muted }]}>
        <Text style={[styles.playerCol, styles.headerText, { color: colors.mutedForeground }]}>Bowler</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>O</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>M</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>R</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>W</Text>
        <Text style={[styles.numCol, styles.headerText, { color: colors.mutedForeground }]}>Eco</Text>
      </View>

      {bowlerIds.map((pid) => {
        const stats = bowlerStats(inn, pid);
        const isCurrent = inn.bowlerId === pid;
        return (
          <View key={pid} style={[styles.row, styles.tableRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.playerCol, styles.batterName, { color: isCurrent ? colors.primary : colors.foreground }]}>
              {pName(pid)}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {bowlerOversString(stats)}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {stats.maidens}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {stats.runsConceded}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: stats.wickets > 0 ? colors.wicketRed : colors.foreground, fontWeight: "700" }]}>
              {stats.wickets}
            </Text>
            <Text style={[styles.numCol, styles.cellText, { color: colors.mutedForeground }]}>
              {stats.economy.toFixed(2)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function InfoCard({
  match, pName, tName, colors,
}: {
  match: any;
  pName: (id?: string | null) => string;
  tName: (id?: string | null, short?: boolean) => string;
  colors: any;
}) {
  const tossWinner = tName(match.tossWinnerId);
  const tossDecision = match.tossDecision === "bat" ? "elected to bat" : "elected to bowl";
  const date = new Date(match.createdAt).toLocaleDateString(undefined, { dateStyle: "long" });

  const rows = [
    ["Teams", `${tName(match.teamAId)} vs ${tName(match.teamBId)}`],
    ["Format", `${match.overs} overs`],
    ["Toss", `${tossWinner} ${tossDecision}`],
    ["Date", date],
    ["Status", match.status === "completed" ? "Completed" : "Live"],
  ];
  if (match.result) rows.push(["Result", match.result]);

  return (
    <View style={styles.inningsSection}>
      <View style={[styles.inningsHeader, { backgroundColor: colors.secondary }]}>
        <Text style={[styles.inningsTitle, { color: colors.primary }]}>Match Info</Text>
      </View>
      {rows.map(([label, value], i) => (
        <View key={i} style={[styles.infoRow, { borderBottomColor: colors.border }]}>
          <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{label}</Text>
          <Text style={[styles.infoValue, { color: colors.foreground }]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  notFound: { textAlign: "center", marginTop: 100, fontSize: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 8 },
  headerCenter: { flex: 1, paddingHorizontal: 12 },
  headerTitle: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  headerResult: { fontSize: 12, fontWeight: "500", marginTop: 2 },
  tabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabText: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  scroll: { flex: 1 },
  inningsSection: { marginHorizontal: 12, marginTop: 14 },
  inningsHeader: {
    borderRadius: 8,
    padding: 12,
    marginBottom: 4,
  },
  inningsTitle: { fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  inningsScore: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold", marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center" },
  tableHeader: { paddingVertical: 6, paddingHorizontal: 8 },
  tableRow: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  headerText: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  playerCol: { flex: 2.5 },
  numCol: { flex: 1, textAlign: "right" },
  batterName: { fontSize: 14, fontWeight: "500", fontFamily: "Inter_500Medium" },
  outDesc: { fontSize: 11, marginTop: 1 },
  cellText: { fontSize: 14 },
  extrasRow: { paddingVertical: 8, paddingHorizontal: 8, borderTopWidth: 1 },
  extrasLabel: { fontSize: 12 },
  totalRow: { padding: 8, borderRadius: 6, marginTop: 4 },
  totalText: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  infoLabel: { fontSize: 13, fontWeight: "500" },
  infoValue: { fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold", flex: 1, textAlign: "right" },
});
