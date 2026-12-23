# AI Model Verification Report — CampusSync AI

## Pipeline & Data Leakage Prevention
- **Dataset:** `ai-service/app/training/synthetic_data.py` generates 2,400 synthetic demonstration rows (`SYNTHETIC_DEMONSTRATION_DATA`) across 1,200 distinct synthetic students × 2 semesters.
- **No Personal/Demographic Inputs:** Only numerical attendance, lateness, and leave features are used.
- **Chronological Split:** Semester 1 is split 80/20 (train/val), and Semester 2 is held out as an unseen test set.

## Observed Evaluation Results (`ai-service/saved_models/evaluation_report.json`)
- **Shortage Classification (`RandomForestClassifier` selected):**
  - Validation F1: `0.8553`
  - Test Accuracy: `0.8892`, Precision: `0.7954`, Recall: `0.8872`, F1: `0.8388`, ROC-AUC: `0.9620`
- **Future Attendance Regression:**
  - 7-Day (`RandomForestRegressor`): Test MAE `1.4513`, RMSE `1.8481`, R² `0.9777`
  - 30-Day (`LinearRegression`): Test MAE `2.0956`, RMSE `2.7003`, R² `0.9498`
  - End-of-Semester (`RandomForestRegressor`): Test MAE `2.3677`, RMSE `3.0765`, R² `0.9340`
- **Anomaly Detection:** `IsolationForest` (`contamination=0.08`)
- **Assistant Intent Classifier:** `TF-IDF + LogisticRegression` covering **18 distinct intent classes** and **34 training queries** across Student, Parent, Faculty/Advisor, and Admin/HOD intents.

## Live Integration
- Verified live Node.js (`:5000`) → Python FastAPI (`:8000`) communication (`/api/v1/ai/status` returned `available: true`; `/api/v1/ai/assistant` returned `Your current overall attendance is 95% (19/20 periods). The required minimum is 75%.`).
