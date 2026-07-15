from typing import List, Dict, Any, Tuple
from datetime import datetime
from sqlalchemy.orm import Session
from app.database import crud
from app.config import settings

def check_ground_transport_limits(
    expenses: List[Dict[str, Any]], 
    start_date_str: str, 
    end_date_str: str, 
    db: Session = None
) -> Tuple[float, float, List[str], List[Dict[str, Any]]]:
    """
    Checks ground transport expenses against the daily limit.
    POL-PD-03: Maximum $50/day for ground transport. Excess amounts are deducted.
    
    Returns:
        total_ground_approved: Total approved ground transport amount
        total_ground_deducted: Total deducted ground transport amount
        policy_refs: Policy rules violated/applicable
        itemized_results: Breakdown of ground transport checks
    """
    # 1. Calculate trip days
    try:
        start_date = datetime.strptime(start_date_str, "%Y-%m-%d")
        end_date = datetime.strptime(end_date_str, "%Y-%m-%d")
        days = (end_date - start_date).days + 1
        if days <= 0:
            days = 1
    except Exception:
        days = 1
        
    # 2. Load daily limit
    limit_per_day = settings.GROUND_TRANSPORT_DAILY_LIMIT
    if db:
        try:
            limit_per_day = float(crud.get_policy_setting_value(db, "GROUND_TRANSPORT_DAILY_LIMIT", str(limit_per_day)))
        except ValueError:
            pass
            
    total_ground_cap = days * limit_per_day
    
    # 3. Sum up ground transport expenses
    ground_expenses = [item for item in expenses if item.get("category", "").lower() in ["ground", "ground_transport", "taxi", "rideshare"]]
    total_claimed_ground = sum(item.get("amount", 0.0) for item in ground_expenses)
    
    total_ground_approved = 0.0
    total_ground_deducted = 0.0
    policy_refs = []
    itemized_results = []
    
    if ground_expenses:
        policy_refs.append("POL-PD-03")
        if total_claimed_ground > total_ground_cap:
            total_ground_approved = total_ground_cap
            total_ground_deducted = total_claimed_ground - total_ground_cap
            itemized_results.append({
                "category": "ground_transport",
                "total_claimed": total_claimed_ground,
                "days": days,
                "cap_per_day": limit_per_day,
                "total_cap": total_ground_cap,
                "approved": total_ground_approved,
                "deducted": total_ground_deducted,
                "status": "PARTIAL",
                "explanation": f"Claimed ground transport ${total_claimed_ground:.2f} exceeds cap of ${total_ground_cap:.2f} for {days} days."
            })
        else:
            total_ground_approved = total_claimed_ground
            total_ground_deducted = 0.0
            itemized_results.append({
                "category": "ground_transport",
                "total_claimed": total_claimed_ground,
                "days": days,
                "cap_per_day": limit_per_day,
                "total_cap": total_ground_cap,
                "approved": total_ground_approved,
                "deducted": total_ground_deducted,
                "status": "COMPLIANT",
                "explanation": f"Claimed ground transport ${total_claimed_ground:.2f} is within cap of ${total_ground_cap:.2f}."
            })
            
    return total_ground_approved, total_ground_deducted, policy_refs, itemized_results
