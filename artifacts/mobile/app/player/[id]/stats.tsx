import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo } from "react";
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
import { batterStats, bowlerStats, bowlerOversString } from "@/lib/calc";
import { useStore } from "@/lib/store";

export default function PlayerStatsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const player = useStore((s) => s.players.find((p) => p.id === id));
  const allPlayers = useStore((s) => s.players);
  const matches = useStore((s) => s.matches);
  const teams = useStore((s) => s.teams);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const stats = useMemo(() => {
    if (!id) return null;

    const batting: {
      runs: number; balls: number; fours: number; sixes: number;
      notOuts: number; matchCount: number; highScore: number;
      fifties: number; hundreds: number;
    } = {
      runs: 0, balls: 0, fours: 0, sixes: 0,
      notOuts: 0, matchCount: 0, highScore: 0,
      fifties: 0, hundreds: 0,
    };

    const bowling: {
      legalBalls: number; runsConceded: number; wickets: number;
      maidens: number; matchCount: number; bestWickets: number;
      bestRuns: number;
    } = {
      legalBalls: 0, runsConceded: 0, wickets: 0,
      maidens: 0, matchCount: 0, bestWickets: 0, bestRuns: 9999,
    };

    for (const match of matches) {
      if (match.status !== "completed" && match.status !== "live") continue;

      let batted = false;
      let bowled = false;

      for (const inn of match.innings) {
        const isInBattingXI = inn.battingOrder.includes(id) || inn.strikerId === id || inn.nonStrikerId === id;
        const isInBowlingXI = inn.bowlingXI.includes(id);
        const appearedBatting = isInBattingXI || inn.balls.some((b) => b.batterId === id);
        const appearedBowling = isInBowlingXI || inn.balls.some((b) => b.bowlerId === id);

        if (appearedBatting) {
          const bs = batterStats(inn, id, allPlayers);
          batting.runs += bs.runs;
          batting.balls += bs.balls;
          batting.fours += bs.fours;
          batting.sixes += bs.sixes;
          if (!bs.out && !bs.retired) batting.notOuts++;
          if (bs.runs > batting.highScore) batting.highScore = bs.runs;
          if (bs.runs >= 100) batting.hundreds++;
          else if (bs.runs >= 50) batting.fifties++;
          batted = true;
        }

        if (appearedBowling) {
          const bwl = bowlerStats(inn, id);
          if (bwl.legalBalls > 0) {
            bowling.legalBalls += bwl.legalBalls;
            bowling.runsConceded += bwl.runsConceded;
            bowling.wickets += bwl.wickets;
            bowling.maidens += bwl.maidens;
            if (
              bwl.wickets > bowling.bestWickets ||
              (bwl.wickets === bowling.bestWickets && bwl.runsConceded < bowling.bestRuns)
            ) {
              bowling.bestWickets = bwl.wickets;
              bowling.bestRuns = bwl.runsConceded;
            }
            bowled = true;
          }
        }
      }

      if (batted) batting.matchCount++;
      if (bowled) bowling.matchCount++;
    }

    const battingInnings = batting.matchCount;
    const dismissals = battingInnings - batting.notOuts;
    const battingAvg = dismissals > 0 ? batting.runs / dismissals : batting.runs || 0;
    const sr = batting.balls > 0 ? (batting.runs / batting.balls) * 100 : 0;

    const bowlingOvers = bowling.legalBalls / 6;
    const economy = bowlingOvers > 0 ? bowling.runsConceded / bowlingOvers : 0;
    const bowlingAvg = bowling.wickets > 0 ? bowling.runsConceded / bowling.wickets : 0;
    const bowlingSR = bowling.wickets > 0 ? bowling.legalBalls / bowling.wickets : 0;

    return {
      batting: { ...batting, avg: battingAvg, sr, innings: battingInnings },
      bowling: { ...bowling, economy, avg: bowlingAvg, sr: bowlingSR },
    };
  }, [id, matches, allPlayers]);

  if (!player) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.notFound, { color: colors.foreground }]}>Player not found</Text>
      </View>
    );
  }

  const playerTeams = teams.filter((t) => player.teamIds.includes(t.id));

  const StatRow = ({ label, value }: { label: string; value: string | number }) => (
    <View style={[styles.statRow, { borderBottomColor: colors.border }]}>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.playerName, { color: colors.foreground }]}>{player.name}</Text>
          {playerTeams.length > 0 && (
            <Text style={[styles.playerTeam, { color: colors.mutedForeground }]}>
              {playerTeams.map((t) => t.shortName).join(" · ")}
            </Text>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        {/* Profile */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.profileRow}>
            {player.battingStyle && (
              <View style={[styles.pill, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>{player.battingStyle}</Text>
              </View>
            )}
            {player.bowlingStyle && player.bowlingStyle !== "none" && (
              <View style={[styles.pill, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>{player.bowlingStyle}</Text>
              </View>
            )}
            {player.playerRole && (
              <View style={[styles.pill, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>{player.playerRole}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Batting */}
        {stats && stats.batting.matchCount > 0 && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Batting</Text>
            <StatRow label="Matches" value={stats.batting.matchCount} />
            <StatRow label="Innings" value={stats.batting.innings} />
            <StatRow label="Runs" value={stats.batting.runs} />
            <StatRow label="Average" value={stats.batting.avg.toFixed(2)} />
            <StatRow label="Strike Rate" value={stats.batting.sr.toFixed(2)} />
            <StatRow label="High Score" value={stats.batting.highScore} />
            <StatRow label="50s" value={stats.batting.fifties} />
            <StatRow label="100s" value={stats.batting.hundreds} />
            <StatRow label="4s" value={stats.batting.fours} />
            <StatRow label="6s" value={stats.batting.sixes} />
            <StatRow label="Not Outs" value={stats.batting.notOuts} />
          </View>
        )}

        {/* Bowling */}
        {stats && stats.bowling.matchCount > 0 && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Bowling</Text>
            <StatRow label="Matches" value={stats.bowling.matchCount} />
            <StatRow label="Wickets" value={stats.bowling.wickets} />
            <StatRow
              label="Overs"
              value={`${Math.floor(stats.bowling.legalBalls / 6)}.${stats.bowling.legalBalls % 6}`}
            />
            <StatRow label="Runs" value={stats.bowling.runsConceded} />
            <StatRow label="Average" value={stats.bowling.wickets > 0 ? stats.bowling.avg.toFixed(2) : "—"} />
            <StatRow label="Economy" value={stats.bowling.economy.toFixed(2)} />
            <StatRow label="Strike Rate" value={stats.bowling.wickets > 0 ? stats.bowling.sr.toFixed(1) : "—"} />
            <StatRow label="Maidens" value={stats.bowling.maidens} />
            <StatRow
              label="Best Figures"
              value={stats.bowling.bestWickets > 0 ? `${stats.bowling.bestWickets}/${stats.bowling.bestRuns}` : "—"}
            />
          </View>
        )}

        {stats && stats.batting.matchCount === 0 && stats.bowling.matchCount === 0 && (
          <View style={styles.empty}>
            <Feather name="activity" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No match data yet</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Stats will appear once {player.name} plays a match
            </Text>
          </View>
        )}
      </ScrollView>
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
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 8 },
  headerCenter: { flex: 1, paddingHorizontal: 12 },
  playerName: { fontSize: 20, fontWeight: "700", fontFamily: "Inter_700Bold" },
  playerTeam: { fontSize: 13, marginTop: 2 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  profileRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  sectionTitle: { fontSize: 17, fontWeight: "700", fontFamily: "Inter_700Bold", marginBottom: 12 },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  statLabel: { fontSize: 14 },
  statValue: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 60 },
  emptyTitle: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold" },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 20, color: "#999" },
});
