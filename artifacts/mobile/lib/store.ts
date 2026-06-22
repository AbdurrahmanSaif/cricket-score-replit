import { produce } from "immer";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  batterStats,
  bowlerStats,
  inningsRuns,
  inningsWickets,
  legalBalls,
} from "./calc";
import { sqliteStorage } from "./db";
import type {
  Ball,
  ID,
  InningsState,
  Match,
  MatchSettings,
  MatchStatus,
  Player,
  Team,
  WicketType,
  ExtraType,
} from "./types";
import { DEFAULT_SETTINGS } from "./types";
import { matchSlug, newId } from "./utils";

export interface StoreState {
  players: Player[];
  teams: Team[];
  matches: Match[];
  _hydrated: boolean;

  addTeam: (name: string, shortName: string) => Team;
  renameTeam: (id: ID, name: string, shortName: string) => void;
  deleteTeam: (id: ID) => void;

  addPlayer: (p: {
    name: string;
    teamIds: ID[];
    playerRole?: Player["playerRole"];
    battingStyle?: Player["battingStyle"];
    bowlingStyle?: Player["bowlingStyle"];
  }) => Player;
  updatePlayer: (id: ID, patch: Partial<Player>) => void;
  deletePlayer: (id: ID) => void;
  playersOf: (teamId: ID) => Player[];
  addPlayerToTeam: (playerId: ID, teamId: ID) => void;
  removePlayerFromTeam: (playerId: ID, teamId: ID) => void;

  createMatch: (params: {
    teamAId: ID;
    teamBId: ID;
    overs: number;
    tossWinnerId: ID;
    tossDecision: "bat" | "bowl";
    playingXIA: ID[];
    playingXIB: ID[];
    strikerId: ID;
    nonStrikerId: ID;
    bowlerId: ID;
    settings?: MatchSettings;
  }) => Match;

  recordBall: (
    matchId: ID,
    input: {
      runs: number;
      extra: ExtraType;
      wicket?: { type: WicketType; outPlayerId: ID; fielderId?: ID };
    }
  ) => void;

  undoLastBall: (matchId: ID) => void;
  continueOver: (matchId: ID) => void;
  setBowler: (matchId: ID, bowlerId: ID) => void;
  setNewBatter: (
    matchId: ID,
    batterId: ID,
    position: "striker" | "nonStriker"
  ) => void;
  swapStrike: (matchId: ID) => void;
  replaceBatter: (
    matchId: ID,
    position: "striker" | "nonStriker",
    newId: ID
  ) => void;
  retireBatter: (matchId: ID, batterId: ID) => void;
  returnRetired: (
    matchId: ID,
    batterId: ID,
    position: "striker" | "nonStriker"
  ) => void;
  updateSettings: (matchId: ID, patch: Partial<MatchSettings>) => void;
  updateOvers: (matchId: ID, overs: number) => void;
  addPlayerToMatchXI: (matchId: ID, teamId: ID, playerId: ID) => void;
  startSecondInnings: (
    matchId: ID,
    params: { strikerId: ID; nonStrikerId: ID; bowlerId: ID }
  ) => void;
  endInnings: (matchId: ID) => void;
  endMatch: (matchId: ID, reason: string) => void;
  finalizeMatch: (matchId: ID) => void;
  deleteMatch: (id: ID) => void;
  updateMatchFromSync: (matchId: ID, data: Partial<Match>) => void;
  mergeEntities: (data: {
    teams?: Team[];
    players?: Player[];
    matches?: Match[];
  }) => void;
  clearStore: () => void;
}

const INITIAL_STATE = {
  players: [] as Player[],
  teams: [] as Team[],
  matches: [] as Match[],
  _hydrated: true,
};

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      addTeam: (name, shortName) => {
        const team: Team = { id: newId(), name, shortName, createdAt: Date.now() };
        set(produce((s: StoreState) => { s.teams.push(team); }));
        return team;
      },

      renameTeam: (id, name, shortName) => {
        set(produce((s: StoreState) => {
          const t = s.teams.find((x) => x.id === id);
          if (t) { t.name = name; t.shortName = shortName; }
        }));
      },

      deleteTeam: (id) => {
        set(produce((s: StoreState) => {
          s.teams = s.teams.filter((t) => t.id !== id);
          s.players.forEach((p) => {
            p.teamIds = p.teamIds.filter((tid) => tid !== id);
          });
        }));
      },

      addPlayer: (p) => {
        const player: Player = { id: newId(), ...p };
        set(produce((s: StoreState) => { s.players.push(player); }));
        return player;
      },

      updatePlayer: (id, patch) => {
        set(produce((s: StoreState) => {
          const idx = s.players.findIndex((p) => p.id === id);
          if (idx !== -1) Object.assign(s.players[idx], patch);
        }));
      },

      deletePlayer: (id) => {
        set(produce((s: StoreState) => {
          s.players = s.players.filter((p) => p.id !== id);
        }));
      },

      playersOf: (teamId) => {
        return get().players.filter((p) => p.teamIds.includes(teamId));
      },

      addPlayerToTeam: (playerId, teamId) => {
        set(produce((s: StoreState) => {
          const p = s.players.find((x) => x.id === playerId);
          if (p && !p.teamIds.includes(teamId)) p.teamIds.push(teamId);
        }));
      },

      removePlayerFromTeam: (playerId, teamId) => {
        set(produce((s: StoreState) => {
          const p = s.players.find((x) => x.id === playerId);
          if (p) p.teamIds = p.teamIds.filter((t) => t !== teamId);
        }));
      },

      createMatch: ({
        teamAId, teamBId, overs, tossWinnerId, tossDecision,
        playingXIA, playingXIB, strikerId, nonStrikerId, bowlerId, settings,
      }) => {
        const state = get();
        const playerNames: Record<ID, string> = {};
        state.players.forEach((p) => { playerNames[p.id] = p.name; });
        const teamNames: Record<ID, { name: string; shortName: string }> = {};
        state.teams.forEach((t) => { teamNames[t.id] = { name: t.name, shortName: t.shortName }; });

        const firstBatTeamId =
          tossDecision === "bat"
            ? tossWinnerId
            : tossWinnerId === teamAId
            ? teamBId
            : teamAId;
        const firstBowlTeamId = firstBatTeamId === teamAId ? teamBId : teamAId;
        const firstBatXI = firstBatTeamId === teamAId ? playingXIA : playingXIB;
        const firstBowlXI = firstBatTeamId === teamAId ? playingXIB : playingXIA;

        const firstInnings: InningsState = {
          battingTeamId: firstBatTeamId,
          bowlingTeamId: firstBowlTeamId,
          battingOrder: firstBatXI,
          bowlingXI: firstBowlXI,
          balls: [],
          strikerId,
          nonStrikerId,
          bowlerId,
          closed: false,
          retiredIds: [],
        };

        const teamA = state.teams.find((t) => t.id === teamAId);
        const teamB = state.teams.find((t) => t.id === teamBId);

        const match: Match = {
          id: newId(),
          teamAId, teamBId, overs, tossWinnerId, tossDecision,
          playingXIA, playingXIB,
          innings: [firstInnings],
          currentInnings: 0,
          status: "live",
          createdAt: Date.now(),
          settings: settings ?? DEFAULT_SETTINGS,
          playerNames,
          teamNames,
          slug: matchSlug(teamA, teamB),
        };

        set(produce((s: StoreState) => { s.matches.push(match); }));
        return match;
      },

      recordBall: (matchId, { runs, extra, wicket }) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match || match.status !== "live") return;

          const inn = match.innings[match.currentInnings];
          if (!inn || inn.closed || !inn.strikerId || !inn.bowlerId) return;

          const settings = match.settings ?? DEFAULT_SETTINGS;

          let isLegalDelivery: boolean;
          let extraRuns: number;
          let batRuns: number;

          switch (extra) {
            case "wd":
              isLegalDelivery = false;
              extraRuns = settings.wideRuns + runs;
              batRuns = 0;
              break;
            case "nb":
              isLegalDelivery = false;
              extraRuns = settings.nbRuns;
              batRuns = runs;
              break;
            case "b":
            case "lb":
              isLegalDelivery = true;
              extraRuns = runs;
              batRuns = 0;
              break;
            default:
              isLegalDelivery = true;
              extraRuns = 0;
              batRuns = runs;
          }

          const currentLegal = legalBalls(inn);
          const overIndex = Math.floor(currentLegal / 6);
          const ballInOver = inn.balls.filter(
            (b) => b.isLegalDelivery && b.overIndex === overIndex
          ).length;

          const preState = {
            strikerId: inn.strikerId,
            nonStrikerId: inn.nonStrikerId,
            bowlerId: inn.bowlerId,
            pendingNewOver: inn.pendingNewOver ?? false,
            previousBowlerId: inn.previousBowlerId,
            closed: inn.closed,
            retiredIds: [...(inn.retiredIds ?? [])],
            matchStatus: match.status as MatchStatus,
            matchResult: match.result,
          };

          const ball: Ball = {
            runs,
            extra,
            extraRuns,
            batRuns,
            isLegalDelivery,
            batterId: inn.strikerId!,
            bowlerId: inn.bowlerId!,
            wicket,
            overIndex,
            ballInOver,
            ts: Date.now(),
            _pre: preState,
          };

          inn.balls.push(ball);

          if (!inn.retiredIds) inn.retiredIds = [];
          if (wicket) {
            if (wicket.type === "retired") {
              inn.retiredIds.push(wicket.outPlayerId);
            }
            if (wicket.outPlayerId === inn.strikerId) {
              inn.strikerId = null;
            } else if (wicket.outPlayerId === inn.nonStrikerId) {
              inn.nonStrikerId = null;
            }
          }

          const runsForStrike =
            (batRuns) + (extra === "b" || extra === "lb" ? extraRuns : 0);

          const newLegalCount = inn.balls.filter((b) => b.isLegalDelivery).length;
          const overComplete =
            isLegalDelivery && newLegalCount > 0 && newLegalCount % 6 === 0;

          if (overComplete) {
            const tmp = inn.strikerId;
            inn.strikerId = inn.nonStrikerId;
            inn.nonStrikerId = tmp;
            inn.pendingNewOver = true;
            inn.previousBowlerId = inn.bowlerId;
          } else {
            if (runsForStrike % 2 === 1) {
              const tmp = inn.strikerId;
              inn.strikerId = inn.nonStrikerId;
              inn.nonStrikerId = tmp;
            }
          }

          const currentWickets = inningsWickets(inn);
          const battingOrderLen = inn.battingOrder.length;
          const maxWickets = settings.allowSingleBatter
            ? battingOrderLen
            : battingOrderLen - 1;
          const totalRuns = inningsRuns(inn);

          const shouldClose =
            currentWickets >= maxWickets ||
            newLegalCount >= match.overs * 6 ||
            (inn.target !== undefined && totalRuns >= inn.target);

          if (shouldClose) {
            inn.closed = true;

            if (match.currentInnings === 1) {
              const inn1 = match.innings[0];
              const inn1Runs = inningsRuns(inn1);
              const inn2Runs = totalRuns;
              const battingSecond =
                match.teamNames?.[inn.battingTeamId]?.name ?? "Team B";
              const battingFirst =
                match.teamNames?.[inn1.battingTeamId]?.name ?? "Team A";
              const wktsLeft =
                (inn.battingOrder.length - 1) - currentWickets;

              let result: string;
              if (inn2Runs > inn1Runs) {
                result = `${battingSecond} won by ${wktsLeft} wicket(s)`;
              } else if (inn1Runs > inn2Runs) {
                result = `${battingFirst} won by ${inn1Runs - inn2Runs} run(s)`;
              } else {
                result = "Match tied";
              }
              match.result = result;
              match.status = "completed";
            }
          }
        }));
      },

      undoLastBall: (matchId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;

          const inn = match.innings[match.currentInnings];
          if (!inn || inn.balls.length === 0) return;

          const lastBall = inn.balls[inn.balls.length - 1];
          const pre = lastBall._pre;
          if (!pre) return;

          inn.balls.pop();
          inn.strikerId = pre.strikerId;
          inn.nonStrikerId = pre.nonStrikerId;
          inn.bowlerId = pre.bowlerId;
          inn.pendingNewOver = pre.pendingNewOver;
          inn.previousBowlerId = pre.previousBowlerId;
          inn.closed = pre.closed;
          inn.retiredIds = [...pre.retiredIds];
          match.status = pre.matchStatus;
          match.result = pre.matchResult;
        }));
      },

      continueOver: (matchId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (inn) inn.pendingNewOver = false;
        }));
      },

      setBowler: (matchId, bowlerId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (inn) {
            inn.bowlerId = bowlerId;
            inn.pendingNewOver = false;
          }
        }));
      },

      setNewBatter: (matchId, batterId, position) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (!inn) return;
          if (position === "striker") inn.strikerId = batterId;
          else inn.nonStrikerId = batterId;
        }));
      },

      swapStrike: (matchId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (!inn) return;
          const tmp = inn.strikerId;
          inn.strikerId = inn.nonStrikerId;
          inn.nonStrikerId = tmp;
        }));
      },

      replaceBatter: (matchId, position, newBatterId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (!inn) return;
          if (position === "striker") inn.strikerId = newBatterId;
          else inn.nonStrikerId = newBatterId;
        }));
      },

      retireBatter: (matchId, batterId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (!inn) return;
          if (!inn.retiredIds) inn.retiredIds = [];
          inn.retiredIds.push(batterId);
          if (inn.strikerId === batterId) inn.strikerId = null;
          if (inn.nonStrikerId === batterId) inn.nonStrikerId = null;
        }));
      },

      returnRetired: (matchId, batterId, position) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (!inn) return;
          inn.retiredIds = (inn.retiredIds ?? []).filter((id) => id !== batterId);
          if (position === "striker") inn.strikerId = batterId;
          else inn.nonStrikerId = batterId;
        }));
      },

      updateSettings: (matchId, patch) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          match.settings = { ...(match.settings ?? DEFAULT_SETTINGS), ...patch };
        }));
      },

      updateOvers: (matchId, overs) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (match) match.overs = overs;
        }));
      },

      addPlayerToMatchXI: (matchId, teamId, playerId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          if (teamId === match.teamAId && !match.playingXIA.includes(playerId)) {
            match.playingXIA.push(playerId);
          }
          if (teamId === match.teamBId && !match.playingXIB.includes(playerId)) {
            match.playingXIB.push(playerId);
          }
          for (const inn of match.innings) {
            if (inn.battingTeamId === teamId && !inn.battingOrder.includes(playerId)) {
              inn.battingOrder.push(playerId);
            }
            if (inn.bowlingTeamId === teamId && !inn.bowlingXI.includes(playerId)) {
              inn.bowlingXI.push(playerId);
            }
          }
        }));
      },

      startSecondInnings: (matchId, { strikerId, nonStrikerId, bowlerId }) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match || match.currentInnings !== 0) return;

          const inn1 = match.innings[0];
          const target = inningsRuns(inn1) + 1;

          const secondBatTeamId = inn1.bowlingTeamId;
          const secondBowlTeamId = inn1.battingTeamId;
          const secondBatXI =
            secondBatTeamId === match.teamAId ? match.playingXIA : match.playingXIB;
          const secondBowlXI =
            secondBowlTeamId === match.teamAId ? match.playingXIA : match.playingXIB;

          const inn2: InningsState = {
            battingTeamId: secondBatTeamId,
            bowlingTeamId: secondBowlTeamId,
            battingOrder: secondBatXI,
            bowlingXI: secondBowlXI,
            balls: [],
            strikerId,
            nonStrikerId,
            bowlerId,
            target,
            closed: false,
            retiredIds: [],
          };

          match.innings.push(inn2);
          (match as any).currentInnings = 1;
        }));
      },

      endInnings: (matchId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          const inn = match.innings[match.currentInnings];
          if (inn) inn.closed = true;
        }));
      },

      endMatch: (matchId, reason) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (!match) return;
          match.status = "completed";
          match.result = reason;
        }));
      },

      finalizeMatch: (matchId) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (match) match.status = "completed";
        }));
      },

      deleteMatch: (id) => {
        set(produce((s: StoreState) => {
          s.matches = s.matches.filter((m) => m.id !== id);
        }));
      },

      updateMatchFromSync: (matchId, data) => {
        set(produce((s: StoreState) => {
          const match = s.matches.find((m) => m.id === matchId);
          if (match) Object.assign(match, data);
        }));
      },

      mergeEntities: ({ teams, players, matches }) => {
        set(produce((s: StoreState) => {
          if (teams) {
            for (const t of teams) {
              const idx = s.teams.findIndex((x) => x.id === t.id);
              if (idx === -1) s.teams.push(t);
              else s.teams[idx] = t;
            }
          }
          if (players) {
            for (const p of players) {
              const idx = s.players.findIndex((x) => x.id === p.id);
              if (idx === -1) s.players.push(p);
              else s.players[idx] = p;
            }
          }
          if (matches) {
            for (const m of matches) {
              const idx = s.matches.findIndex((x) => x.id === m.id);
              if (idx === -1) s.matches.push(m);
              else s.matches[idx] = m;
            }
          }
        }));
      },

      clearStore: () => {
        set({ ...INITIAL_STATE, _hydrated: true });
      },
    }),
    {
      name: "cricbook-v2",
      storage: sqliteStorage,
      onRehydrateStorage: () => {
        return () => {
          useStore.setState({ _hydrated: true });
        };
      },
    }
  )
);
