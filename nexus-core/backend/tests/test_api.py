import asyncio

import httpx

from app.main import app


def test_home_health_and_favicon() -> None:
    async def exercise_api() -> tuple[httpx.Response, httpx.Response, httpx.Response]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await asyncio.gather(
                client.get("/"),
                client.get("/health"),
                client.get("/favicon.ico"),
            )

    home, health, favicon = asyncio.run(exercise_api())

    assert home.status_code == 200
    assert "v11.4" in home.text
    assert health.status_code == 200
    assert health.json()["platform"] == "NexusOS"
    assert health.json()["ready"] is True
    assert favicon.status_code == 204
