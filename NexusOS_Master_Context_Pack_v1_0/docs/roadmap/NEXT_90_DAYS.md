# Recommended 90-Day Execution Roadmap

## Weeks 1–2: Canonical repository

- Create private Git organization or repository.
- Import this Master Context Pack.
- Select one NexusOS code snapshot.
- Select one StudioOS code snapshot.
- Remove duplicate generated artifacts from active source.
- Establish branch protection and issue templates.

## Weeks 3–4: Reproducible development

- Confirm clean Windows setup instructions.
- Pin Python and Node dependencies.
- Add environment templates.
- Add automated smoke tests.
- Establish a working `start-dev` command.

## Weeks 5–8: Vertical slice

- Electron supervises FastAPI.
- Authentication succeeds.
- App catalog loads.
- Device registers.
- StudioOS launch bridge executes a validated local path.
- Diagnostics ZIP saves to disk.
- Update manifest is displayed.

## Weeks 9–10: Security and reliability

- Replace development passwords.
- Add secure session handling.
- Add rate limiting.
- Add log rotation.
- Add recovery and backup procedures.
- Review dependencies and secrets.

## Weeks 11–12: Private alpha readiness

- Produce repeatable Windows package.
- Test install, upgrade, repair and uninstall.
- Write alpha test script.
- Recruit a very small controlled tester group.
- Capture defects and usage feedback.
