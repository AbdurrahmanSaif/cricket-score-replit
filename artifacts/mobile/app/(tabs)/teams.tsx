import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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

interface TeamModalProps {
  visible: boolean;
  team?: Team;
  onClose: () => void;
}

function TeamModal({ visible, team, onClose }: TeamModalProps) {
  const colors = useColors();
  const addTeam = useStore((s) => s.addTeam);
  const renameTeam = useStore((s) => s.renameTeam);
  const [name, setName] = useState(team?.name ?? "");
  const [shortName, setShortName] = useState(team?.shortName ?? "");

  const handleSave = () => {
    const n = name.trim();
    const sn = shortName.trim().toUpperCase().slice(0, 4);
    if (!n || !sn) return;
    if (team) {
      renameTeam(team.id, n, sn);
    } else {
      addTeam(n, sn);
    }
    setName("");
    setShortName("");
    onClose();
  };

  const handleClose = () => {
    setName(team?.name ?? "");
    setShortName(team?.shortName ?? "");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.modalOverlay}
      >
        <Pressable style={styles.modalBackdrop} onPress={handleClose} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>
            {team ? "Edit Team" : "Add Team"}
          </Text>

          <Text style={[styles.label, { color: colors.mutedForeground }]}>Team Name</Text>
          <TextInput
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.border }]}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Mumbai Indians"
            placeholderTextColor={colors.mutedForeground}
            autoFocus={!team}
          />

          <Text style={[styles.label, { color: colors.mutedForeground }]}>Short Name (max 4)</Text>
          <TextInput
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.border }]}
            value={shortName}
            onChangeText={(t) => setShortName(t.toUpperCase().slice(0, 4))}
            placeholder="e.g. MI"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="characters"
            maxLength={4}
          />

          <View style={styles.modalActions}>
            <TouchableOpacity style={[styles.btn, { backgroundColor: colors.secondary }]} onPress={handleClose}>
              <Text style={[styles.btnText, { color: colors.secondaryForeground }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: colors.primary, opacity: !name.trim() || !shortName.trim() ? 0.5 : 1 }]}
              onPress={handleSave}
              disabled={!name.trim() || !shortName.trim()}
            >
              <Text style={[styles.btnText, { color: colors.primaryForeground }]}>
                {team ? "Save" : "Add"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function TeamsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const teams = useStore((s) => s.teams);
  const players = useStore((s) => s.players);
  const deleteTeam = useStore((s) => s.deleteTeam);

  const [showModal, setShowModal] = useState(false);
  const [editTeam, setEditTeam] = useState<Team | undefined>();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 84 : 80;

  const handleDelete = (team: Team) => {
    Alert.alert("Delete Team", `Remove "${team.name}"? Players won't be deleted.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTeam(team.id) },
    ]);
  };

  const renderItem = ({ item }: { item: Team }) => {
    const playerCount = players.filter((p) => p.teamIds.includes(item.id)).length;
    return (
      <View style={[styles.teamCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.teamBadge, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.teamBadgeText, { color: colors.primary }]}>{item.shortName}</Text>
        </View>
        <View style={styles.teamInfo}>
          <Text style={[styles.teamName, { color: colors.foreground }]}>{item.name}</Text>
          <Text style={[styles.playerCount, { color: colors.mutedForeground }]}>
            {playerCount} {playerCount === 1 ? "player" : "players"}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => { setEditTeam(item); setShowModal(true); }}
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
        <Text style={[styles.title, { color: colors.foreground }]}>Teams</Text>
        <TouchableOpacity onPress={() => { setEditTeam(undefined); setShowModal(true); }}>
          <Feather name="plus-circle" size={26} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {teams.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="users" size={56} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No teams yet</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Add teams to get started
          </Text>
        </View>
      ) : (
        <FlatList
          data={[...teams].sort((a, b) => b.createdAt - a.createdAt)}
          keyExtractor={(t) => t.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomPad, paddingTop: 8 }}
        />
      )}

      <TeamModal
        visible={showModal}
        team={editTeam}
        onClose={() => { setShowModal(false); setEditTeam(undefined); }}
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
  teamCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  teamBadge: {
    width: 48,
    height: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  teamBadgeText: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  teamInfo: { flex: 1 },
  teamName: { fontSize: 16, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  playerCount: { fontSize: 13, marginTop: 2 },
  iconBtn: { padding: 4 },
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
    gap: 8,
  },
  modalTitle: { fontSize: 20, fontWeight: "700", fontFamily: "Inter_700Bold", marginBottom: 8 },
  label: { fontSize: 13, fontWeight: "500", fontFamily: "Inter_500Medium" },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 8,
  },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 8 },
  btn: { flex: 1, borderRadius: 10, paddingVertical: 14, alignItems: "center" },
  btnText: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
});
