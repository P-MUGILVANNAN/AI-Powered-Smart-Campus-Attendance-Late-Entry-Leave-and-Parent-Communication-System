from fastapi.testclient import TestClient
from app.main import app
from app.training.train import train_all_models

# Ensure models are trained before running endpoint tests
train_all_models(dataset_dir="./datasets", model_dir="./saved_models")

client = TestClient(app)


def test_health_and_models():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["models_ready"] is True

    metrics = client.get("/models/metrics")
    assert metrics.status_code == 200
    assert "shortage_classification" in metrics.json()


def test_predict_attendance_risk_and_future():
    payload = {
        "student_id": "stu_001",
        "current_attendance_pct": 68.0,
        "total_conducted": 100,
        "total_attended": 68,
        "total_absent": 32,
        "recent_7d_pct": 60.0,
        "recent_14d_pct": 62.0,
        "recent_30d_pct": 64.0,
        "late_arrivals": 4,
        "approved_leave_days": 2,
        "consecutive_absences": 3,
        "remaining_periods": 30,
        "required_pct": 75.0,
    }
    risk = client.post("/predict/attendance-risk", json=payload)
    assert risk.status_code == 200
    data = risk.json()
    assert data["insufficient_data"] is False
    assert data["risk_category"] in ["Low Risk", "Moderate Risk", "High Risk", "Critical Risk"]

    future = client.post("/predict/future-attendance", json=payload)
    assert future.status_code == 200
    fdata = future.json()
    assert 0 <= fdata["predicted_7_days"] <= 100
    assert 0 <= fdata["predicted_30_days"] <= 100
    assert 0 <= fdata["predicted_end_of_semester"] <= 100


def test_insufficient_data_handling():
    payload = {
        "student_id": "stu_new",
        "current_attendance_pct": 50.0,
        "total_conducted": 2,
        "total_attended": 1,
    }
    res = client.post("/predict/attendance-risk", json=payload)
    assert res.status_code == 200
    assert res.json()["insufficient_data"] is True


def test_assistant_intent():
    res = client.post(
        "/assistant/intent",
        json={
            "query": "How many classes should I attend to reach 75%?",
            "role": "STUDENT",
            "context": {
                "studentSummary": {
                    "overall": {
                        "percentage": 70.0,
                        "requiredPercentage": 75,
                        "recovery": {
                            "isBelowTarget": True,
                            "requiredConsecutivePeriods": 20,
                        },
                    }
                }
            },
        },
    )
    assert res.status_code == 200
    assert "20" in res.json()["answer"]


def test_late_absence_anomaly_leave_and_recommendations():
    late_res = client.post(
        "/analyze/late-arrivals",
        json={"student_id": "stu_001", "late_durations": [12, 15, 22, 25], "weekdays": ["MON", "MON", "WED", "FRI"], "weeks_observed": 4},
    )
    assert late_res.status_code == 200
    assert late_res.json()["habitual_late_flag"] is True

    abs_res = client.post(
        "/analyze/absence-patterns",
        json={"student_id": "stu_001", "weekday_absences": {"MON": 4, "FRI": 1}, "consecutive_absences": 3, "recent_30d_pct": 62.0, "previous_semester_pct": 85.0, "subject_percentages": {"DBMS": 68.0}},
    )
    assert abs_res.status_code == 200
    assert len(abs_res.json()["findings"]) >= 3

    anom_res = client.post(
        "/analyze/anomalies",
        json={"student_id": "stu_001", "invalid_qr_scans": 4, "gate_attendance_conflicts": 1},
    )
    assert anom_res.status_code == 200
    assert anom_res.json()["requires_human_review"] is True

    leave_res = client.post(
        "/analyze/leave-patterns",
        json={"student_id": "stu_001", "total_leaves": 3, "total_leave_days": 5.0, "holiday_adjacent_count": 2},
    )
    assert leave_res.status_code == 200
    assert len(leave_res.json()["descriptive_insights"]) >= 1

    rec_res = client.post(
        "/recommendations",
        json={"student_id": "stu_001", "current_attendance_pct": 68.0, "total_conducted": 100, "total_attended": 68, "late_arrivals": 4, "lowest_subject": "DBMS"},
    )
    assert rec_res.status_code == 200
    assert len(rec_res.json()["recommendations"]) >= 2


def test_tanglish_paraphrases_and_unknown_fallback():
    tanglish_res = client.post(
        "/assistant/intent",
        json={
            "query": "Ennoda attendance evlo iruku?",
            "role": "STUDENT",
            "context": {"studentSummary": {"overall": {"percentage": 84.5, "totalAttended": 84.5, "totalConducted": 100, "requiredPercentage": 75}}},
        },
    )
    assert tanglish_res.status_code == 200
    assert tanglish_res.json()["intent"] == "CURRENT_ATTENDANCE"
    assert "84.5%" in tanglish_res.json()["answer"]

    unknown_res = client.post(
        "/assistant/intent",
        json={"query": "xyzzy foobar quantum pizza", "role": "STUDENT", "context": {}},
    )
    assert unknown_res.status_code == 200
    assert unknown_res.json()["intent"] == "UNKNOWN_FALLBACK"
