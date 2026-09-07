import { useEffect, useState } from "react";

export function getUtcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function getMsUntilNextUtcMidnight(date = new Date()) {
  const nextUtcMidnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
  );
  return nextUtcMidnight - date.getTime();
}

export function useUtcDateKey() {
  const [dateKey, setDateKey] = useState(getUtcDateKey);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const refreshDateKey = () => {
      setDateKey(getUtcDateKey());
    };

    const scheduleNextUtcMidnight = () => {
      timeoutId = setTimeout(() => {
        refreshDateKey();
        scheduleNextUtcMidnight();
      }, getMsUntilNextUtcMidnight());
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshDateKey();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    scheduleNextUtcMidnight();

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return dateKey;
}