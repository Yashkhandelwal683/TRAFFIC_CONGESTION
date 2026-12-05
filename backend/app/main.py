from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from contextlib import asynccontextmanager
from pathlib import Path
from app.config import settings
from app.database import init_db, engine
from app.api import health, traffic
from app.api import ml_router
from app.api import vision, video, traffic_ext, signal

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    for directory in (settings.upload_dir, f"{settings.processed_dir}/videos", f"{settings.processed_dir}/previews"):
        Path(directory).mkdir(parents=True, exist_ok=True)
    yield

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    debug=settings.debug,
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(traffic.router)
app.include_router(ml_router.router)
app.include_router(vision.router)
app.include_router(vision.legacy_router)
app.include_router(video.router)
app.include_router(traffic_ext.traffic_router)
app.include_router(traffic_ext.forecast_router)
app.include_router(traffic_ext.metrics_router)
app.include_router(signal.router)

frontend_dist = Path(__file__).parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    assets_dir = frontend_dist / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if (full_path.startswith("api/")
                or full_path == "health"
                or full_path.startswith(("docs", "openapi", "redoc"))):
            raise HTTPException(status_code=404, detail="Not found")
        file_path = frontend_dist / full_path
        if file_path.is_file() and not file_path.is_dir():
            return FileResponse(file_path)
        index_file = frontend_dist / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
        return {"message": "AI Traffic Monitoring API"}
else:
    @app.get("/")
    async def root():
        return {
            "message": "AI Traffic Monitoring API",
            "version": settings.app_version,
            "docs": "/docs"
        }
