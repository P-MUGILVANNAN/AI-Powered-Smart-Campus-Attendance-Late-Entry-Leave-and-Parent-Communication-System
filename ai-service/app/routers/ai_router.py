import os
from fastapi import APIRouter, Header, HTTPException
from app.schemas.models import (
    AbsencePatternInput,
    AnomalyCheckInput,
    AssistantQueryInput,
    LateArrivalAnalysisInput,
    LeavePatternInput,
    StudentFeatureInput,
)
from app.services.ml_service import MLService

router = APIRouter()
ml_service = MLService(model_dir=os.getenv("MODEL_DIRECTORY", "./saved_models"))


def verify_service_secret(x_ai_service_secret: str | None = Header(default=None)):
    expected = os.getenv("AI_SERVICE_SECRET")
    if expected and x_ai_service_secret != expected:
        raise HTTPException(status_code=401, detail="Invalid AI service secret")


@router.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "CampusSync AI ML Service",
        "models_ready": ml_service.models_ready(),
    }


@router.get("/models/status")
def models_status():
    return {
        "models_ready": ml_service.models_ready(),
        "model_version": ml_service.evaluation_report.get("model_version", "1.0.0"),
        "trained_at": ml_service.evaluation_report.get("trained_at"),
    }


@router.get("/models/metrics")
def models_metrics():
    return ml_service.evaluation_report


@router.post("/predict/attendance-risk")
def predict_attendance_risk(payload: StudentFeatureInput):
    return ml_service.predict_attendance_risk(payload)


@router.post("/predict/future-attendance")
def predict_future_attendance(payload: StudentFeatureInput):
    return ml_service.predict_future_attendance(payload)


@router.post("/analyze/late-arrivals")
def analyze_late_arrivals(payload: LateArrivalAnalysisInput):
    return ml_service.analyze_late_arrivals(payload)


@router.post("/analyze/absence-patterns")
def analyze_absence_patterns(payload: AbsencePatternInput):
    return ml_service.analyze_absence_patterns(payload)


@router.post("/analyze/anomalies")
def analyze_anomalies(payload: AnomalyCheckInput):
    return ml_service.analyze_anomalies(payload)


@router.post("/analyze/leave-patterns")
def analyze_leave_patterns(payload: LeavePatternInput):
    return ml_service.analyze_leave_patterns(payload)


@router.post("/recommendations")
def recommendations(payload: StudentFeatureInput):
    return ml_service.generate_recommendations(payload)


@router.post("/assistant/intent")
def assistant_intent(payload: AssistantQueryInput):
    return ml_service.handle_assistant_intent(payload)
