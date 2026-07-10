import os
import sys
import threading

import uvicorn


def _watch_for_shutdown(server: uvicorn.Server) -> None:
    for line in sys.stdin:
        if line.strip().lower() == "shutdown":
            server.should_exit = True
            return
    # The launcher crashed or closed its pipe; do not leave an orphaned Core.
    server.should_exit = True


def main() -> None:
    config = uvicorn.Config(
        "app.main:app",
        host=os.getenv("NEXUS_CORE_HOST", "127.0.0.1"),
        port=int(os.getenv("NEXUS_CORE_PORT", "8000")),
        log_level=os.getenv("NEXUS_LOG_LEVEL", "info"),
        access_log=True,
    )
    server = uvicorn.Server(config)
    threading.Thread(target=_watch_for_shutdown, args=(server,), daemon=True).start()
    server.run()


if __name__ == "__main__":
    main()
