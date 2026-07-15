from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.database import models

def detect_duplicates(
    claim_id: str,
    employee_name: str,
    start_date_str: str,
    end_date_str: str,
    expenses: List[Dict[str, Any]],
    db: Session
) -> Tuple[bool, List[str], List[str]]:
    """
    Checks the database to detect potential duplicate claims.
    Flags:
        - Exact overlaps in travel dates for the same employee
        - Identical line items (category, description, amount) on existing claims
        
    Returns:
        is_duplicate: True if high probability duplicate or overlap is found
        duplicate_details: Detailed logs of matches found
        policy_refs: Policy references cited
    """
    if not db:
        return False, [], []
        
    is_duplicate = False
    duplicate_details = []
    policy_refs = []
    
    # Query other claims from same employee
    other_claims = db.query(models.Claim).filter(
        models.Claim.employee_name == employee_name,
        models.Claim.claim_id != claim_id
    ).all()
    
    for o_claim in other_claims:
        # 1. Date overlap check
        if (start_date_str <= o_claim.end_date) and (o_claim.start_date <= end_date_str):
            is_duplicate = True
            duplicate_details.append(
                f"Date overlap with claim {o_claim.claim_id} ({o_claim.start_date} to {o_claim.end_date})"
            )
            
        # 2. Duplicate item check
        o_items = db.query(models.ExpenseItem).filter(models.ExpenseItem.claim_id == o_claim.claim_id).all()
        
        for item in expenses:
            cat = item.get("category", "").lower()
            desc = item.get("description", "").strip().lower()
            amt = item.get("amount", 0.0)
            
            for o_item in o_items:
                o_cat = o_item.category.lower()
                o_desc = o_item.description.strip().lower()
                o_amt = o_item.amount
                
                if cat == o_cat and amt == o_amt:
                    if desc == o_desc or len(set(desc.split()) & set(o_desc.split())) >= 2:
                        is_duplicate = True
                        duplicate_details.append(
                            f"Identical expense item matched on claim {o_claim.claim_id}: {cat.capitalize()} ({o_item.description}) for ${o_amt:.2f}"
                        )
                        
    if is_duplicate:
        policy_refs.append("POL-CAT-02")
        
    return is_duplicate, duplicate_details, policy_refs
