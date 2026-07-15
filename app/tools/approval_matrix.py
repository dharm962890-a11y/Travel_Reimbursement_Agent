from typing import Tuple, List
from sqlalchemy.orm import Session
from app.database import crud
from app.config import settings

def evaluate_approval_tier(approved_amount: float, db: Session = None) -> Tuple[str, List[str], str]:
    """
    Evaluates which approval tier applies based on approved amount.
    POL-APR-01: Auto-approve tier <= $500.
    POL-APR-02: Manager tier > $500 and <= $2000 (approvable by agent if fully compliant).
    POL-APR-03: Director tier > $2000. Exceeds auto-approval authority, routes to Manual Review.
    
    Returns:
        tier_name: "AUTO", "MANAGER", or "DIRECTOR_MANUAL"
        policy_refs: Policy rules applicable
        explanation: Rationale string
    """
    auto_limit = settings.AUTO_APPROVE_LIMIT
    manager_limit = settings.MANAGER_APPROVE_LIMIT
    
    if db:
        try:
            auto_limit = float(crud.get_policy_setting_value(db, "AUTO_APPROVE_LIMIT", str(auto_limit)))
            manager_limit = float(crud.get_policy_setting_value(db, "MANAGER_APPROVE_LIMIT", str(manager_limit)))
        except ValueError:
            pass
            
    policy_refs = []
    
    if approved_amount <= auto_limit:
        tier_name = "AUTO"
        policy_refs.append("POL-APR-01")
        explanation = f"Approved amount ${approved_amount:.2f} is within the Auto-Approve tier (<= ${auto_limit:.2f})."
    elif approved_amount <= manager_limit:
        tier_name = "MANAGER"
        policy_refs.append("POL-APR-02")
        explanation = f"Approved amount ${approved_amount:.2f} is within the Manager Approval tier (${auto_limit:.2f} to ${manager_limit:.2f})."
    else:
        tier_name = "DIRECTOR_MANUAL"
        policy_refs.append("POL-APR-03")
        explanation = f"Approved amount ${approved_amount:.2f} exceeds Manager Approval threshold (${manager_limit:.2f}). Must be routed to Manual Review for Director sign-off."
        
    return tier_name, policy_refs, explanation
