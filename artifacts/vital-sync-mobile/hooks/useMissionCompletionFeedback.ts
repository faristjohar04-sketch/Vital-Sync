import { useCallback, useEffect, useRef, useState } from "react";

export const MISSION_CONFIRMATION_ERROR =
  "Couldn't confirm your mission. Check your connection and retry. If it was already saved, retrying won't award XP twice.";

export function useMissionCompletionFeedback(missionId?: number) {
  const pendingRef = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const reset = useCallback(() => {
    pendingRef.current = false;
    setIsPending(false);
    setErrorMessage(null);
  }, []);

  useEffect(() => reset(), [missionId, reset]);

  const begin = useCallback(() => {
    if (pendingRef.current) return false;
    pendingRef.current = true;
    setIsPending(true);
    setErrorMessage(null);
    return true;
  }, []);

  const fail = useCallback(() => {
    pendingRef.current = false;
    setIsPending(false);
    setErrorMessage(MISSION_CONFIRMATION_ERROR);
  }, []);

  return { isPending, errorMessage, begin, confirm: reset, fail, reset };
}