from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class StudentFeatureInput(BaseModel):
    student_id: str
    current_attendance_pct: float = Field(..., ge=0, le=100)
    total_conducted: int = Field(..., ge=0)
    total_attended: float = Field(..., ge=0)
    total_absent: int = Field(0, ge=0)
    recent_7d_pct: Optional[float] = Field(None, ge=0, le=100)
    recent_14d_pct: Optional[float] = Field(None, ge=0, le=100)
    recent_30d_pct: Optional[float] = Field(None, ge=0, le=100)
    previous_semester_pct: Optional[float] = Field(None, ge=0, le=100)
    late_arrivals: int = Field(0, ge=0)
    approved_leave_days: float = Field(0, ge=0)
    consecutive_absences: int = Field(0, ge=0)
    remaining_periods: int = Field(30, ge=0)
    required_pct: float = Field(75.0, ge=0, le=100)
    lowest_subject: Optional[str] = None


class LateArrivalAnalysisInput(BaseModel):
    student_id: str
    late_durations: List[int] = Field(default_factory=list)
    weekdays: List[str] = Field(default_factory=list)
    reasons: List[str] = Field(default_factory=list)
    weeks_observed: int = Field(4, ge=1)


class AbsencePatternInput(BaseModel):
    student_id: str
    weekday_absences: Dict[str, int] = Field(default_factory=dict)
    consecutive_absences: int = 0
    recent_30d_pct: float = 0.0
    previous_semester_pct: Optional[float] = None
    subject_percentages: Dict[str, float] = Field(default_factory=dict)


class AnomalyCheckInput(BaseModel):
    student_id: str
    duplicate_attempts: int = 0
    invalid_qr_scans: int = 0
    attendance_during_leave_count: int = 0
    gate_attendance_conflicts: int = 0
    correction_count_30d: int = 0
    outside_window_submissions: int = 0


class LeavePatternInput(BaseModel):
    student_id: str
    total_leaves: int = 0
    total_leave_days: float = 0.0
    holiday_adjacent_count: int = 0
    attendance_before_leave: Optional[float] = None
    attendance_after_leave: Optional[float] = None


class AssistantQueryInput(BaseModel):
    query: str = Field(..., min_length=1)
    role: str = "STUDENT"
    context: Dict[str, Any] = Field(default_factory=dict)
