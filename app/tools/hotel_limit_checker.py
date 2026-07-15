from typing import List, Dict, Any, Tuple
from datetime import datetime
from sqlalchemy.orm import Session
from app.database import crud
from app.config import settings

def check_hotel_limits(
    expenses: List[Dict[str, Any]], 
    start_date_str: str, 
    end_date_str: str, 
    db: Session = None
) -> Tuple[float, float, List[str], List[Dict[str, Any]]]:
    """
    Checks lodging expenses against the nightly limit.
    POL-PD-02: Maximum $200/night for lodging. Excess amounts are deducted.
    
    Returns:
        total_hotel_approved: Total approved hotel amount
        total_hotel_deducted: Total deducted hotel amount
        policy_refs: Policy rules violated/applicable
        itemized_results: Breakdown of hotel checks
    """
    # 1. Calculate trip nights
    try:
        start_date = datetime.strptime(start_date_str, "%Y-%m-%d")
        end_date = datetime.strptime(end_date_str, "%Y-%m-%d")
        nights = (end_date - start_date).days
        if nights <= 0:
            nights = 0
    except Exception:
        nights = 0
        
    # 2. Load nightly limit
    limit_per_night = settings.LODGING_NIGHTLY_LIMIT
    if db:
        try:
            limit_per_night = float(crud.get_policy_setting_value(db, "LODGING_NIGHTLY_LIMIT", str(limit_per_night)))
        except ValueError:
            pass
            
    total_hotel_cap = nights * limit_per_night
    
    # 3. Sum up lodging expenses
    lodging_expenses = [item for item in expenses if item.get("category", "").lower() == "lodging"]
    total_claimed_lodging = sum(item.get("amount", 0.0) for item in lodging_expenses)
    
    total_hotel_approved = 0.0
    total_hotel_deducted = 0.0
    policy_refs = []
    itemized_results = []
    
    if lodging_expenses:
        policy_refs.append("POL-PD-02")
        
        if nights == 0 and total_claimed_lodging > 0:
            total_hotel_approved = 0.0
            total_hotel_deducted = total_claimed_lodging
            itemized_results.append({
                "category": "lodging",
                "total_claimed": total_claimed_lodging,
                "nights": 0,
                "cap_per_night": limit_per_night,
                "total_cap": 0.0,
                "approved": 0.0,
                "deducted": total_claimed_lodging,
                "status": "REJECTED",
                "explanation": "Claimed lodging for a 0-night trip is not allowed under policy."
            })
        elif total_claimed_lodging > total_hotel_cap:
            total_hotel_approved = total_hotel_cap
            total_hotel_deducted = total_claimed_lodging - total_hotel_cap
            itemized_results.append({
                "category": "lodging",
                "total_claimed": total_claimed_lodging,
                "nights": nights,
                "cap_per_night": limit_per_night,
                "total_cap": total_hotel_cap,
                "approved": total_hotel_approved,
                "deducted": total_hotel_deducted,
                "status": "PARTIAL",
                "explanation": f"Claimed lodging ${total_claimed_lodging:.2f} exceeds cap of ${total_hotel_cap:.2f} for {nights} nights."
            })
        else:
            total_hotel_approved = total_claimed_lodging
            total_hotel_deducted = 0.0
            itemized_results.append({
                "category": "lodging",
                "total_claimed": total_claimed_lodging,
                "nights": nights,
                "cap_per_night": limit_per_night,
                "total_cap": total_hotel_cap,
                "approved": total_hotel_approved,
                "deducted": total_hotel_deducted,
                "status": "COMPLIANT",
                "explanation": f"Claimed lodging ${total_claimed_lodging:.2f} is within cap of ${total_hotel_cap:.2f}."
            })
            
    return total_hotel_approved, total_hotel_deducted, policy_refs, itemized_results
