import json
import zipfile
from pathlib import Path

from app.diagnostics import create_diagnostics_zip


def test_diagnostics_zip_redacts_secrets(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr("app.diagnostics.health_snapshot", lambda _url: {"status": "ok"})
    log = tmp_path / "core.log"
    log.write_text("token=super-secret\nordinary line\n", encoding="utf-8")
    bridge_log = tmp_path / "bridge.log"
    bridge_log.write_text("api_key=bridge-secret\nvalidated studioos\n", encoding="utf-8")
    output = tmp_path / "diagnostics.zip"

    create_diagnostics_zip(output, log, "http://127.0.0.1:8000", bridge_log)

    with zipfile.ZipFile(output) as archive:
        names = set(archive.namelist())
        manifest = json.loads(archive.read("manifest.json"))
        captured_log = archive.read("nexus-core.log").decode("utf-8")
        captured_bridge_log = archive.read("nexus-app-bridge.log").decode("utf-8")

    assert {"manifest.json", "nexus-core.log", "nexus-app-bridge.log", "README.txt"} <= names
    assert manifest["nexusos_version"] == "11.4-alpha"
    assert "super-secret" not in captured_log
    assert "[REDACTED]" in captured_log
    assert "bridge-secret" not in captured_bridge_log
    assert "[REDACTED]" in captured_bridge_log
