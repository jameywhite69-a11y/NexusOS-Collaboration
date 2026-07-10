# Log Capture and Diagnostics

NexusOS v11.3 captures Core stdout/stderr as timestamped entries in the Electron process and writes them to the Electron logs directory as `nexus-core.log`.

- The in-memory UI buffer retains the latest 500 entries.
- The disk log rotates at 2 MiB and retains one previous file.
- Common authorization, token, API-key, password, and secret patterns are redacted.
- **Save Diagnostics ZIP** creates a bundle containing a redacted log, health/runtime manifest, and sharing notice.

Always review a diagnostics bundle before sharing it outside the support team.
