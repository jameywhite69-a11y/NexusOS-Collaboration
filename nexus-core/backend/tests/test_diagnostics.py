import json
import zipfile
from pathlib import Path

from app.diagnostics import create_diagnostics_zip


def test_diagnostics_zip_redacts_secrets(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr("app.diagnostics.health_snapshot", lambda _url: {"status": "ok"})
    log = tmp_path / "core.log"
    log.write_text("token=super-secret\nordinary line\n", encoding="utf-8")
    output = tmp_path / "diagnostics.zip"

    create_diagnostics_zip(output, log, "http://127.0.0.1:8000")

    with zipfile.ZipFile(output) as archive:
        names = set(archive.namelist())
        manifest = json.loads(archive.read("manifest.json"))
        captured_log = archive.read("nexus-core.log").decode("utf-8")

    assert {"manifest.json", "nexus-core.log", "README.txt"} <= names
    assert manifest["nexusos_version"] == "11.3-alpha"
    assert "super-secret" not in captured_log
    assert "[REDACTED]" in captured_log
