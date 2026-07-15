from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.database import crud
from app.config import settings

def check_receipts(expenses: List[Dict[str, Any]], db: Session = None) -> Tuple[bool, List[str], List[str], List[Dict[str, Any]]]:
    """
    Checks if receipts are present for required items.
    POL-RCT-01: Airfare and lodging always require receipts. Expenses > $25 require receipts.
    POL-RCT-02: Missing receipt claims go to Manual Review (no silent reject).
    
    Returns:
        is_valid: True if all required receipts are attached
        missing_receipt_details: List of descriptions of items with missing receipts
        policy_refs: Policy rules violated/applicable
        itemized_results: Validation details per expense item
    """
    # Load threshold from DB or config
    threshold = settings.RECEIPT_THRESHOLD
    if db:
        try:
            threshold = float(crud.get_policy_setting_value(db, "RECEIPT_THRESHOLD", str(threshold)))
        except ValueError:
            pass
            
    is_valid = True
    missing_receipt_details = []
    policy_refs = []
    itemized_results = []
    
    for item in expenses:
        category = item.get("category", "").lower()
        amount = item.get("amount", 0.0)
        receipt_attached = item.get("receipt_attached", False)
        description = item.get("description", "")
        
        # Decide if receipt is required
        reason = ""
        required = False
        
        if category in ["airfare", "lodging"]:
            required = True
            reason = f"Receipt always required for {category}"
        elif amount > threshold:
            required = True
            reason = f"Receipt required for expenses > ${threshold}"
            
        status = "COMPLIANT"
        if required and not receipt_attached:
            is_valid = False
            status = "MISSING_RECEIPT"
            missing_receipt_details.append(f"{category.capitalize()} ({description}) - ${amount:.2f}")
            if "POL-RCT-01" not in policy_refs:
                policy_refs.append("POL-RCT-01")
            if "POL-RCT-02" not in policy_refs:
                policy_refs.append("POL-RCT-02")
        elif required:
            if "POL-RCT-01" not in policy_refs:
                policy_refs.append("POL-RCT-01")
                
        itemized_results.append({
            "category": category,
            "description": description,
            "amount": amount,
            "receipt_required": required,
            "receipt_attached": receipt_attached,
            "status": status,
            "reason": reason
        })
        
    return is_valid, missing_receipt_details, policy_refs, itemized_results
