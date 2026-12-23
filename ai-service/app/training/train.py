"""
Model Training & Evaluation Pipeline for CampusSync AI.

Trains and evaluates:
1. Attendance Shortage Classifier (LogisticRegression, RandomForest, GradientBoosting)
2. Future Attendance Regressors (7d, 30d, End-of-Semester: LinearRegression, RandomForest, GradientBoosting)
3. Anomaly / Habitual Late Detector (IsolationForest)
4. Campus AI Assistant Intent Classifier (TF-IDF + LogisticRegression)

Uses chronological semester split (Semester 1 -> train/val, Semester 2 -> test on unseen records)
to prevent data leakage.
"""

import json
import os
from datetime import datetime, timezone
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    IsolationForest,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    root_mean_squared_error,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from app.training.synthetic_data import generate_synthetic_attendance_dataset

FEATURE_COLUMNS = [
    "current_attendance_pct",
    "total_conducted",
    "total_attended",
    "total_absent",
    "recent_7d_pct",
    "recent_14d_pct",
    "recent_30d_pct",
    "attendance_trend_delta",
    "late_arrivals",
    "approved_leave_days",
    "consecutive_absences",
    "remaining_periods",
]

INTENT_TRAINING_SAMPLES = [
    ("What is my current attendance?", "CURRENT_ATTENDANCE"),
    ("Show my attendance percentage", "CURRENT_ATTENDANCE"),
    ("How is my overall attendance?", "CURRENT_ATTENDANCE"),
    ("Ennoda attendance evlo iruku?", "CURRENT_ATTENDANCE"),
    ("En attendance percentage sollunga", "CURRENT_ATTENDANCE"),
    ("What is my child's attendance today?", "CHILD_ATTENDANCE"),
    ("What is my child's attendance?", "CHILD_ATTENDANCE"),
    ("En paiyanoda attendance evlo?", "CHILD_ATTENDANCE"),
    ("Did my child arrive late today?", "CHILD_LATE_TODAY"),
    ("Inikki en child late ah vanthangala?", "CHILD_LATE_TODAY"),
    ("When did my child enter campus?", "CHILD_GATE_ENTRY"),
    ("En child eppo campus ulla vanthanga?", "CHILD_GATE_ENTRY"),
    ("Does my child have pending leave?", "CHILD_LEAVE_STATUS"),
    ("Child leave approve aacha?", "CHILD_LEAVE_STATUS"),
    ("Which subject needs improvement for my child?", "LOWEST_SUBJECT"),
    ("How many classes can I miss?", "CAN_MISS_CLASSES"),
    ("Can I skip any classes and stay above 75%?", "CAN_MISS_CLASSES"),
    ("Naan evlo class bunk pannalam?", "CAN_MISS_CLASSES"),
    ("Innum ethana class leave podalam?", "CAN_MISS_CLASSES"),
    ("How many classes should I attend to reach 75%?", "RECOVERY_CLASSES"),
    ("How many periods do I need to attend to recover?", "RECOVERY_CLASSES"),
    ("75% vara evlo class attend pannanum?", "RECOVERY_CLASSES"),
    ("Attendance recover panna ethana period venum?", "RECOVERY_CLASSES"),
    ("Which subject has the lowest attendance?", "LOWEST_SUBJECT"),
    ("Show my subject wise attendance", "LOWEST_SUBJECT"),
    ("Endha subject la attendance kammiya iruku?", "LOWEST_SUBJECT"),
    ("How many times was I late this month?", "LATE_COUNT"),
    ("Show my late entry history", "LATE_COUNT"),
    ("Indha masam ethana thadava late ah vanthen?", "LATE_COUNT"),
    ("What is my leave application status?", "LEAVE_STATUS"),
    ("What is my leave status?", "LEAVE_STATUS"),
    ("Is my leave approved?", "LEAVE_STATUS"),
    ("En leave approve aacha?", "LEAVE_STATUS"),
    ("What is my attendance prediction?", "ATTENDANCE_PREDICTION"),
    ("Semester mudiyumbothu attendance evlo varum?", "ATTENDANCE_PREDICTION"),
    ("What are my classes today?", "TODAY_TIMETABLE"),
    ("Show today's timetable", "TODAY_TIMETABLE"),
    ("Inikki enna class iruku?", "TODAY_TIMETABLE"),
    ("Show students below 75% in my assigned class", "LOW_ATTENDANCE_STUDENTS"),
    ("Show students below 75%", "LOW_ATTENDANCE_STUDENTS"),
    ("Show students requiring attendance review", "LOW_ATTENDANCE_STUDENTS"),
    ("75% kkeela irukura students kaaminga", "LOW_ATTENDANCE_STUDENTS"),
    ("Show today's absentees", "TODAY_ABSENTEES"),
    ("How many students are absent today?", "TODAY_ABSENTEES"),
    ("Inikki ethana per absent?", "TODAY_ABSENTEES"),
    ("Show repeated late arrivals", "REPEATED_LATE_ARRIVALS"),
    ("Adikkadi late ah varavanga list", "REPEATED_LATE_ARRIVALS"),
    ("Show pending leave applications", "PENDING_LEAVES"),
    ("Pending leave requests kaaminga", "PENDING_LEAVES"),
    ("Show my pending attendance sessions", "PENDING_SESSIONS"),
    ("Which department has the highest attendance?", "DEPARTMENT_COMPARISON"),
    ("Show department attendance", "DEPARTMENT_COMPARISON"),
    ("Which class has the lowest attendance?", "DEPARTMENT_COMPARISON"),
]


def train_all_models(
    dataset_dir: str = "./datasets",
    model_dir: str = "./saved_models",
) -> dict:
    os.makedirs(dataset_dir, exist_ok=True)
    os.makedirs(model_dir, exist_ok=True)

    df = generate_synthetic_attendance_dataset(num_students=1200, output_dir=dataset_dir)

    # Chronological split: Semester 1 for train/val, Semester 2 for unseen test
    sem1 = df[df["semester"] == 1].copy()
    sem2 = df[df["semester"] == 2].copy()

    train_df, val_df = train_test_split(sem1, test_size=0.2, random_state=42, stratify=sem1["shortage_label"])
    test_df = sem2

    X_train, y_train_cls = train_df[FEATURE_COLUMNS], train_df["shortage_label"]
    X_val, y_val_cls = val_df[FEATURE_COLUMNS], val_df["shortage_label"]
    X_test, y_test_cls = test_df[FEATURE_COLUMNS], test_df["shortage_label"]

    # 1. Shortage Risk Classification Comparison
    classifiers = {
        "LogisticRegression": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
        ]),
        "RandomForestClassifier": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("clf", RandomForestClassifier(n_estimators=120, max_depth=8, class_weight="balanced", random_state=42)),
        ]),
        "GradientBoostingClassifier": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("clf", GradientBoostingClassifier(n_estimators=100, max_depth=4, random_state=42)),
        ]),
    }

    cls_results = {}
    best_cls_name = None
    best_cls_f1 = -1.0
    best_cls_pipeline = None

    for name, pipe in classifiers.items():
        pipe.fit(X_train, y_train_cls)
        val_preds = pipe.predict(X_val)
        val_f1 = f1_score(y_val_cls, val_preds)

        test_preds = pipe.predict(X_test)
        test_probs = pipe.predict_proba(X_test)[:, 1]
        metrics = {
            "val_f1": round(float(val_f1), 4),
            "accuracy": round(float(accuracy_score(y_test_cls, test_preds)), 4),
            "precision": round(float(precision_score(y_test_cls, test_preds)), 4),
            "recall": round(float(recall_score(y_test_cls, test_preds)), 4),
            "f1_score": round(float(f1_score(y_test_cls, test_preds)), 4),
            "roc_auc": round(float(roc_auc_score(y_test_cls, test_probs)), 4),
            "confusion_matrix": confusion_matrix(y_test_cls, test_preds).tolist(),
        }
        cls_results[name] = metrics
        if val_f1 > best_cls_f1:
            best_cls_f1 = val_f1
            best_cls_name = name
            best_cls_pipeline = pipe

    joblib.dump(best_cls_pipeline, os.path.join(model_dir, "shortage_classifier.joblib"))

    # Student-disjoint evaluation (unseen students: 80% students train, 20% unseen students test)
    unique_students = df["student_code"].unique()
    train_students, unseen_students = train_test_split(unique_students, test_size=0.2, random_state=42)
    disjoint_train = df[df["student_code"].isin(train_students)]
    disjoint_test = df[df["student_code"].isin(unseen_students)]

    disjoint_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("clf", RandomForestClassifier(n_estimators=120, max_depth=8, class_weight="balanced", random_state=42)),
    ])
    disjoint_pipe.fit(disjoint_train[FEATURE_COLUMNS], disjoint_train["shortage_label"])
    disjoint_preds = disjoint_pipe.predict(disjoint_test[FEATURE_COLUMNS])
    disjoint_probs = disjoint_pipe.predict_proba(disjoint_test[FEATURE_COLUMNS])[:, 1]
    student_disjoint_eval = {
        "train_students": int(len(train_students)),
        "unseen_test_students": int(len(unseen_students)),
        "test_rows": int(len(disjoint_test)),
        "accuracy": round(float(accuracy_score(disjoint_test["shortage_label"], disjoint_preds)), 4),
        "precision": round(float(precision_score(disjoint_test["shortage_label"], disjoint_preds)), 4),
        "recall": round(float(recall_score(disjoint_test["shortage_label"], disjoint_preds)), 4),
        "f1_score": round(float(f1_score(disjoint_test["shortage_label"], disjoint_preds)), 4),
        "roc_auc": round(float(roc_auc_score(disjoint_test["shortage_label"], disjoint_probs)), 4),
    }

    # 2. Future Attendance Regression (7d, 30d, End-of-Semester)
    reg_results = {}
    for target_col, artifact_name in [
        ("future_7d_pct", "future_7d_regressor.joblib"),
        ("future_30d_pct", "future_30d_regressor.joblib"),
        ("end_of_semester_pct", "future_eos_regressor.joblib"),
    ]:
        y_tr, y_va, y_te = train_df[target_col], val_df[target_col], test_df[target_col]
        regressors = {
            "LinearRegression": Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                ("reg", LinearRegression()),
            ]),
            "RandomForestRegressor": Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("reg", RandomForestRegressor(n_estimators=100, max_depth=8, random_state=42)),
            ]),
            "GradientBoostingRegressor": Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("reg", GradientBoostingRegressor(n_estimators=100, max_depth=4, random_state=42)),
            ]),
        }

        best_reg_name = None
        best_reg_mae = float("inf")
        best_reg_pipe = None
        target_metrics = {}

        for name, pipe in regressors.items():
            pipe.fit(X_train, y_tr)
            val_mae = mean_absolute_error(y_va, np.clip(pipe.predict(X_val), 0, 100))
            te_preds = np.clip(pipe.predict(X_test), 0, 100)
            target_metrics[name] = {
                "val_mae": round(float(val_mae), 4),
                "mae": round(float(mean_absolute_error(y_te, te_preds)), 4),
                "rmse": round(float(root_mean_squared_error(y_te, te_preds)), 4),
                "r2": round(float(r2_score(y_te, te_preds)), 4),
            }
            if val_mae < best_reg_mae:
                best_reg_mae = val_mae
                best_reg_name = name
                best_reg_pipe = pipe

        joblib.dump(best_reg_pipe, os.path.join(model_dir, artifact_name))
        reg_results[target_col] = {
            "selected_model": best_reg_name,
            "candidates": target_metrics,
        }

    # 3. Anomaly / Habitual Late Isolation Forest
    anomaly_features = ["late_arrivals", "consecutive_absences", "total_absent"]
    iso_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("iso", IsolationForest(contamination=0.08, random_state=42)),
    ])
    iso_pipeline.fit(train_df[anomaly_features])
    joblib.dump(iso_pipeline, os.path.join(model_dir, "anomaly_detector.joblib"))

    # 4. Assistant Intent Classifier (TF-IDF + LogisticRegression)
    texts = [t for t, _ in INTENT_TRAINING_SAMPLES]
    labels = [l for _, l in INTENT_TRAINING_SAMPLES]
    intent_pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True)),
        ("clf", LogisticRegression(max_iter=500, random_state=42)),
    ])
    intent_pipeline.fit(texts, labels)
    joblib.dump(intent_pipeline, os.path.join(model_dir, "intent_classifier.joblib"))

    model_version = "1.0.0"
    trained_at = datetime.now(timezone.utc).isoformat()

    evaluation_report = {
        "model_version": model_version,
        "trained_at": trained_at,
        "dataset_note": "Evaluated on synthetic multi-semester demonstration data (Semester 2 held-out test set).",
        "dataset_rows": int(len(df)),
        "shortage_classification": {
            "selected_model": best_cls_name,
            "candidates": cls_results,
            "student_disjoint_evaluation": student_disjoint_eval,
        },
        "future_attendance_regression": reg_results,
        "anomaly_detection": {
            "algorithm": "IsolationForest",
            "features": anomaly_features,
            "contamination": 0.08,
        },
        "assistant_intent": {
            "algorithm": "TF-IDF + LogisticRegression",
            "num_intents": len(set(labels)),
            "num_training_examples": len(texts),
            "intent_classes": sorted(list(set(labels))),
        },
    }

    with open(os.path.join(model_dir, "evaluation_report.json"), "w", encoding="utf-8") as f:
        json.dump(evaluation_report, f, indent=2)

    print(f"Training complete. Selected shortage classifier: {best_cls_name}")
    print(f"Evaluation report saved to {os.path.join(model_dir, 'evaluation_report.json')}")
    return evaluation_report


if __name__ == "__main__":
    train_all_models()
