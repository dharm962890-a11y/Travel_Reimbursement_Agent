from typing import Dict, List, Any, Optional
from typing_extensions import TypedDict
from sqlalchemy.orm import Session

class AgentState(TypedDict):
    # Input
    claim: Dict[str, Any]
    db_session: Optional[Session]
    
    # RAG Grounding
    policy_results: List[Dict[str, Any]]
    
    # Intermediate validations
    receipt_results: Dict[str, Any]
    meal_results: Dict[str, Any]
    hotel_results: Dict[str, Any]
    ground_results: Dict[str, Any]
    airfare_results: Dict[str, Any]
    duplicate_results: Dict[str, Any]
    threshold_results: Dict[str, Any]
    compliance_results: Dict[str, Any]
    
    # Decisions and explanations
    final_decision: Dict[str, Any]
    
    # Verification details
    validation_results: Dict[str, Any]
    
    # Logs & Timeline
    logs: List[Dict[str, Any]]
    tools_used: List[str]
