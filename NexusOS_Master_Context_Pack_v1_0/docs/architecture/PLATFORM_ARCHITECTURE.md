# NexusOS Platform Architecture

## Logical layers

### 1. Desktop shell

- Electron-based Nexus Launcher
- Starts and supervises local Nexus Core
- Displays application library
- Manages diagnostics and updates
- Executes controlled application launch bridges

### 2. Nexus Core

- FastAPI services
- Identity and authorization
- Organizations and roles
- Devices and entitlements
- Application catalog
- Diagnostics
- Update manifests
- Plugin registry

### 3. Data layer

- SQLite for local development
- PostgreSQL target for production services
- Object storage target for private documents and packages
- Immutable or append-only audit-event strategy

### 4. Vertical applications

- StudioOS first
- TradeOS, ArtOS, TIOS and RepairOS later
- Applications consume platform APIs instead of duplicating core services

### 5. Delivery and operations

- Git-based source control
- Automated build and tests
- Dependency and security scans
- Signed packages
- Staged release channels
- Rollback and diagnostics
