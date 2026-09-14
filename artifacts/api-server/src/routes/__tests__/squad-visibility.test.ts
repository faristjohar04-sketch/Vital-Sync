import { describe, expect, it } from "vitest";
import { filterVisibleSquads, isSquadVisibleToUser } from "../squad-visibility";

const activePublicSquad = { id: 1, privacy: "public", status: "active" };
const activePrivateSquad = { id: 2, privacy: "private", status: "active" };

describe("squad visibility policy", () => {
  it("includes active public squads for authenticated users", () => {
    expect(isSquadVisibleToUser(activePublicSquad, new Set())).toBe(true);
  });

  it("excludes an active private squad from nonmembers", () => {
    expect(isSquadVisibleToUser(activePrivateSquad, new Set([1]))).toBe(false);
  });

  it("includes an active private squad for an active member", () => {
    expect(isSquadVisibleToUser(activePrivateSquad, new Set([2]))).toBe(true);
  });

  it("excludes closed squads even when they are present in the query result", () => {
    expect(
      isSquadVisibleToUser({ ...activePublicSquad, status: "closed" }, new Set()),
    ).toBe(false);
  });

  it("filters discovery results with the same policy used by both squad views", () => {
    expect(filterVisibleSquads(
      [
        activePublicSquad,
        activePrivateSquad,
        { id: 3, privacy: "private", status: "closed" },
      ],
      new Set([2]),
    )).toEqual([activePublicSquad, activePrivateSquad]);
  });
});