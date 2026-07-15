from typing import List, Dict, Any, Tuple
from datetime import datetime
from sqlalchemy.orm import Session
from app.database import crud
from app.config import settings

def check_meal_limits(
    expenses: List[Dict[str, Any]], 
    start_date_str: str, 
    end_date_str: str, 
    db: Session = None
) -> Tuple[float, float, List[str], List[Dict[str, Any]]]:
    """
    Checks meal expenses against the daily limit.
    POL-PD-01: Maximum $75/day for meals. Excess amounts are deducted.
    
    Returns:
        total_meal_approved: Total approved meal amount
        total_meal_deducted: Total deducted meal amount
        policy_refs: Policy rules violated/applicable
        itemized_results: Breakdown of meal checks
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
    limit_per_day = settings.MEAL_DAILY_LIMIT
    if db:
        try:
            limit_per_day = float(crud.get_policy_setting_value(db, "MEAL_DAILY_LIMIT", str(limit_per_day)))
        except ValueError:
            pass
            
    total_meal_cap = days * limit_per_day
    
    # 3. Sum up meal expenses
    meal_expenses = [item for item in expenses if item.get("category", "").lower() == "meals"]
    total_claimed_meals = sum(item.get("amount", 0.0) for item in meal_expenses)
    
    total_meal_approved = 0.0
    total_meal_deducted = 0.0
    policy_refs = []
    itemized_results = []
    
    if meal_expenses:
        policy_refs.append("POL-PD-01")
        if total_claimed_meals > total_meal_cap:
            total_meal_approved = total_meal_cap
            total_meal_deducted = total_claimed_meals - total_meal_cap
            
            itemized_results.append({
                "category": "meals",
                "total_claimed": total_claimed_meals,
                "days": days,
                "cap_per_day": limit_per_day,
                "total_cap": total_meal_cap,
                "approved": total_meal_approved,
                "deducted": total_meal_deducted,
                "status": "PARTIAL",
                "explanation": f"Claimed meals ${total_claimed_meals:.2f} exceeds cap of ${total_meal_cap:.2f} for {days} days."
            })
        else:
            total_meal_approved = total_claimed_meals
            total_meal_deducted = 0.0
            itemized_results.append({
                "category": "meals",
                "total_claimed": total_claimed_meals,
                "days": days,
                "cap_per_day": limit_per_day,
                "total_cap": total_meal_cap,
                "approved": total_meal_approved,
                "deducted": total_meal_deducted,
                "status": "COMPLIANT",
                "explanation": f"Claimed meals ${total_claimed_meals:.2f} is within cap of ${total_meal_cap:.2f}."
            })
            
    return total_meal_approved, total_meal_deducted, policy_refs, itemized_results
