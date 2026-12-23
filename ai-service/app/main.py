from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers.ai_router import router as ai_router

app = FastAPI(
    title="CampusSync AI - Machine Learning Service",
    version="1.0.0",
    description="FastAPI ML microservice for attendance shortage prediction, future attendance regression, anomaly detection, and Campus AI Assistant.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ai_router)
