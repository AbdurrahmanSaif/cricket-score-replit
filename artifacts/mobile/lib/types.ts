export type ID = string;

export type PlayerRole = "batsman" | "bowler" | "all-rounder" | "wk" | "wk-batsman";
export type BattingStyle = "RHB" | "LHB";
export type BowlingStyle = "RF" | "RM" | "ROB" | "RLB" | "LF" | "LM" | "LO" | "LWS" | "none";
export type ExtraType = "wd" | "nb" | "b" | "lb" | null;
export type WicketType = "bowled" | "caught" | "lbw" | "runout" | "stumped" | "hitwicket" | "retired";
export type MatchStatus = "setup" | "live" | "completed";

export interface Player {
  id: ID;
  name: string;
  teamIds: ID[];
  playerRole?: PlayerRole;
  battingStyle?: BattingStyle;
  bowlingStyle?: BowlingStyle;
}

export interface Team {
  id: ID;
  name: string;
  shortName: string;
  createdAt: number;
}

export interface PreBallState {
  strikerId: ID | null;
  nonStrikerId: ID | null;
  bowlerId: ID | null;
  pendingNewOver: boolean;
  previousBowlerId: ID | null | undefined;
  closed: boolean;
  retiredIds: ID[];
  matchStatus: MatchStatus;
  matchResult: string | undefined;
}

export interface Ball {
  runs: number;
  extra: ExtraType;
  extraRuns: number;
  batRuns?: number;
  isLegalDelivery: boolean;
  batterId: ID;
  bowlerId: ID;
  wicket?: { type: WicketType; outPlayerId: ID; fielderId?: ID };
  overIndex: number;
  ballInOver: number;
  ts: number;
  _pre?: PreBallState;
}

export interface InningsState {
  battingTeamId: ID;
  bowlingTeamId: ID;
  battingOrder: ID[];
  bowlingXI: ID[];
  balls: Ball[];
  strikerId: ID | null;
  nonStrikerId: ID | null;
  bowlerId: ID | null;
  target?: number;
  closed: boolean;
  pendingNewOver?: boolean;
  previousBowlerId?: ID | null;
  retiredIds?: ID[];
}

export interface MatchSettings {
  wideRuns: number;
  nbRuns: number;
  allowSingleBatter: boolean;
}

export const DEFAULT_SETTINGS: MatchSettings = {
  wideRuns: 1,
  nbRuns: 1,
  allowSingleBatter: false,
};

export interface Match {
  id: ID;
  teamAId: ID;
  teamBId: ID;
  overs: number;
  tossWinnerId: ID;
  tossDecision: "bat" | "bowl";
  playingXIA: ID[];
  playingXIB: ID[];
  innings: InningsState[];
  currentInnings: 0 | 1;
  status: MatchStatus;
  result?: string;
  createdAt: number;
  settings?: MatchSettings;
  playerNames?: Record<ID, string>;
  teamNames?: Record<ID, { name: string; shortName: string }>;
  slug?: string;
}

export interface BatterStats {
  playerId: ID;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  outDesc?: string;
  retired?: boolean;
  sr: number;
}

export interface BowlerStats {
  playerId: ID;
  legalBalls: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  economy: number;
  wides: number;
  noballs: number;
}
