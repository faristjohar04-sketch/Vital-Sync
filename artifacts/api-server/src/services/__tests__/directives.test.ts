import { describe, expect, it } from "vitest";
import { compatibleMissionPool } from "../../routes/missions";
import { decideDirective, DIRECTIVE_THRESHOLDS, type DirectiveEvidence } from "../directives";
import { utcProductDay } from "../../routes/alignment";

const base: DirectiveEvidence = {
  alignmentScore: 70, trainingScore: 70, nutritionScore: 70, recoveryScore: 70,
  confidence: "HIGH_CONFIDENCE", trainingAvailable: true, nutritionAvailable: true,
  recoveryAvailable: true, consecutiveMissedDays: 0,
};

describe("daily directive decision", () => {
  it("covers every deterministic directive and safely handles insufficient/conflicting evidence", () => {
    expect(decideDirective({ ...base, recoveryScore: 30 }).directive).toBe("RECOVER");
    expect(decideDirective({ ...base, nutritionScore: 30 }).directive).toBe("FUEL");
    expect(decideDirective({ ...base, recoveryScore: 90, nutritionScore: 80, trainingScore: 80 }).directive).toBe("TRAIN");
    expect(decideDirective(base).directive).toBe("MAINTAIN");
    expect(decideDirective({ ...base, consecutiveMissedDays: DIRECTIVE_THRESHOLDS.resetMissedDays }).directive).toBe("RESET");
    expect(decideDirective({ ...base, alignmentScore: null, confidence: "LOW_DATA" }).directive).toBe("CHECK_IN");
    expect(decideDirective({ ...base, recoveryScore: 30, nutritionScore: 30 }).directive).toBe("RECOVER");
  });

  it("returns stable explainable reasons for every rule", () => {
    expect(decideDirective({ ...base, recoveryScore: 30 })).toMatchObject({
      directive: "RECOVER", reason: "Recovery is the clearest limiter in today’s check-ins.",
    });
    expect(decideDirective({ ...base, nutritionScore: 30 })).toMatchObject({
      directive: "FUEL", reason: "Nutrition is the clearest area to bring back in sync today.",
    });
    expect(decideDirective({ ...base, consecutiveMissedDays: 3 })).toMatchObject({
      directive: "RESET", reason: "A simple action today will help you get back into your rhythm.",
    });
    expect(decideDirective({ ...base, confidence: "LOW_DATA", alignmentScore: null })).toMatchObject({
      directive: "CHECK_IN", reason: "More current check-ins are needed before Vital Sync can set a priority.",
    });
  });
});

describe("UTC product day", () => {
  it("does not vary with local timezone boundaries", () => {
    expect(utcProductDay(new Date("2026-01-01T23:59:59.999Z"))).toBe("2026-01-01");
    expect(utcProductDay(new Date("2026-01-02T00:00:00.000Z"))).toBe("2026-01-02");
    expect(utcProductDay(new Date("2025-12-31T19:00:00-05:00"))).toBe("2026-01-01");
  });
});

describe("directive-compatible mission pools", () => {
  const templates = [
    { title: "Train", category: "fitness" }, { title: "Recover", category: "recovery" },
    { title: "Fuel", category: "nutrition" }, { title: "50 Burpees", category: "fitness" },
  ] as any;
  const beginner = { completed: false, experienceLevel: "beginner", equipment: "none" } as any;
  it("keeps recovery/fuel compatible and removes unsafe beginner work", () => {
    expect(compatibleMissionPool(templates, "RECOVER", beginner).map((x) => x.title)).toEqual(["Recover"]);
    expect(compatibleMissionPool(templates, "FUEL", beginner).map((x) => x.title)).toEqual(["Fuel"]);
    expect(compatibleMissionPool(templates, "TRAIN", beginner).map((x) => x.title)).toEqual(["Train"]);
  });
});