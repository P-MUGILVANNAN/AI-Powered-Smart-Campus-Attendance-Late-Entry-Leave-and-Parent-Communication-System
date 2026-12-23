import json
import math
import os
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List
import joblib
import numpy as np
import pandas as pd

from app.schemas.models import (
    AbsencePatternInput,
    AnomalyCheckInput,
    AssistantQueryInput,
    LateArrivalAnalysisInput,
    LeavePatternInput,
    StudentFeatureInput,
)
from app.training.train import FEATURE_COLUMNS


class MLService:
    def __init__(self, model_dir: str = "./saved_models"):
        self.model_dir = model_dir
        self.shortage_model = None
        self.reg_7d = None
        self.reg_30d = None
        self.reg_eos = None
        self.anomaly_model = None
        self.intent_model = None
        self.evaluation_report: Dict[str, Any] = {}
        self.load_models()

    def load_models(self) -> None:
        def _load(filename: str):
            path = os.path.join(self.model_dir, filename)
            return joblib.load(path) if os.path.exists(path) else None

        self.shortage_model = _load("shortage_classifier.joblib")
        self.reg_7d = _load("future_7d_regressor.joblib")
        self.reg_30d = _load("future_30d_regressor.joblib")
        self.reg_eos = _load("future_eos_regressor.joblib")
        self.anomaly_model = _load("anomaly_detector.joblib")
        self.intent_model = _load("intent_classifier.joblib")

        report_path = os.path.join(self.model_dir, "evaluation_report.json")
        if os.path.exists(report_path):
            with open(report_path, "r", encoding="utf-8") as f:
                self.evaluation_report = json.load(f)

    def models_ready(self) -> bool:
        return all(
            m is not None
            for m in [
                self.shortage_model,
                self.reg_7d,
                self.reg_30d,
                self.reg_eos,
                self.anomaly_model,
                self.intent_model,
            ]
        )

    def _build_feature_df(self, data: StudentFeatureInput) -> pd.DataFrame:
        r7 = data.recent_7d_pct if data.recent_7d_pct is not None else data.current_attendance_pct
        r14 = data.recent_14d_pct if data.recent_14d_pct is not None else data.current_attendance_pct
        r30 = data.recent_30d_pct if data.recent_30d_pct is not None else data.current_attendance_pct
        trend_delta = r30 - data.current_attendance_pct

        row = {
            "current_attendance_pct": data.current_attendance_pct,
            "total_conducted": data.total_conducted,
            "total_attended": data.total_attended,
            "total_absent": data.total_absent,
            "recent_7d_pct": r7,
            "recent_14d_pct": r14,
            "recent_30d_pct": r30,
            "attendance_trend_delta": trend_delta,
            "late_arrivals": data.late_arrivals,
            "approved_leave_days": data.approved_leave_days,
            "consecutive_absences": data.consecutive_absences,
            "remaining_periods": data.remaining_periods,
        }
        return pd.DataFrame([row], columns=FEATURE_COLUMNS)

    def predict_attendance_risk(self, data: StudentFeatureInput) -> Dict[str, Any]:
        if data.total_conducted < 5:
            return {
                "insufficient_data": True,
                "risk_category": "Insufficient Data",
                "shortage_probability": 0.0,
                "contributing_factors": [],
                "recommended_actions": ["Continue recording attendance to enable ML risk prediction."],
                "model_version": self.evaluation_report.get("model_version", "1.0.0"),
            }

        X = self._build_feature_df(data)
        prob = float(self.shortage_model.predict_proba(X)[0][1])

        if prob >= 0.75:
            category = "Critical Risk"
        elif prob >= 0.50:
            category = "High Risk"
        elif prob >= 0.25:
            category = "Moderate Risk"
        else:
            category = "Low Risk"

        factors = []
        if data.current_attendance_pct < data.required_pct:
            factors.append({
                "factor": "Below Required Attendance",
                "impact": "High",
                "value": f"{data.current_attendance_pct:.1f}% vs {data.required_pct:.1f}%",
            })
        if data.consecutive_absences >= 2:
            factors.append({
                "factor": "Consecutive Absences",
                "impact": "Medium",
                "value": data.consecutive_absences,
            })
        if data.late_arrivals >= 3:
            factors.append({
                "factor": "Frequent Late Arrivals",
                "impact": "Medium",
                "value": data.late_arrivals,
            })

        actions = []
        if data.current_attendance_pct < data.required_pct and data.total_conducted > 0:
            target = data.required_pct / 100.0
            if target < 1.0:
                needed = max(0, math.ceil((target * data.total_conducted - data.total_attended) / (1 - target)))
                actions.append(f"Attend the next {needed} consecutive eligible periods to reach {data.required_pct:.0f}%.")
        if data.late_arrivals >= 3:
            actions.append("Arrive before grace period to prevent late arrival escalations.")
        if not actions:
            actions.append("Maintain consistent attendance to stay safely above institutional threshold.")

        return {
            "insufficient_data": False,
            "risk_category": category,
            "shortage_probability": round(prob, 4),
            "contributing_factors": factors,
            "recommended_actions": actions,
            "model_version": self.evaluation_report.get("model_version", "1.0.0"),
        }

    def predict_future_attendance(self, data: StudentFeatureInput) -> Dict[str, Any]:
        if data.total_conducted < 5:
            return {
                "insufficient_data": True,
                "current_attendance": data.current_attendance_pct,
                "predicted_7_days": data.current_attendance_pct,
                "predicted_30_days": data.current_attendance_pct,
                "predicted_end_of_semester": data.current_attendance_pct,
                "trend": "STABLE",
                "expected_shortage": data.current_attendance_pct < data.required_pct,
                "uncertainty_margin": 0.0,
                "model_version": self.evaluation_report.get("model_version", "1.0.0"),
            }

        X = self._build_feature_df(data)
        p7 = float(np.clip(self.reg_7d.predict(X)[0], 0.0, 100.0))
        p30 = float(np.clip(self.reg_30d.predict(X)[0], 0.0, 100.0))
        peos = float(np.clip(self.reg_eos.predict(X)[0], 0.0, 100.0))

        delta = peos - data.current_attendance_pct
        trend = "IMPROVING" if delta > 1.5 else ("DECLINING" if delta < -1.5 else "STABLE")

        return {
            "insufficient_data": False,
            "current_attendance": round(data.current_attendance_pct, 2),
            "predicted_7_days": round(p7, 2),
            "predicted_30_days": round(p30, 2),
            "predicted_end_of_semester": round(peos, 2),
            "trend": trend,
            "expected_shortage": peos < data.required_pct,
            "uncertainty_margin": 3.5,
            "model_version": self.evaluation_report.get("model_version", "1.0.0"),
        }

    def analyze_late_arrivals(self, data: LateArrivalAnalysisInput) -> Dict[str, Any]:
        total_late = len(data.late_durations)
        if total_late == 0:
            return {
                "habitual_late_flag": False,
                "total_late_entries": 0,
                "average_delay_minutes": 0.0,
                "max_delay_minutes": 0,
                "late_per_week": 0.0,
                "most_frequent_weekday": None,
                "trend": "NONE",
                "recommended_action": "No late arrivals recorded.",
            }

        avg_delay = sum(data.late_durations) / total_late
        max_delay = max(data.late_durations)
        late_per_week = total_late / data.weeks_observed
        most_freq_day = Counter(data.weekdays).most_common(1)[0][0] if data.weekdays else None

        mid = total_late // 2
        trend = "STABLE"
        if total_late >= 4:
            first_half = sum(data.late_durations[:mid]) / max(1, mid)
            second_half = sum(data.late_durations[mid:]) / max(1, total_late - mid)
            if second_half > first_half + 3:
                trend = "INCREASING"
            elif second_half < first_half - 3:
                trend = "DECREASING"

        habitual = total_late >= 3 or late_per_week >= 1.0
        return {
            "habitual_late_flag": habitual,
            "total_late_entries": total_late,
            "average_delay_minutes": round(avg_delay, 2),
            "max_delay_minutes": max_delay,
            "late_per_week": round(late_per_week, 2),
            "most_frequent_weekday": most_freq_day,
            "trend": trend,
            "recommended_action": (
                "Schedule class advisor check-in regarding morning commute."
                if habitual
                else "Monitor arrival punctuality."
            ),
        }

    def analyze_absence_patterns(self, data: AbsencePatternInput) -> Dict[str, Any]:
        findings: List[Dict[str, Any]] = []
        if data.weekday_absences.get("MON", 0) >= 3:
            findings.append({
                "pattern": "Repeated Monday Absences",
                "evidence": f"{data.weekday_absences['MON']} Monday absences recorded.",
            })
        if data.weekday_absences.get("FRI", 0) >= 3:
            findings.append({
                "pattern": "Repeated Friday Absences",
                "evidence": f"{data.weekday_absences['FRI']} Friday absences recorded.",
            })
        if data.consecutive_absences >= 3:
            findings.append({
                "pattern": "Consecutive Absences",
                "evidence": f"{data.consecutive_absences} consecutive periods missed.",
            })
        if data.previous_semester_pct is not None and (data.previous_semester_pct - data.recent_30d_pct) >= 10:
            findings.append({
                "pattern": "Sudden Attendance Decline",
                "evidence": f"Dropped from {data.previous_semester_pct:.1f}% to {data.recent_30d_pct:.1f}%.",
            })
        low_subjects = [s for s, pct in data.subject_percentages.items() if pct < 75.0]
        if low_subjects:
            findings.append({
                "pattern": "Subject-Specific Shortage",
                "evidence": f"Below 75% in: {', '.join(low_subjects)}.",
            })

        return {"student_id": data.student_id, "findings": findings}

    def analyze_anomalies(self, data: AnomalyCheckInput) -> Dict[str, Any]:
        flags = []
        if data.duplicate_attempts > 0:
            flags.append({"type": "DUPLICATE_SUBMISSION", "count": data.duplicate_attempts})
        if data.invalid_qr_scans >= 3:
            flags.append({"type": "REPEATED_INVALID_QR", "count": data.invalid_qr_scans})
        if data.attendance_during_leave_count > 0:
            flags.append({"type": "ATTENDANCE_DURING_LEAVE", "count": data.attendance_during_leave_count})
        if data.gate_attendance_conflicts > 0:
            flags.append({"type": "GATE_ATTENDANCE_CONFLICT", "count": data.gate_attendance_conflicts})
        if data.correction_count_30d >= 4:
            flags.append({"type": "FREQUENT_CORRECTIONS", "count": data.correction_count_30d})

        return {
            "student_id": data.student_id,
            "requires_human_review": len(flags) > 0,
            "flags": flags,
            "note": "Flagged for authorized human review only. No automated disciplinary action applied.",
        }

    def analyze_leave_patterns(self, data: LeavePatternInput) -> Dict[str, Any]:
        insights = []
        if data.holiday_adjacent_count >= 2:
            insights.append(f"{data.holiday_adjacent_count} leave requests adjacent to holidays.")
        if (
            data.attendance_before_leave is not None
            and data.attendance_after_leave is not None
            and (data.attendance_after_leave - data.attendance_before_leave) < -5
        ):
            insights.append("Attendance declined following recent leave period.")
        return {
            "student_id": data.student_id,
            "total_leaves": data.total_leaves,
            "total_leave_days": data.total_leave_days,
            "descriptive_insights": insights,
        }

    def generate_recommendations(self, data: StudentFeatureInput) -> Dict[str, Any]:
        recs = []
        now_iso = datetime.now(timezone.utc).isoformat()
        if data.current_attendance_pct < data.required_pct and data.total_conducted > 0:
            target = data.required_pct / 100.0
            needed = (
                max(0, math.ceil((target * data.total_conducted - data.total_attended) / (1 - target)))
                if target < 1.0
                else -1
            )
            recs.append({
                "problem": f"Current attendance ({data.current_attendance_pct:.1f}%) is below {data.required_pct:.0f}%.",
                "supporting_stats": {
                    "current_pct": data.current_attendance_pct,
                    "required_pct": data.required_pct,
                },
                "recommended_action": f"Attend the next {needed} eligible periods without absence to reach {data.required_pct:.0f}%.",
                "expected_improvement": f"Restores attendance to >= {data.required_pct:.0f}%.",
                "priority": "HIGH" if data.current_attendance_pct >= 65 else "CRITICAL",
                "generated_date": now_iso,
            })

        if data.lowest_subject:
            recs.append({
                "problem": f"{data.lowest_subject} has your lowest subject attendance.",
                "supporting_stats": {"subject": data.lowest_subject},
                "recommended_action": f"Prioritize attending upcoming {data.lowest_subject} classes.",
                "expected_improvement": "Prevents subject-wise attendance shortage.",
                "priority": "MEDIUM",
                "generated_date": now_iso,
            })

        if data.late_arrivals >= 3:
            recs.append({
                "problem": f"You have arrived late {data.late_arrivals} times.",
                "supporting_stats": {"late_arrivals": data.late_arrivals},
                "recommended_action": "Plan morning arrival 15 minutes earlier to avoid escalation.",
                "expected_improvement": "Avoids Advisor/HOD late arrival review.",
                "priority": "MEDIUM",
                "generated_date": now_iso,
            })

        if not recs:
            recs.append({
                "problem": "Attendance is currently on track.",
                "supporting_stats": {"current_pct": data.current_attendance_pct},
                "recommended_action": "Continue regular class attendance.",
                "expected_improvement": "Maintains strong academic standing.",
                "priority": "LOW",
                "generated_date": now_iso,
            })

        return {"recommendations": recs}

    def handle_assistant_intent(self, payload: AssistantQueryInput) -> Dict[str, Any]:
        probs = self.intent_model.predict_proba([payload.query])[0]
        classes = self.intent_model.classes_
        best_idx = int(np.argmax(probs))
        intent = str(classes[best_idx])
        confidence = round(float(probs[best_idx]), 3)

        if confidence < 0.14:
            return {
                "intent": "UNKNOWN_FALLBACK",
                "confidence": confidence,
                "answer": (
                    "I am not sure I understood that question. You can ask about your current attendance, "
                    "recovery periods needed, missable classes, lowest subject, late arrivals, leave status, or today's timetable."
                ),
            }

        ctx = payload.context or {}
        summary = ctx.get("studentSummary", {})
        overall = summary.get("overall", {})
        recovery = overall.get("recovery", {})
        pct = overall.get("percentage")

        if intent == "CURRENT_ATTENDANCE":
            if pct is None:
                answer = "No finalized attendance sessions are recorded yet."
            else:
                answer = (
                    f"Your current overall attendance is {pct}% "
                    f"({overall.get('totalAttended', 0)}/{overall.get('totalConducted', 0)} periods). "
                    f"The required minimum is {overall.get('requiredPercentage', 75)}%."
                )
        elif intent == "CHILD_ATTENDANCE":
            child_name = ctx.get("childName", "your child")
            if pct is None:
                answer = f"No finalized attendance sessions are available for {child_name} yet."
            else:
                answer = f"{child_name}'s current overall attendance is {pct}% ({overall.get('totalAttended', 0)}/{overall.get('totalConducted', 0)} periods)."
        elif intent == "CAN_MISS_CLASSES":
            can_miss = recovery.get("maxCanMissPeriods", 0)
            if pct is None:
                answer = "Attendance data is not yet available to calculate missable periods."
            elif recovery.get("isBelowTarget"):
                answer = f"Your attendance ({pct}%) is already below {overall.get('requiredPercentage', 75)}%, so you cannot miss any classes right now."
            else:
                answer = f"You can miss up to {can_miss} upcoming eligible periods while staying at or above {overall.get('requiredPercentage', 75)}%."
        elif intent == "RECOVERY_CLASSES":
            needed = recovery.get("requiredConsecutivePeriods", 0)
            if pct is None:
                answer = "Attendance data is not yet available to calculate recovery periods."
            elif not recovery.get("isBelowTarget"):
                answer = f"You are already above the target ({pct}% >= {overall.get('requiredPercentage', 75)}%)."
            else:
                answer = f"You need to attend the next {needed} consecutive eligible periods to reach {overall.get('requiredPercentage', 75)}%."
        elif intent == "LOWEST_SUBJECT":
            subjects = summary.get("subjectWise", [])
            if not subjects:
                answer = "No subject-wise attendance records are available yet."
            else:
                valid = [s for s in subjects if s.get("recovery", {}).get("currentPercentage") is not None]
                if not valid:
                    answer = "No finalized subject periods have been conducted yet."
                else:
                    lowest = min(valid, key=lambda s: s["recovery"]["currentPercentage"])
                    answer = f"Your lowest attendance is in {lowest['subjectName']} ({lowest['subjectCode']}) at {lowest['recovery']['currentPercentage']}%."
        elif intent == "LATE_COUNT":
            late_count = ctx.get("lateCount", 0)
            answer = f"You have {late_count} recorded late entry/entries."
        elif intent == "LEAVE_STATUS":
            pending = ctx.get("pendingLeaves", 0)
            answer = f"You currently have {pending} pending leave application(s). Check the Leave Management page for full details."
        elif intent == "ATTENDANCE_PREDICTION":
            pred = ctx.get("latestPrediction")
            if pred:
                answer = f"Your predicted end-of-semester attendance is {pred.get('predictedEndOfSemester')}% (trend: {pred.get('trend')})."
            else:
                answer = "No ML attendance prediction has been generated yet. Visit AI Analytics to run one."
        elif intent == "TODAY_TIMETABLE":
            classes = ctx.get("todayClasses", [])
            if not classes:
                answer = "You have no scheduled classes for today."
            else:
                items = ", ".join([f"P{c['periodNumber']}: {c['subject']}" for c in classes])
                answer = f"Today's classes: {items}."
        elif intent == "CHILD_LATE_TODAY":
            answer = f"{ctx.get('childName', 'Your child')} has {ctx.get('childLateToday', 0)} late arrival(s) today."
        elif intent == "CHILD_GATE_ENTRY":
            entry = ctx.get("childLatestGateEntry")
            answer = f"{ctx.get('childName', 'Your child')} last entered campus at {entry}." if entry else "No campus gate entry recorded today."
        elif intent == "CHILD_LEAVE_STATUS":
            answer = f"{ctx.get('childName', 'Your child')} has {ctx.get('pendingLeaves', 0)} pending leave application(s)."
        elif intent == "LOW_ATTENDANCE_STUDENTS":
            cnt = ctx.get("lowAttendanceCount")
            answer = f"There are {cnt} student(s) currently below 75% attendance." if cnt is not None else "Low-attendance student data is restricted to Faculty, Advisors, HODs, and Admins."
        elif intent == "TODAY_ABSENTEES":
            cnt = ctx.get("todayAbsentCount")
            answer = f"There are {cnt} recorded absent period(s) today." if cnt is not None else "Absentee summary is available for Faculty, Advisors, HODs, and Admins."
        elif intent == "REPEATED_LATE_ARRIVALS":
            cnt = ctx.get("repeatedLateCount")
            answer = f"There are {cnt} student(s) with repeated late arrivals (3+ this month)." if cnt is not None else "Repeated late arrival data is available for Advisors, HODs, and Admins."
        elif intent == "PENDING_LEAVES":
            cnt = ctx.get("pendingLeaveApprovals")
            answer = f"There are {cnt} pending leave application(s) awaiting review." if cnt is not None else "Check the Leave Management page for pending requests."
        elif intent == "PENDING_SESSIONS":
            cnt = ctx.get("pendingSessionsCount")
            answer = f"You have {cnt} unfinalized attendance session(s)." if cnt is not None else "Check the Attendance page for session status."
        elif intent == "DEPARTMENT_COMPARISON":
            depts = ctx.get("departmentComparison", [])
            if depts:
                top = max(depts, key=lambda d: d.get("percentage", 0))
                low = min(depts, key=lambda d: d.get("percentage", 100))
                answer = f"Highest attendance: {top['departmentCode']} ({top['percentage']}%). Lowest: {low['departmentCode']} ({low['percentage']}%)."
            else:
                answer = "Department comparison data is available for HODs and Admins."
        else:
            answer = (
                "I can help with attendance percentages, recovery periods, missable classes, "
                "lowest subject, late arrivals, leave status, today's timetable, and department analytics."
            )

        return {"intent": intent, "confidence": confidence, "answer": answer}
