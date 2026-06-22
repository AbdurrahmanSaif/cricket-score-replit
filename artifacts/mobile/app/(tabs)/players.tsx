import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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
import type { BattingStyle, BowlingStyle, Player, PlayerRole } from "@/lib/types";

const ROLES: PlayerRole[] = ["batsman", "bowler", "all-rounder", "wk", "wk-batsman"];
const BATTING: BattingStyle[] = ["RHB", "LHB"];
const BOWLING: BowlingStyle[] = ["none", "RF", "RM", "ROB", "RLB", "LF", "LM", "LO", "LWS"];

interface PlayerModalProps {
  visible: boolean;
  player?: Player;
  onClose: () => void;
}

function PlayerModal({ visible, player, onClose }: PlayerModalProps) {
  const colors = useColors();
  const teams = useStore((s) => s.teams);
  const addPlayer = useStore((s) => s.addPlayer);
  const updatePlayer = useStore((s) => s.updatePlayer);

  const [name, setName] = useState(player?.name ?? "");
  const [teamIds, setTeamIds] = useState<string[]>(player?.teamIds ?? []);
  const [role, setRole] = useState<PlayerRole>(player?.playerRole ?? "batsman");
  const [battingStyle, setBattingStyle] = useState<BattingStyle>(player?.battingStyle ?? "RHB");
  const [bowlingStyle, setBowlingStyle] = useState<BowlingStyle>(player?.bowlingStyle ?? "none");

  const toggleTeam = (id: string) => {
    setTeamIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    const n = name.trim();
    if (!n) return;
    if (player) {
      updatePlayer(player.id, { name: n, teamIds, playerRole: role, battingStyle, bowlingStyle });
    } else {
      addPlayer({ name: n, teamIds, playerRole: role, battingStyle, bowlingStyle });
    }
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
        <Pressable style={styles.modalBackdrop} onPress={onClose} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {player ? "Edit Player" : "Add Player"}
            </Text>

            <Text style={[styles.label, { color: colors.mutedForeground }]}>Name</Text>
            <TextInput
              style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.border }]}
              value={name}
              onChangeText={setName}
              placeholder="Player name"
              placeholderTextColor={colors.mutedForeground}
            />

            {teams.length > 0 && (
              <>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Teams</Text>
                <View style={styles.chips}>
                  {teams.map((t) => {
                    const sel = teamIds.includes(t.id);
                    return (
                      <TouchableOpacity
                        key={t.id}
                        onPress={() => toggleTeam(t.id)}
                        style={[styles.chip, { backgroundColor: sel ? colors.primary : colors.secondary, borderColor: sel ? colors.primary : colors.border }]}
                      >
                        <Text style={[styles.chipText, { color: sel ? colors.primaryForeground : colors.foreground }]}>
                          {t.shortName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={[styles.label, { color: colors.mutedForeground }]}>Role</Text>
            <View style={styles.chips}>
              {ROLES.map((r) => {
                const sel = role === r;
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setRole(r)}
                    style={[styles.chip, { backgroundColor: sel ? colors.primary : colors.secondary, borderColor: sel ? colors.primary : colors.border }]}
                  >
                    <Text style={[styles.chipText, { color: sel ? colors.primaryForeground : colors.foreground }]}>{r}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: colors.mutedForeground }]}>Batting</Text>
            <View style={styles.chips}>
              {BATTING.map((b) => {
                const sel = battingStyle === b;
                return (
                  <TouchableOpacity
                    key={b}
                    onPress={() => setBattingStyle(b)}
                    style={[styles.chip, { backgroundColor: sel ? colors.primary : colors.secondary, borderColor: sel ? colors.primary : colors.border }]}
                  >
                    <Text style={[styles.chipText, { color: sel ? colors.primaryForeground : colors.foreground }]}>{b}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: colors.mutedForeground }]}>Bowling</Text>
            <View style={styles.chips}>
              {BOWLING.map((b) => {
                const sel = bowlingStyle === b;
                return (
                  <TouchableOpacity
                    key={b}
                    onPress={() => setBowlingStyle(b)}
                    style={[styles.chip, { backgroundColor: sel ? colors.primary : colors.secondary, borderColor: sel ? colors.primary : colors.border }]}
                  >
                    <Text style={[styles.chipText, { color: sel ? colors.primaryForeground : colors.foreground }]}>{b}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.modalActions, { marginTop: 16 }]}>
              <TouchableOpacity style={[styles.btn, { backgroundColor: colors.secondary }]} onPress={onClose}>
                <Text style={[styles.btnText, { color: colors.secondaryForeground }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.primary, opacity: !name.trim() ? 0.5 : 1 }]}
                onPress={handleSave}
                disabled={!name.trim()}
              >
                <Text style={[styles.btnText, { color: colors.primaryForeground }]}>
                  {player ? "Save" : "Add"}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function PlayersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const players = useStore((s) => s.players);
  const teams = useStore((s) => s.teams);
  const deletePlayer = useStore((s) => s.deletePlayer);

  const [showModal, setShowModal] = useState(false);
  const [editPlayer, setEditPlayer] = useState<Player | undefined>();
  const [filterTeam, setFilterTeam] = useState<string | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 84 : 80;

  const filtered = filterTeam
    ? players.filter((p) => p.teamIds.includes(filterTeam))
    : players;

  const handleDelete = (p: Player) => {
    Alert.alert("Delete Player", `Remove "${p.name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deletePlayer(p.id) },
    ]);
  };

  const renderItem = ({ item }: { item: Player }) => {
    const playerTeams = teams.filter((t) => item.teamIds.includes(t.id));
    return (
      <View style={[styles.playerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.playerInfo}>
          <Text style={[styles.playerName, { color: colors.foreground }]}>{item.name}</Text>
          <View style={styles.row}>
            {item.playerRole && (
              <Text style={[styles.badge, { color: colors.primary, backgroundColor: colors.secondary }]}>
                {item.playerRole}
              </Text>
            )}
            {playerTeams.map((t) => (
              <Text key={t.id} style={[styles.badge, { color: colors.mutedForeground, backgroundColor: colors.muted }]}>
                {t.shortName}
              </Text>
            ))}
          </View>
        </View>
        <TouchableOpacity
          onPress={() => { setEditPlayer(item); setShowModal(true); }}
          style={styles.iconBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 5 }}
        >
          <Feather name="edit-2" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => handleDelete(item)}
          style={styles.iconBtn}
          hitSlop={{ top: 10, bottom: 10, left: 5, right: 10 }}
        >
          <Feather name="trash-2" size={18} color={colors.destructive} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Players</Text>
        <TouchableOpacity onPress={() => { setEditPlayer(undefined); setShowModal(true); }}>
          <Feather name="plus-circle" size={26} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {teams.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            onPress={() => setFilterTeam(null)}
            style={[styles.filterChip, { backgroundColor: filterTeam === null ? colors.primary : colors.secondary, borderColor: filterTeam === null ? colors.primary : colors.border }]}
          >
            <Text style={[styles.filterText, { color: filterTeam === null ? colors.primaryForeground : colors.foreground }]}>All</Text>
          </TouchableOpacity>
          {teams.map((t) => (
            <TouchableOpacity
              key={t.id}
              onPress={() => setFilterTeam(t.id === filterTeam ? null : t.id)}
              style={[styles.filterChip, { backgroundColor: filterTeam === t.id ? colors.primary : colors.secondary, borderColor: filterTeam === t.id ? colors.primary : colors.border }]}
            >
              <Text style={[styles.filterText, { color: filterTeam === t.id ? colors.primaryForeground : colors.foreground }]}>{t.shortName}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="user" size={56} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No players yet</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Add players to your team</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomPad, paddingTop: 8 }}
        />
      )}

      <PlayerModal
        visible={showModal}
        player={editPlayer}
        onClose={() => { setShowModal(false); setEditPlayer(undefined); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 28, fontWeight: "700", fontFamily: "Inter_700Bold" },
  filterRow: { paddingHorizontal: 16, paddingBottom: 12, gap: 8, flexDirection: "row" },
  filterChip: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  filterText: { fontSize: 13, fontWeight: "500", fontFamily: "Inter_500Medium" },
  playerCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  playerInfo: { flex: 1 },
  playerName: { fontSize: 16, fontWeight: "600", fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  badge: {
    fontSize: 11,
    fontWeight: "500",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  iconBtn: { padding: 4, marginLeft: 4 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyTitle: { fontSize: 20, fontWeight: "700", fontFamily: "Inter_700Bold" },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { flex: 1 },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 24,
    maxHeight: "90%",
  },
  modalTitle: { fontSize: 20, fontWeight: "700", fontFamily: "Inter_700Bold", marginBottom: 8 },
  label: { fontSize: 13, fontWeight: "500", fontFamily: "Inter_500Medium", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { fontSize: 13, fontWeight: "500", fontFamily: "Inter_500Medium" },
  modalActions: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, borderRadius: 10, paddingVertical: 14, alignItems: "center" },
  btnText: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
});
