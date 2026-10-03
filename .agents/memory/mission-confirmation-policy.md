---
name: Mission confirmation feedback
description: Distinguish an unconfirmed completion from an unsaved mission when a request fails.
---

Treat a failed completion request as unconfirmed, not proof that the mission was not saved. Provide a retry path and reserve success feedback for a confirmed server response.

**Why:** A connection can fail after mission and XP changes commit. Telling users their work was lost would be inaccurate; retrying the idempotent completion path is the recovery action.

**How to apply:** Use confirmation-oriented wording for completion errors, avoid success cues before the response, and preserve server-reported zero additional XP on retries.