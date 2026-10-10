import { useState } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUtcDateKey } from "@/hooks/use-utc-date-key";
import { getNextMissionUnlockAt } from "@/lib/mission-day";

interface MissionReturnCueProps {
  missionDay: string;
  onLoadNextMission: () => Promise<unknown>;
}

export function MissionReturnCue({ missionDay, onLoadNextMission }: MissionReturnCueProps) {
  const currentDay = useUtcDateKey();
  const unlockAt = getNextMissionUnlockAt(missionDay);
  const isAvailable = !!unlockAt && currentDay >= unlockAt.toISOString().slice(0, 10);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  async function loadNextMission() {
    if (isLoading) return;
    setIsLoading(true);
    setLoadError(false);
    try {
      await onLoadNextMission();
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section
      data-testid="card-next-mission"
      aria-label="Next daily mission"
      className="bg-background/60 border border-primary/30 rounded-xl p-4 space-y-3"
    >
      <h3 className="flex items-center gap-2 text-xs font-black text-primary uppercase tracking-widest">
        <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
        Next daily mission
      </h3>
      {isAvailable ? (
        <>
          <p data-testid="status-next-mission" role="status" className="font-bold text-foreground">
            Your next mission is available
          </p>
          <p className="text-xs text-muted-foreground">
            Load your next daily mission to keep your streak going.
          </p>
          <Button
            data-testid="button-load-next-mission"
            onClick={() => void loadNextMission()}
            disabled={isLoading}
            aria-busy={isLoading}
            className="w-full"
          >
            {isLoading ? "Loading mission…" : loadError ? "Retry loading mission" : "Load next mission"}
          </Button>
          {loadError && (
            <p data-testid="error-next-mission" role="alert" className="text-xs text-destructive">
              Couldn’t load your next mission. Check your connection and retry.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            Unlocks after
          </p>
          {unlockAt ? (
            <time
              data-testid="time-next-mission-unlock"
              dateTime={unlockAt.toISOString()}
              className="block font-bold text-foreground break-words"
            >
              {unlockAt.toLocaleString(undefined, {
                weekday: "short", month: "short", day: "numeric",
                hour: "numeric", minute: "2-digit", timeZoneName: "short",
              })}
            </time>
          ) : (
            <p data-testid="status-next-mission" className="text-xs text-muted-foreground">
              Unlock time unavailable
            </p>
          )}
          <p className="text-xs text-muted-foreground leading-relaxed">
            Return for your next mission to keep your streak going. Mission details and XP are revealed then.
          </p>
        </>
      )}
    </section>
  );
}
