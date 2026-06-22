import type { Ball, BatterStats, BowlerStats, ID, InningsState, Player } from "./types";

export function inningsRuns(inn: InningsState): number {
  return inn.balls.reduce((s, b) => s + (b.batRuns ?? 0) + b.extraRuns, 0);
}

export function inningsWickets(inn: InningsState): number {
  return inn.balls.filter(
    (b) => b.wicket && b.wicket.type !== "retired"
  ).length;
}

export function legalBalls(inn: InningsState): number {
  return inn.balls.filter((b) => b.isLegalDelivery).length;
}

export function oversString(inn: InningsState): string {
  const legal = legalBalls(inn);
  const complete = Math.floor(legal / 6);
  const partial = legal % 6;
  return `${complete}.${partial}`;
}

export function runRate(inn: InningsState): number {
  const legal = legalBalls(inn);
  if (legal === 0) return 0;
  return (inningsRuns(inn) / legal) * 6;
}

export function requiredRate(
  inn: InningsState,
  totalOvers: number
): number | null {
  if (inn.target === undefined) return null;
  const legal = legalBalls(inn);
  const ballsLeft = totalOvers * 6 - legal;
  if (ballsLeft <= 0) return null;
  const runsNeeded = inn.target - inningsRuns(inn);
  if (runsNeeded <= 0) return 0;
  return (runsNeeded / ballsLeft) * 6;
}

export function batterStats(
  inn: InningsState,
  playerId: ID,
  allPlayers?: Player[]
): BatterStats {
  const playerBalls = inn.balls.filter((b) => b.batterId === playerId);
  const runs = playerBalls.reduce((s, b) => s + (b.batRuns ?? 0), 0);
  const ballsFaced = playerBalls.filter((b) => b.isLegalDelivery).length;
  const fours = playerBalls.filter((b) => (b.batRuns ?? 0) === 4).length;
  const sixes = playerBalls.filter((b) => (b.batRuns ?? 0) === 6).length;

  const wicketBall = inn.balls.find(
    (b) =>
      b.wicket?.outPlayerId === playerId && b.wicket?.type !== "retired"
  );
  const out = !!wicketBall;

  let outDesc: string | undefined;
  if (wicketBall?.wicket) {
    const wkt = wicketBall.wicket;
    const bowlerName =
      allPlayers?.find((p) => p.id === wicketBall.bowlerId)?.name ??
      "Unknown";
    const fielderName = wkt.fielderId
      ? allPlayers?.find((p) => p.id === wkt.fielderId)?.name
      : undefined;
    switch (wkt.type) {
      case "bowled":
        outDesc = `b ${bowlerName}`;
        break;
      case "caught":
        outDesc = fielderName
          ? `c ${fielderName} b ${bowlerName}`
          : `c & b ${bowlerName}`;
        break;
      case "lbw":
        outDesc = `lbw b ${bowlerName}`;
        break;
      case "runout":
        outDesc = fielderName ? `run out (${fielderName})` : "run out";
        break;
      case "stumped":
        outDesc = fielderName
          ? `st ${fielderName} b ${bowlerName}`
          : `st b ${bowlerName}`;
        break;
      case "hitwicket":
        outDesc = `hit wicket b ${bowlerName}`;
        break;
      default:
        outDesc = wkt.type;
    }
  }

  const retired =
    (inn.retiredIds ?? []).includes(playerId) ||
    inn.balls.some(
      (b) =>
        b.wicket?.outPlayerId === playerId && b.wicket?.type === "retired"
    );

  const sr = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;

  return {
    playerId,
    runs,
    balls: ballsFaced,
    fours,
    sixes,
    out,
    outDesc,
    retired,
    sr,
  };
}

export function bowlerStats(inn: InningsState, playerId: ID): BowlerStats {
  const bowlerBalls = inn.balls.filter((b) => b.bowlerId === playerId);
  const legal = bowlerBalls.filter((b) => b.isLegalDelivery).length;

  const runsConceded = bowlerBalls.reduce((s, b) => {
    let r = b.batRuns ?? 0;
    if (b.extra === "wd" || b.extra === "nb") r += b.extraRuns;
    return s + r;
  }, 0);

  const wickets = bowlerBalls.filter(
    (b) => b.wicket && b.wicket.type !== "retired" && b.wicket.type !== "runout"
  ).length;

  const wides = bowlerBalls.filter((b) => b.extra === "wd").length;
  const noballs = bowlerBalls.filter((b) => b.extra === "nb").length;

  const overIndexes = [
    ...new Set(
      bowlerBalls.filter((b) => b.isLegalDelivery).map((b) => b.overIndex)
    ),
  ];
  let maidens = 0;
  for (const oi of overIndexes) {
    const overBalls = inn.balls.filter(
      (b) => b.bowlerId === playerId && b.overIndex === oi
    );
    const legalInOver = overBalls.filter((b) => b.isLegalDelivery).length;
    if (legalInOver === 6) {
      const rc = overBalls.reduce((s, b) => {
        let r = b.batRuns ?? 0;
        if (b.extra === "wd" || b.extra === "nb") r += b.extraRuns;
        return s + r;
      }, 0);
      if (rc === 0) maidens++;
    }
  }

  const overs = legal / 6;
  const economy = overs > 0 ? runsConceded / overs : 0;

  return {
    playerId,
    legalBalls: legal,
    runsConceded,
    wickets,
    maidens,
    economy,
    wides,
    noballs,
  };
}

export function bowlerOversString(stats: BowlerStats): string {
  const complete = Math.floor(stats.legalBalls / 6);
  const partial = stats.legalBalls % 6;
  return `${complete}.${partial}`;
}

export function currentOverBalls(inn: InningsState): Ball[] {
  const legal = legalBalls(inn);
  const currentOverIndex = Math.floor(legal / 6);
  return inn.balls.filter((b) => b.overIndex === currentOverIndex);
}

export function overSummary(
  inn: InningsState,
  overIndex: number
): { runs: number; wkts: number; balls: Ball[] } {
  const balls = inn.balls.filter((b) => b.overIndex === overIndex);
  const runs = balls.reduce((s, b) => s + (b.batRuns ?? 0) + b.extraRuns, 0);
  const wkts = balls.filter(
    (b) => b.wicket && b.wicket.type !== "retired"
  ).length;
  return { runs, wkts, balls };
}

export function ballLabel(b: Ball): string {
  if (b.wicket) {
    return b.wicket.type === "retired" ? "R" : "W";
  }
  if (b.extra === "wd") {
    const total = b.extraRuns;
    return total > 1 ? `Wd+${total - 1}` : "Wd";
  }
  if (b.extra === "nb") {
    const batR = b.batRuns ?? 0;
    return batR > 0 ? `Nb+${batR}` : "Nb";
  }
  if (b.extra === "b") {
    return `B${b.extraRuns}`;
  }
  if (b.extra === "lb") {
    return `Lb${b.extraRuns}`;
  }
  return String(b.batRuns ?? b.runs ?? 0);
}

export function yetToBat(inn: InningsState): string[] {
  const batted = new Set<string>();
  for (const b of inn.balls) {
    batted.add(b.batterId);
  }
  if (inn.strikerId) batted.add(inn.strikerId);
  if (inn.nonStrikerId) batted.add(inn.nonStrikerId);
  return inn.battingOrder.filter((id) => !batted.has(id));
}

export function matchResult(match: {
  innings: InningsState[];
  currentInnings: 0 | 1;
  status: string;
  result?: string;
}): string | undefined {
  return match.result;
}
