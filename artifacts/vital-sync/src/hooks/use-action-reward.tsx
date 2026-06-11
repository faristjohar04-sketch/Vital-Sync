import { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetAlignmentQueryKey } from "@workspace/api-client-react";

export type ActionType = "meal" | "workout" | "water" | "mobility" | "challenge" | "mission";

export interface RewardPayload {
  action: string;
  actionType: ActionType;
  xp: number;
  evidenceLabel: string;
  alignmentType: "nutrition" | "recovery" | "general";
  prevFutureAlignment: number;
  prevAlignmentScore: number;
}

type PartialReward = Omit<RewardPayload, "prevFutureAlignment" | "prevAlignmentScore">;

interface ActionRewardContextValue {
  reward: RewardPayload | null;
  clearReward: () => void;
  captureAndShow: (data: PartialReward) => void;
}

const ActionRewardContext = createContext<ActionRewardContextValue>({
  reward: null,
  clearReward: () => {},
  captureAndShow: () => {},
});

export function ActionRewardProvider({ children }: { children: ReactNode }) {
  const [reward, setReward] = useState<RewardPayload | null>(null);
  const queryClient = useQueryClient();

  const captureAndShow = useCallback(
    (data: PartialReward) => {
      const alignment = queryClient.getQueryData<Record<string, number>>(getGetAlignmentQueryKey());
      const prevFutureAlignment = alignment?.futureAlignmentScore ?? 0;
      const prevAlignmentScore =
        data.alignmentType === "nutrition"
          ? (alignment?.nutritionScore ?? 0)
          : data.alignmentType === "recovery"
            ? (alignment?.recoveryScore ?? 0)
            : (alignment?.futureAlignmentScore ?? 0);

      setReward({ ...data, prevFutureAlignment, prevAlignmentScore });
    },
    [queryClient],
  );

  const clearReward = useCallback(() => setReward(null), []);

  return (
    <ActionRewardContext.Provider value={{ reward, clearReward, captureAndShow }}>
      {children}
    </ActionRewardContext.Provider>
  );
}

export function useActionReward() {
  return useContext(ActionRewardContext);
}
