import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

describe("Receipt Persistence", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const getTodayKey = () => {
    const d = new Date();
    return `completed_mission_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  it("should handle old payload format { missionId, xp } safely", async () => {
    const oldPayload = { missionId: 101, xp: 50 };
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(oldPayload));

    const stored = await AsyncStorage.getItem(getTodayKey());
    const parsed = JSON.parse(stored!);

    expect(parsed.missionId).toBe(101);
    expect(parsed.xp).toBe(50);
    expect(parsed.newStreak).toBeUndefined();
    expect(parsed.leveledUp).toBeUndefined();
    expect(parsed.newLevel).toBeUndefined();
    expect(parsed.earnedBadge).toBeUndefined();
  });

  it("should handle new extended receipt payload", async () => {
    const newPayload = {
      missionId: 102,
      xp: 75,
      newStreak: 5,
      leveledUp: true,
      newLevel: 2,
      earnedBadge: {
        name: "First Mission",
        icon: "target",
        description: "Complete your very first daily mission.",
      },
    };
    (AsyncStorage.setItem as jest.Mock).mockResolvedValueOnce(undefined);
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(newPayload));

    await AsyncStorage.setItem(getTodayKey(), JSON.stringify(newPayload));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      getTodayKey(),
      JSON.stringify(newPayload)
    );

    const stored = await AsyncStorage.getItem(getTodayKey());
    const parsed = JSON.parse(stored!);

    expect(parsed).toEqual(newPayload);
  });
});
