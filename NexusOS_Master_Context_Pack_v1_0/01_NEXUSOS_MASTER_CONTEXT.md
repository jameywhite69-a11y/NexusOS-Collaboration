# NexusOS Master Context

## Company vision

Nexus Software Systems LLC is building **NexusOS**, a reusable software platform intended to support a family of vertical applications.

The platform thesis is:

> Build shared infrastructure once, then reuse it across multiple professional applications.

## Product family

| Product | Purpose | Current classification |
|---|---|---|
| NexusOS | Shared platform, runtime, launcher, identity, licensing, updates, plugins | Active prototype program |
| StudioOS | Photography workflow, client management, site-building and deployment | Flagship application; active prototype program |
| TradeOS | Professional trading workspace | Planned |
| ArtOS | AI-generated art workflow and commerce | Planned |
| TIOS | Trading/technology intelligence operating system; final scope must be confirmed | Planned |
| RepairOS | Computer repair and service-business operations | Planned |
| Nexus Investor Portal | Investor document access, updates, authentication and auditability | Active scaffold |

## Shared platform responsibilities

NexusOS is intended to own:

- Identity and authentication
- Organizations and roles
- Licensing and entitlements
- Device registration
- Application catalog
- Installer and updates
- Diagnostics and telemetry
- Plugin runtime and SDK
- Shared notifications
- Future cloud synchronization
- Future marketplace services
- Future NexusAI services

Vertical applications should own industry-specific workflows rather than duplicating platform services.

## Primary current objective

Create one canonical, testable repository that demonstrates an end-to-end vertical slice:

1. Start Nexus Launcher.
2. Start or supervise Nexus Core.
3. Authenticate a development user.
4. Load licensed applications.
5. Register a device.
6. Launch StudioOS through a controlled bridge.
7. Check updates.
8. Create a diagnostics bundle.
9. Run automated tests.
10. Package a private-alpha Windows build.

## Business objective

Use StudioOS as the first commercial proof that NexusOS can support multiple products. Obtain customer validation before expanding aggressively into additional vertical markets.
