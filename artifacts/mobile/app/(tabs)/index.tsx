import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { inningsRuns, inningsWickets, oversString } from "@/lib/calc";
import { useStore } from "@/lib/store";
import type { Match } from "@/lib/types";

function MatchCard({ match }: { match: Match }) {
  const colors = useColors();
  const isLive = match.status === "live";
  const isCompleted = match.status === "completed";

  const inn1 = match.innings[0];
  const inn2 = match.innings[1];

  const teamAName = match.teamNames?.[match.teamAId]?.shortName ?? "TMA";
  const teamBName = match.teamNames?.[match.teamBId]?.shortName ?? "TMB";

  const inn1BatTeam = inn1 ? (match.teamNames?.[inn1.battingTeamId]?.shortName ?? "TMA") : teamAName;
  const inn2BatTeam = inn2 ? (match.teamNames?.[inn2.battingTeamId]?.shortName ?? "TMB") : teamBName;

  const inn1Runs = inn1 ? inningsRuns(inn1) : null;
  const inn1Wkts = inn1 ? inningsWickets(inn1) : null;
  const inn1Overs = inn1 ? oversString(inn1) : null;

  const inn2Runs = inn2 ? inningsRuns(inn2) : null;
  const inn2Wkts = inn2 ? inningsWickets(inn2) : null;
  const inn2Overs = inn2 ? oversString(inn2) : null;

  const handlePress = () => {
    if (isLive) {
      router.push(`/match/${match.id}`);
    } else if (isCompleted) {
      router.push(`/scorecard/${match.id}/${match.slug ?? "match"}/batting`);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {isLive && (
        <View style={[styles.liveBadge, { backgroundColor: colors.liveGreen }]}>
          <Text style={[styles.liveBadgeText, { color: "#fff" }]}>LIVE</Text>
        </View>
      )}

      <View style={styles.teamsRow}>
        <View style={styles.teamScore}>
          <Text style={[styles.teamName, { color: colors.foreground }]}>{inn1BatTeam}</Text>
          {inn1Runs !== null ? (
            <Text style={[styles.scoreText, { color: colors.foreground }]}>
              {inn1Runs}/{inn1Wkts}
              <Text style={[styles.oversText, { color: colors.mutedForeground }]}>
                {" "}({inn1Overs})
              </Text>
            </Text>
          ) : (
            <Text style={[styles.scoreText, { color: colors.mutedForeground }]}>Yet to bat</Text>
          )}
        </View>

        <Text style={[styles.vsText, { color: colors.mutedForeground }]}>vs</Text>

        <View style={[styles.teamScore, { alignItems: "flex-end" }]}>
          <Text style={[styles.teamName, { color: colors.foreground }]}>{inn2BatTeam}</Text>
          {inn2Runs !== null ? (
            <Text style={[styles.scoreText, { color: colors.foreground }]}>
              {inn2Runs}/{inn2Wkts}
              <Text style={[styles.oversText, { color: colors.mutedForeground }]}>
                {" "}({inn2Overs})
              </Text>
            </Text>
          ) : (
            <Text style={[styles.scoreText, { color: colors.mutedForeground }]}>Yet to bat</Text>
          )}
        </View>
      </View>

      {match.result ? (
        <Text style={[styles.result, { color: colors.primary }]}>{match.result}</Text>
      ) : (
        <Text style={[styles.overInfo, { color: colors.mutedForeground }]}>
          {match.overs} overs match
        </Text>
      )}
    </Pressable>
  );
}

export default function MatchesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const matches = useStore((s) => s.matches);

  const sorted = [...matches].sort((a, b) => b.createdAt - a.createdAt);
  const live = sorted.filter((m) => m.status === "live");
  const completed = sorted.filter((m) => m.status === "completed");

  const sections: Array<{ title: string; data: Match[] }> = [];
  if (live.length > 0) sections.push({ title: "Live", data: live });
  if (completed.length > 0) sections.push({ title: "Completed", data: completed });

  const allItems: Array<Match | { _sectionTitle: string }> = [];
  for (const s of sections) {
    allItems.push({ _sectionTitle: s.title });
    allItems.push(...s.data);
  }

  const renderItem = useCallback(
    ({ item }: { item: Match | { _sectionTitle: string } }) => {
      if ("_sectionTitle" in item) {
        return (
          <Text style={[styles.sectionHeader, { color: colors.mutedForeground }]}>
            {item._sectionTitle}
          </Text>
        );
      }
      return <MatchCard match={item} />;
    },
    [colors]
  );

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>CricBook</Text>
      </View>

      {allItems.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="play-circle" size={56} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No matches yet</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Create your first match to start scoring
          </Text>
        </View>
      ) : (
        <FlatList
          data={allItems}
          keyExtractor={(item, i) =>
            "_sectionTitle" in item ? `sec-${item._sectionTitle}` : item.id ?? String(i)
          }
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 + bottomPad }}
        />
      )}

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary, bottom: 24 + bottomPad + (Platform.OS === "web" ? 84 : 80) }]}
        onPress={() => router.push("/match/new")}
        activeOpacity={0.85}
      >
        <Feather name="plus" size={26} color={colors.primaryForeground} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 0,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginTop: 20,
    marginBottom: 8,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
    overflow: "hidden",
  },
  liveBadge: {
    alignSelf: "flex-start",
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 10,
  },
  liveBadgeText: { fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  teamsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  teamScore: { flex: 1 },
  teamName: {
    fontSize: 13,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  scoreText: {
    fontSize: 22,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  oversText: { fontSize: 13, fontWeight: "400" },
  vsText: {
    fontSize: 12,
    fontWeight: "500",
    marginHorizontal: 12,
  },
  result: {
    fontSize: 13,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  overInfo: { fontSize: 12 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyTitle: { fontSize: 20, fontWeight: "700", fontFamily: "Inter_700Bold" },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  fab: {
    position: "absolute",
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
