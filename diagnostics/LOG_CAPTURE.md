# Core and Signed-Bridge Diagnostics

NexusOS v11.4 captures Core stdout/stderr and signed application bridge decisions in separate logs: `nexus-core.log` and `nexus-app-bridge.log`.

- The in-memory UI buffer retains the latest 500 entries.
- The disk log rotates at 2 MiB and retains one previous file.
- Common authorization, token, API-key, password, and secret patterns are redacted.
- **Save Diagnostics ZIP** creates a bundle containing both redacted logs, health/runtime manifest, and sharing notice.

Always review a diagnostics bundle before sharing it outside the support team.
