import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useStore } from "@/lib/store";
import type { Team } from "@/lib/types";

const STEPS = ["Teams", "Settings", "Batting XI", "Bowling XI", "Openers"];

export default function NewMatchScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const teams = useStore((s) => s.teams);
  const players = useStore((s) => s.players);
  const createMatch = useStore((s) => s.createMatch);

  const [step, setStep] = useState(0);
  const [teamAId, setTeamAId] = useState("");
  const [teamBId, setTeamBId] = useState("");
  const [overs, setOvers] = useState(20);
  const [tossWinnerId, setTossWinnerId] = useState("");
  const [tossDecision, setTossDecision] = useState<"bat" | "bowl">("bat");
  const [wideRuns, setWideRuns] = useState(1);
  const [nbRuns, setNbRuns] = useState(1);
  const [xia, setXia] = useState<string[]>([]);
  const [xib, setXib] = useState<string[]>([]);
  const [strikerId, setStrikerId] = useState("");
  const [nonStrikerId, setNonStrikerId] = useState("");
  const [openingBowlerId, setOpeningBowlerId] = useState("");

  const teamA = teams.find((t) => t.id === teamAId);
  const teamB = teams.find((t) => t.id === teamBId);
  const tossWinner = teams.find((t) => t.id === tossWinnerId);

  const firstBatTeamId =
    tossDecision === "bat"
      ? tossWinnerId
      : tossWinnerId === teamAId
      ? teamBId
      : teamAId;
  const firstBowlTeamId = firstBatTeamId === teamAId ? teamBId : teamAId;
  const firstBatXI = firstBatTeamId === teamAId ? xia : xib;
  const firstBowlXI = firstBatTeamId === teamAId ? xib : xia;
  const firstBatTeam = teams.find((t) => t.id === firstBatTeamId);
  const firstBowlTeam = teams.find((t) => t.id === firstBowlTeamId);

  const teamAPlayers = useMemo(
    () => players.filter((p) => p.teamIds.includes(teamAId)),
    [players, teamAId]
  );
  const teamBPlayers = useMemo(
    () => players.filter((p) => p.teamIds.includes(teamBId)),
    [players, teamBId]
  );
  const batXIPlayers = useMemo(
    () => players.filter((p) => firstBatXI.includes(p.id)),
    [players, firstBatXI]
  );
  const bowlXIPlayers = useMemo(
    () => players.filter((p) => firstBowlXI.includes(p.id)),
    [players, firstBowlXI]
  );

  const toggleXI = (
    playerId: string,
    xi: string[],
    setXi: (fn: (prev: string[]) => string[]) => void
  ) => {
    setXi((prev) =>
      prev.includes(playerId)
        ? prev.filter((id) => id !== playerId)
        : [...prev, playerId]
    );
  };

  const canProceed = useMemo(() => {
    switch (step) {
      case 0:
        return !!teamAId && !!teamBId && teamAId !== teamBId;
      case 1:
        return !!tossWinnerId && overs >= 1;
      case 2:
        return xia.length >= 2 && xib.length >= 2;
      case 3:
        return firstBatXI.length >= 2 && firstBowlXI.length >= 1;
      case 4:
        return !!strikerId && !!nonStrikerId && !!openingBowlerId && strikerId !== nonStrikerId;
      default:
        return false;
    }
  }, [step, teamAId, teamBId, tossWinnerId, overs, xia, xib, firstBatXI, firstBowlXI, strikerId, nonStrikerId, openingBowlerId]);

  const handleCreate = () => {
    const match = createMatch({
      teamAId,
      teamBId,
      overs,
      tossWinnerId: tossWinnerId || teamAId,
      tossDecision,
      playingXIA: xia,
      playingXIB: xib,
      strikerId,
      nonStrikerId,
      bowlerId: openingBowlerId,
      settings: { wideRuns, nbRuns, allowSingleBatter: false },
    });
    router.back();
    router.push(`/match/${match.id}`);
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top + 8;

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <TeamSelectStep
            teams={teams}
            teamAId={teamAId}
            teamBId={teamBId}
            onSelectA={(id) => { setTeamAId(id); if (tossWinnerId && !([id, teamBId]).includes(tossWinnerId)) setTossWinnerId(""); }}
            onSelectB={(id) => { setTeamBId(id); if (tossWinnerId && !([teamAId, id]).includes(tossWinnerId)) setTossWinnerId(""); }}
          />
        );
      case 1:
        return (
          <SettingsStep
            teamA={teamA}
            teamB={teamB}
            overs={overs}
            onOversChange={setOvers}
            tossWinnerId={tossWinnerId}
            tossDecision={tossDecision}
            onTossWinner={setTossWinnerId}
            onTossDecision={setTossDecision}
            wideRuns={wideRuns}
            nbRuns={nbRuns}
            onWideRuns={setWideRuns}
            onNbRuns={setNbRuns}
          />
        );
      case 2:
        return (
          <XISelectStep
            title={`${teamA?.name ?? "Team A"} Playing XI`}
            subtitle="Select players for Team A"
            players={teamAPlayers}
            selected={xia}
            onToggle={(id) => toggleXI(id, xia, (fn) => setXia(fn(xia)))}
            extraPlayers={[]}
          />
        );
      case 3:
        return (
          <XISelectStep
            title={`${teamB?.name ?? "Team B"} Playing XI`}
            subtitle="Select players for Team B"
            players={teamBPlayers}
            selected={xib}
            onToggle={(id) => toggleXI(id, xib, (fn) => setXib(fn(xib)))}
            extraPlayers={[]}
          />
        );
      case 4:
        return (
          <OpenersStep
            batters={batXIPlayers}
            bowlers={bowlXIPlayers}
            strikerId={strikerId}
            nonStrikerId={nonStrikerId}
            bowlerId={openingBowlerId}
            onStriker={setStrikerId}
            onNonStriker={setNonStrikerId}
            onBowler={setOpeningBowlerId}
            batTeamName={firstBatTeam?.name ?? "Batting Team"}
            bowlTeamName={firstBowlTeam?.name ?? "Bowling Team"}
          />
        );
      default:
        return null;
    }
  };

  if (teams.length < 2) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.background }]}>
          <TouchableOpacity onPress={() => router.back()}>
            <Feather name="x" size={24} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>New Match</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.empty}>
          <Feather name="users" size={56} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Need at least 2 teams</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Go to Teams tab to create teams first</Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.background }]}>
        <TouchableOpacity onPress={step === 0 ? () => router.back() : () => setStep((s) => s - 1)}>
          <Feather name={step === 0 ? "x" : "arrow-left"} size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>New Match</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
        <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${((step + 1) / STEPS.length) * 100}%` }]} />
      </View>

      <View style={styles.stepLabel}>
        <Text style={[styles.stepText, { color: colors.mutedForeground }]}>
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 120 }}>
        {renderStep()}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16, backgroundColor: colors.background, borderTopColor: colors.border }]}>
        {step === STEPS.length - 1 ? (
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: canProceed ? 1 : 0.5 }]}
            onPress={handleCreate}
            disabled={!canProceed}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Start Match</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: canProceed ? 1 : 0.5 }]}
            onPress={() => setStep((s) => s + 1)}
            disabled={!canProceed}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>
              Next: {STEPS[step + 1]}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function TeamSelectStep({
  teams,
  teamAId,
  teamBId,
  onSelectA,
  onSelectB,
}: {
  teams: Team[];
  teamAId: string;
  teamBId: string;
  onSelectA: (id: string) => void;
  onSelectB: (id: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.stepContent}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Select Teams</Text>
      {teams.map((t) => {
        const isA = t.id === teamAId;
        const isB = t.id === teamBId;
        return (
          <View key={t.id} style={[styles.teamRow, { backgroundColor: colors.card, borderColor: isA || isB ? colors.primary : colors.border }]}>
            <View style={styles.teamRowInfo}>
              <Text style={[styles.teamBadgeSmall, { backgroundColor: colors.secondary, color: colors.primary }]}>{t.shortName}</Text>
              <Text style={[styles.teamRowName, { color: colors.foreground }]}>{t.name}</Text>
            </View>
            <View style={styles.teamRowBtns}>
              <TouchableOpacity
                onPress={() => onSelectA(t.id)}
                style={[styles.teamBtn, { backgroundColor: isA ? colors.primary : colors.secondary }]}
              >
                <Text style={[styles.teamBtnText, { color: isA ? colors.primaryForeground : colors.foreground }]}>A</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => onSelectB(t.id)}
                style={[styles.teamBtn, { backgroundColor: isB ? colors.accent : colors.secondary }]}
              >
                <Text style={[styles.teamBtnText, { color: isB ? colors.accentForeground : colors.foreground }]}>B</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function SettingsStep({
  teamA, teamB, overs, onOversChange, tossWinnerId, tossDecision,
  onTossWinner, onTossDecision, wideRuns, nbRuns, onWideRuns, onNbRuns,
}: {
  teamA?: Team; teamB?: Team;
  overs: number; onOversChange: (n: number) => void;
  tossWinnerId: string; tossDecision: "bat" | "bowl";
  onTossWinner: (id: string) => void; onTossDecision: (d: "bat" | "bowl") => void;
  wideRuns: number; nbRuns: number;
  onWideRuns: (n: number) => void; onNbRuns: (n: number) => void;
}) {
  const colors = useColors();
  const overOptions = [5, 10, 15, 20, 25, 50];
  const runOptions = [0, 1];

  return (
    <View style={styles.stepContent}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Match Settings</Text>

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Overs</Text>
      <View style={styles.chips}>
        {overOptions.map((o) => (
          <TouchableOpacity
            key={o}
            onPress={() => onOversChange(o)}
            style={[styles.chip, { backgroundColor: overs === o ? colors.primary : colors.secondary, borderColor: overs === o ? colors.primary : colors.border }]}
          >
            <Text style={[styles.chipText, { color: overs === o ? colors.primaryForeground : colors.foreground }]}>{o}</Text>
          </TouchableOpacity>
        ))}
        <TextInput
          style={[styles.overInput, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.border }]}
          value={String(overs)}
          onChangeText={(t) => { const n = parseInt(t); if (!isNaN(n) && n > 0) onOversChange(n); }}
          keyboardType="number-pad"
          maxLength={3}
        />
      </View>

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Toss won by</Text>
      <View style={styles.chips}>
        {[teamA, teamB].filter(Boolean).map((t) => t && (
          <TouchableOpacity
            key={t.id}
            onPress={() => onTossWinner(t.id)}
            style={[styles.chip, { backgroundColor: tossWinnerId === t.id ? colors.primary : colors.secondary, borderColor: tossWinnerId === t.id ? colors.primary : colors.border }]}
          >
            <Text style={[styles.chipText, { color: tossWinnerId === t.id ? colors.primaryForeground : colors.foreground }]}>{t.shortName}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Chose to</Text>
      <View style={styles.chips}>
        {(["bat", "bowl"] as const).map((d) => (
          <TouchableOpacity
            key={d}
            onPress={() => onTossDecision(d)}
            style={[styles.chip, { backgroundColor: tossDecision === d ? colors.primary : colors.secondary, borderColor: tossDecision === d ? colors.primary : colors.border }]}
          >
            <Text style={[styles.chipText, { color: tossDecision === d ? colors.primaryForeground : colors.foreground }]}>{d === "bat" ? "Bat first" : "Bowl first"}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Wide penalty runs</Text>
      <View style={styles.chips}>
        {runOptions.map((r) => (
          <TouchableOpacity key={r} onPress={() => onWideRuns(r)} style={[styles.chip, { backgroundColor: wideRuns === r ? colors.primary : colors.secondary, borderColor: wideRuns === r ? colors.primary : colors.border }]}>
            <Text style={[styles.chipText, { color: wideRuns === r ? colors.primaryForeground : colors.foreground }]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>No-ball penalty runs</Text>
      <View style={styles.chips}>
        {runOptions.map((r) => (
          <TouchableOpacity key={r} onPress={() => onNbRuns(r)} style={[styles.chip, { backgroundColor: nbRuns === r ? colors.primary : colors.secondary, borderColor: nbRuns === r ? colors.primary : colors.border }]}>
            <Text style={[styles.chipText, { color: nbRuns === r ? colors.primaryForeground : colors.foreground }]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function XISelectStep({
  title, subtitle, players, selected, onToggle,
}: {
  title: string; subtitle: string;
  players: { id: string; name: string; playerRole?: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  extraPlayers: { id: string; name: string }[];
}) {
  const colors = useColors();
  if (players.length === 0) {
    return (
      <View style={styles.stepContent}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
        <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
          No players in this team. Go to Players tab to add players first.
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.stepContent}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{subtitle} ({selected.length} selected)</Text>
      {players.map((p) => {
        const sel = selected.includes(p.id);
        return (
          <TouchableOpacity
            key={p.id}
            onPress={() => onToggle(p.id)}
            style={[styles.playerRow, { backgroundColor: colors.card, borderColor: sel ? colors.primary : colors.border }]}
          >
            <View style={[styles.checkBox, { borderColor: sel ? colors.primary : colors.mutedForeground, backgroundColor: sel ? colors.primary : "transparent" }]}>
              {sel && <Feather name="check" size={14} color={colors.primaryForeground} />}
            </View>
            <Text style={[styles.playerRowName, { color: colors.foreground }]}>{p.name}</Text>
            {p.playerRole && (
              <Text style={[styles.roleTag, { color: colors.mutedForeground }]}>{p.playerRole}</Text>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function OpenersStep({
  batters, bowlers, strikerId, nonStrikerId, bowlerId,
  onStriker, onNonStriker, onBowler, batTeamName, bowlTeamName,
}: {
  batters: { id: string; name: string }[];
  bowlers: { id: string; name: string }[];
  strikerId: string; nonStrikerId: string; bowlerId: string;
  onStriker: (id: string) => void; onNonStriker: (id: string) => void; onBowler: (id: string) => void;
  batTeamName: string; bowlTeamName: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.stepContent}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Opening Setup</Text>

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{batTeamName} — Striker (On strike)</Text>
      {batters.map((p) => (
        <TouchableOpacity
          key={`s-${p.id}`}
          onPress={() => { onStriker(p.id); if (nonStrikerId === p.id) onNonStriker(""); }}
          style={[styles.playerRow, { backgroundColor: colors.card, borderColor: strikerId === p.id ? colors.primary : colors.border }]}
        >
          <View style={[styles.radioCircle, { borderColor: strikerId === p.id ? colors.primary : colors.mutedForeground }]}>
            {strikerId === p.id && <View style={[styles.radioFill, { backgroundColor: colors.primary }]} />}
          </View>
          <Text style={[styles.playerRowName, { color: colors.foreground }]}>{p.name}</Text>
        </TouchableOpacity>
      ))}

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground, marginTop: 16 }]}>{batTeamName} — Non-striker</Text>
      {batters.filter((p) => p.id !== strikerId).map((p) => (
        <TouchableOpacity
          key={`ns-${p.id}`}
          onPress={() => onNonStriker(p.id)}
          style={[styles.playerRow, { backgroundColor: colors.card, borderColor: nonStrikerId === p.id ? colors.accent : colors.border }]}
        >
          <View style={[styles.radioCircle, { borderColor: nonStrikerId === p.id ? colors.accent : colors.mutedForeground }]}>
            {nonStrikerId === p.id && <View style={[styles.radioFill, { backgroundColor: colors.accent }]} />}
          </View>
          <Text style={[styles.playerRowName, { color: colors.foreground }]}>{p.name}</Text>
        </TouchableOpacity>
      ))}

      <Text style={[styles.fieldLabel, { color: colors.mutedForeground, marginTop: 16 }]}>{bowlTeamName} — Opening Bowler</Text>
      {bowlers.map((p) => (
        <TouchableOpacity
          key={`b-${p.id}`}
          onPress={() => onBowler(p.id)}
          style={[styles.playerRow, { backgroundColor: colors.card, borderColor: bowlerId === p.id ? colors.primary : colors.border }]}
        >
          <View style={[styles.radioCircle, { borderColor: bowlerId === p.id ? colors.primary : colors.mutedForeground }]}>
            {bowlerId === p.id && <View style={[styles.radioFill, { backgroundColor: colors.primary }]} />}
          </View>
          <Text style={[styles.playerRowName, { color: colors.foreground }]}>{p.name}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold" },
  progressBar: { height: 3, marginHorizontal: 20, borderRadius: 2 },
  progressFill: { height: 3, borderRadius: 2 },
  stepLabel: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
  stepText: { fontSize: 12, fontWeight: "500", fontFamily: "Inter_500Medium" },
  content: { flex: 1 },
  stepContent: { paddingHorizontal: 20, paddingTop: 16 },
  sectionTitle: { fontSize: 22, fontWeight: "700", fontFamily: "Inter_700Bold", marginBottom: 16 },
  subtitle: { fontSize: 13, marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: "500", fontFamily: "Inter_500Medium", marginBottom: 8, marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: "500", fontFamily: "Inter_500Medium" },
  overInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, width: 64, fontSize: 14, textAlign: "center" },
  teamRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10 },
  teamRowInfo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  teamBadgeSmall: { fontSize: 13, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  teamRowName: { fontSize: 15, fontWeight: "500" },
  teamRowBtns: { flexDirection: "row", gap: 8 },
  teamBtn: { width: 36, height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  teamBtnText: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  playerRow: { flexDirection: "row", alignItems: "center", borderRadius: 10, borderWidth: 1, padding: 12, marginBottom: 8, gap: 12 },
  playerRowName: { flex: 1, fontSize: 15, fontWeight: "500" },
  roleTag: { fontSize: 12 },
  checkBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioCircle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioFill: { width: 10, height: 10, borderRadius: 5 },
  footer: { padding: 16, borderTopWidth: 1 },
  primaryBtn: { borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  primaryBtnText: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 40 },
  emptyTitle: { fontSize: 20, fontWeight: "700", fontFamily: "Inter_700Bold" },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
});
