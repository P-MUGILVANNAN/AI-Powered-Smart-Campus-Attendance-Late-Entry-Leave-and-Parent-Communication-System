# Final AI Evaluation Report — CampusSync AI

Source: `ai-service/saved_models/evaluation_report.json` (`model_version: 1.0.0`, `dataset_rows: 2,400` synthetic demonstration rows across 1,200 distinct synthetic students × 2 semesters).

## 1. Chronological Evaluation (Semester 1 Train/Val → Held-Out Semester 2 Test)
- **Selected Shortage Classifier:** `RandomForestClassifier` (Val F1 `0.8553`, Test Accuracy `0.8892`, Precision `0.7954`, Recall `0.8872`, F1 `0.8388`, ROC-AUC `0.9620`).
- **7-Day Regression (`RandomForestRegressor`):** Test MAE `1.4513`, RMSE `1.8481`, R² `0.9777`.
- **30-Day Regression (`LinearRegression`):** Test MAE `2.0956`, RMSE `2.7003`, R² `0.9498`.
- **End-of-Semester Regression (`RandomForestRegressor`):** Test MAE `2.3677`, RMSE `3.0765`, R² `0.9340`.

## 2. Student-Disjoint Evaluation (Unseen Students)
- **Split:** `960` train students / `240` unseen test students (`480` test rows).
- **Metrics:** Accuracy `0.9104`, Precision `0.8210`, Recall `0.9048`, F1 `0.8608`, ROC-AUC `0.9648`.

## 3. Intent Classifier Audit
- **Algorithm:** `TF-IDF + LogisticRegression`
- **Distinct Intent Classes:** `18` (`ATTENDANCE_PREDICTION`, `CAN_MISS_CLASSES`, `CHILD_ATTENDANCE`, `CHILD_GATE_ENTRY`, `CHILD_LATE_TODAY`, `CHILD_LEAVE_STATUS`, `CURRENT_ATTENDANCE`, `DEPARTMENT_COMPARISON`, `LATE_COUNT`, `LEAVE_STATUS`, `LOWEST_SUBJECT`, `LOW_ATTENDANCE_STUDENTS`, `PENDING_LEAVES`, `PENDING_SESSIONS`, `RECOVERY_CLASSES`, `REPEATED_LATE_ARRIVALS`, `TODAY_ABSENTEES`, `TODAY_TIMETABLE`)
- **Total Training Examples:** `34`
