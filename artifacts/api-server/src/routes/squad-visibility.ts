type SquadVisibilityCandidate = {
  id: number;
  privacy: string;
  status: string;
};

/**
 * Returns whether an authenticated user may see a squad in the discovery
 * views. Public squads are discoverable, while private squads are limited to
 * users with an active membership in that squad.
 *
 * The caller supplies membership IDs from the authenticated user's database
 * scope so this policy remains pure and cannot trust client input.
 */
export function isSquadVisibleToUser(
  squad: SquadVisibilityCandidate,
  activeMemberSquadIds: ReadonlySet<number>,
): boolean {
  if (squad.status !== "active") return false;
  return squad.privacy === "public" || activeMemberSquadIds.has(squad.id);
}

export function filterVisibleSquads<T extends SquadVisibilityCandidate>(
  squads: readonly T[],
  activeMemberSquadIds: ReadonlySet<number>,
): T[] {
  return squads.filter((squad) => isSquadVisibleToUser(squad, activeMemberSquadIds));
}