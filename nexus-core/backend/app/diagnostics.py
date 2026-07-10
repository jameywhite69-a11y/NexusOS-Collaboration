import argparse
import json
import os
import platform
import re
import sys
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

SECRET_PATTERN = re.compile(
    r"((?:authorization:\s*bearer|token|api[_-]?key|password|secret)\s*[=:]?\s*)[^\s,;]+",
    re.IGNORECASE,
)


def redact(text: str) -> str:
    return SECRET_PATTERN.sub(r"\1[REDACTED]", text)


def health_snapshot(url: str) -> dict[str, object]:
    try:
        with urllib.request.urlopen(f"{url.rstrip('/')}/health", timeout=2) as response:
            return json.loads(response.read().decode("utf-8"))
    except Exception as exc:
        return {"status": "unavailable", "error": str(exc)}


def create_diagnostics_zip(
    output: Path,
    log_file: Path | None,
    core_url: str,
    bridge_log_file: Path | None = None,
) -> Path:
    output.parent.mkdir(parents=True, exist_ok=True)
    manifest = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "nexusos_version": "11.4-alpha",
        "python_version": sys.version,
        "platform": platform.platform(),
        "core_url": core_url,
        "health": health_snapshot(core_url),
    }
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, indent=2, sort_keys=True))
        if log_file and log_file.exists():
            archive.writestr("nexus-core.log", redact(log_file.read_text(encoding="utf-8", errors="replace")))
        if bridge_log_file and bridge_log_file.exists():
            archive.writestr(
                "nexus-app-bridge.log",
                redact(bridge_log_file.read_text(encoding="utf-8", errors="replace")),
            )
        archive.writestr(
            "README.txt",
            "NexusOS diagnostics bundle. Review contents before sharing outside the support team.\n",
        )
    return output


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a redacted NexusOS diagnostics ZIP.")
    parser.add_argument("--output", required=True)
    parser.add_argument("--log")
    parser.add_argument("--bridge-log")
    args = parser.parse_args()
    create_diagnostics_zip(
        Path(args.output),
        Path(args.log) if args.log else None,
        os.getenv("NEXUS_CORE_URL", "http://127.0.0.1:8000"),
        Path(args.bridge_log) if args.bridge_log else None,
    )


if __name__ == "__main__":
    main()
