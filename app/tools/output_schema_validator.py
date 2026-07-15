from typing import Dict, Any, Tuple, List
from app.schemas.claims import ClaimAnalysisResponse

def validate_output_schema(data: Dict[str, Any]) -> Tuple[bool, List[str]]:
    """
    Validates if the dictionary matches the expected output schema:
    claim_id, decision, approved_amount, deducted_amount, missing_docs, policy_refs, confidence, explanation, tools_used.
    
    Returns:
        is_valid: True if schema is strictly matching
        errors: List of error messages if validation fails
    """
    errors = []
    
    # Required keys check
    required_keys = [
        "claim_id", "decision", "approved_amount", "deducted_amount", 
        "missing_docs", "policy_refs", "confidence", "explanation", "tools_used"
    ]
    
    for key in required_keys:
        if key not in data:
            errors.append(f"Missing required key: {key}")
            
    if errors:
        return False, errors
        
    try:
        ClaimAnalysisResponse(**data)
        return True, []
    except Exception as e:
        errors.append(str(e))
        return False, errors
