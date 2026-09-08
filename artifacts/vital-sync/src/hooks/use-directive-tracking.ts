import { useEffect, useRef } from "react";
import { trackAnalyticsEvent, TodayDirective } from "@workspace/api-client-react";

const viewedDirectiveKeys = new Set<string>();

export function resetDirectiveTrackingForTests() {
  viewedDirectiveKeys.clear();
}

export function useDirectiveTracking(directive: TodayDirective | undefined | null) {
  const trackedDirectiveRef = useRef<string | null>(null);

  useEffect(() => {
    if (directive) {
      const directiveKey = `${directive.id}:${directive.date}`;
      if (trackedDirectiveRef.current === directiveKey || viewedDirectiveKeys.has(directiveKey)) return;
      trackedDirectiveRef.current = directiveKey;
      viewedDirectiveKeys.add(directiveKey);
      void trackAnalyticsEvent("directive_viewed", {
        directiveType: directive.directive,
        primaryPillar: directive.primaryPillar,
        confidence: directive.confidence,
      });
    }
  }, [directive]);
}
