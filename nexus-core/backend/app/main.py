from fastapi import FastAPI
from fastapi.responses import HTMLResponse, Response
from app.api.health import router as health_router

app = FastAPI(title="NexusOS Core API", version="11.2-alpha")

@app.get("/", response_class=HTMLResponse)
def home():
    return "<h1>NexusOS Core API v11.2</h1><p>Status: Running</p><p><a href='/health'>Health</a> | <a href='/docs'>Docs</a></p>"

@app.get("/favicon.ico")
def favicon():
    return Response(status_code=204)

app.include_router(health_router)
