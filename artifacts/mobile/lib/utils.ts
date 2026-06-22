export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function matchSlug(
  teamA?: { shortName: string },
  teamB?: { shortName: string }
): string {
  const a = slugify(teamA?.shortName ?? "tma");
  const b = slugify(teamB?.shortName ?? "tmb");
  return `${a}-vs-${b}`;
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function fmtRR(rr: number): string {
  return rr.toFixed(2);
}

export function fmtSR(sr: number): string {
  return sr.toFixed(1);
}
