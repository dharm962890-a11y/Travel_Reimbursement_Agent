from typing import Tuple, List
from datetime import datetime
from sqlalchemy.orm import Session
from app.database import crud
from app.config import settings

def check_submission_timeliness(
    end_date_str: str, 
    submission_date_str: str, 
    db: Session = None
) -> Tuple[bool, int, List[str], str]:
    """
    Checks if the claim was submitted within the permitted window.
    POL-TIME-01: Claims must be submitted within 30 days of the expense date.
    Late claims are routed to Manual Review.
    
    Returns:
        is_timely: True if submitted within 30 days
        days_late: Number of days late
        policy_refs: Policy rules violated/applicable
        explanation: Summary explanation of the result
    """
    window = settings.SUBMISSION_WINDOW_DAYS
    if db:
        try:
            window = int(crud.get_policy_setting_value(db, "SUBMISSION_WINDOW_DAYS", str(window)))
        except ValueError:
            pass
            
    try:
        end_date = datetime.strptime(end_date_str, "%Y-%m-%d")
        submission_date = datetime.strptime(submission_date_str, "%Y-%m-%d")
        diff_days = (submission_date - end_date).days
    except Exception as e:
        return False, 99, ["POL-TIME-01"], f"Error parsing dates: {e}."
        
    policy_refs = ["POL-TIME-01"]
    
    if diff_days <= window:
        is_timely = True
        days_late = 0
        explanation = f"Submitted {diff_days} days after trip end date, which is within the {window}-day policy limit."
    else:
        is_timely = False
        days_late = diff_days - window
        explanation = f"Submitted {diff_days} days after trip end date. Exceeds the {window}-day policy limit by {days_late} days. Must be routed to Manual Review."
        
    return is_timely, days_late, policy_refs, explanation
