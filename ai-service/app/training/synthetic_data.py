"""
Synthetic Multi-Semester Attendance Dataset Generator (Demonstration Data Only).

Note: All generated records are synthetic demonstration data for development and
academic evaluation. They do not represent real-world institutional outcomes.
No personal or demographic attributes (name, gender, religion, caste, etc.) are used.
"""

import os
import numpy as np
import pandas as pd


def generate_synthetic_attendance_dataset(
    num_students: int = 1200,
    seed: int = 42,
    output_dir: str = "./datasets",
) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    os.makedirs(output_dir, exist_ok=True)

    profiles = [
        "regular",          # High consistent attendance (~88-98%)
        "gradual_decline",  # Starts ~85%, drops over semester
        "improving",        # Starts ~65%, recovers upward
        "frequent_late",    # Moderate attendance, high late arrivals
        "occasional_absent",# ~72-82%, noisy
        "high_risk",        # ~45-68%
    ]
    profile_weights = [0.35, 0.18, 0.15, 0.12, 0.10, 0.10]

    rows = []
    for stu_idx in range(num_students):
        student_code = f"SYN_STU_{stu_idx:04d}"
        profile = rng.choice(profiles, p=profile_weights)

        # Simulate 2 semesters (Sem 1 = historical, Sem 2 = target)
        for semester in [1, 2]:
            base_prob = {
                "regular": rng.uniform(0.86, 0.97),
                "gradual_decline": rng.uniform(0.76, 0.88),
                "improving": rng.uniform(0.62, 0.74),
                "frequent_late": rng.uniform(0.73, 0.85),
                "occasional_absent": rng.uniform(0.70, 0.82),
                "high_risk": rng.uniform(0.45, 0.66),
            }[profile]

            # Mid-semester snapshot (e.g., after 60-90 periods)
            conducted_mid = int(rng.integers(55, 95))
            if profile == "gradual_decline":
                p_early = min(0.98, base_prob + 0.08)
                p_recent = max(0.35, base_prob - 0.15)
            elif profile == "improving":
                p_early = max(0.45, base_prob - 0.08)
                p_recent = min(0.96, base_prob + 0.14)
            else:
                p_early = base_prob
                p_recent = np.clip(base_prob + rng.normal(0, 0.04), 0.30, 0.99)

            attended_early = int(rng.binomial(conducted_mid - 20, p_early))
            attended_recent_30 = int(rng.binomial(20, p_recent))
            total_attended_mid = attended_early + attended_recent_30
            total_absent_mid = conducted_mid - total_attended_mid
            current_pct = round((total_attended_mid / conducted_mid) * 100.0, 2)

            recent_30d_pct = round((attended_recent_30 / 20.0) * 100.0, 2)
            recent_14d_pct = float(np.clip(recent_30d_pct + rng.normal(0, 4.0), 0, 100))
            recent_7d_pct = float(np.clip(recent_14d_pct + rng.normal(0, 5.0), 0, 100))

            late_arrivals = int(
                rng.poisson(7.5 if profile == "frequent_late" else (3.0 if profile == "high_risk" else 1.2))
            )
            approved_leave_days = float(rng.choice([0, 1, 2, 3, 5], p=[0.45, 0.25, 0.15, 0.10, 0.05]))
            consecutive_absences = int(
                rng.integers(2, 6) if profile in ("high_risk", "gradual_decline") else rng.integers(0, 3)
            )
            remaining_periods = int(rng.integers(20, 45))

            # Simulate remaining periods to get ground-truth end-of-semester outcome
            p_end = p_recent
            if profile == "gradual_decline":
                p_end = max(0.30, p_recent - 0.08)
            elif profile == "improving":
                p_end = min(0.97, p_recent + 0.06)

            attended_rem = int(rng.binomial(remaining_periods, np.clip(p_end, 0.1, 0.99)))
            final_conducted = conducted_mid + remaining_periods
            final_attended = total_attended_mid + attended_rem
            end_of_semester_pct = round((final_attended / final_conducted) * 100.0, 2)

            # Future 7-day & 30-day targets
            rem_7d = min(10, remaining_periods)
            att_7d = int(rng.binomial(rem_7d, np.clip(p_end, 0.1, 0.99)))
            future_7d_pct = round(((total_attended_mid + att_7d) / (conducted_mid + rem_7d)) * 100.0, 2)

            rem_30d = min(25, remaining_periods)
            att_30d = int(rng.binomial(rem_30d, np.clip(p_end, 0.1, 0.99)))
            future_30d_pct = round(((total_attended_mid + att_30d) / (conducted_mid + rem_30d)) * 100.0, 2)

            shortage_label = int(end_of_semester_pct < 75.0)

            rows.append(
                {
                    "student_code": student_code,
                    "semester": semester,
                    "data_source": "SYNTHETIC_DEMONSTRATION_DATA",
                    "current_attendance_pct": current_pct,
                    "total_conducted": conducted_mid,
                    "total_attended": total_attended_mid,
                    "total_absent": total_absent_mid,
                    "recent_7d_pct": round(recent_7d_pct, 2),
                    "recent_14d_pct": round(recent_14d_pct, 2),
                    "recent_30d_pct": recent_30d_pct,
                    "attendance_trend_delta": round(recent_30d_pct - current_pct, 2),
                    "late_arrivals": late_arrivals,
                    "approved_leave_days": approved_leave_days,
                    "consecutive_absences": consecutive_absences,
                    "remaining_periods": remaining_periods,
                    "future_7d_pct": future_7d_pct,
                    "future_30d_pct": future_30d_pct,
                    "end_of_semester_pct": end_of_semester_pct,
                    "shortage_label": shortage_label,
                }
            )

    df = pd.DataFrame(rows)
    out_path = os.path.join(output_dir, "synthetic_attendance_dataset.csv")
    df.to_csv(out_path, index=False)
    return df
