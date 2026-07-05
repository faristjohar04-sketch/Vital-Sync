---
name: Metro bundler stale syntax errors
description: Metro (Expo/RN) can report a syntax error on a file right after a multi-step edit sequence even though the file is valid.
---

Metro's bundler occasionally reports a phantom syntax error (e.g. "Unexpected token") for a file immediately after several sequential `edit` calls touched it, even when the final file is syntactically valid.

**Why:** Metro's fast-refresh/watch pipeline can pick up an intermediate save state from a multi-step edit sequence before the last edit lands, then cache that broken parse.

**How to apply:** Before assuming the code is broken, run `tsc --noEmit` (or the project's typecheck) on the file — if it passes clean, the error is very likely stale. Restart the Expo/Metro workflow to force a fresh bundle rather than reverting or rewriting the edit.
