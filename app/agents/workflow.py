import json
import datetime
from typing import Dict, Any, List
from langgraph.graph import StateGraph, END
from google import genai
from google.genai import types

from app.config import settings
from app.agents.state import AgentState
from app.schemas.claims import ClaimAnalysisResponse
from app.database import crud
from sqlalchemy.orm import Session

# Import custom tools
from app.tools.policy_lookup import lookup_policy
from app.tools.receipt_check import check_receipts
from app.tools.limit_checker import check_meal_limits
from app.tools.hotel_limit_checker import check_hotel_limits
from app.tools.ground_transport import check_ground_transport_limits
from app.tools.approval_matrix import evaluate_approval_tier
from app.tools.duplicate_check import detect_duplicates
from app.tools.date_validator import check_submission_timeliness
from app.tools.output_schema_validator import validate_output_schema

# Helpers to format logs
def log_step(state: AgentState, agent_name: str, message: str, details: Any = None) -> AgentState:
    timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    log_entry = {
        "timestamp": timestamp,
        "agent": agent_name,
        "message": message,
        "details": details
    }
    state["logs"].append(log_entry)
    
    # Persist log to DB if session is active
    db = state.get("db_session")
    claim_id = state["claim"]["claim_id"]
    if db:
        try:
            crud.save_agent_log(
                db, 
                claim_id=claim_id, 
                agent_name=agent_name, 
                status="SUCCESS", 
                log_message=message, 
                output_data=json.dumps(details) if details else None
            )
        except Exception as e:
            print("Failed to save log to database:", e)
            
    return state

# 1. Policy Retrieval Agent
def policy_retrieval_agent(state: AgentState) -> AgentState:
    claim_id = state["claim"]["claim_id"]
    state = log_step(state, "Policy Retrieval Agent", f"Initiating policy search for claim {claim_id}.")
    
    query = f"travel reimbursement categories, meal daily limit, lodging hotel cap, ground transport, airfare class economy, receipt rules above 25, 30 days submission window, approval thresholds matrix"
    policy_results = lookup_policy(query, limit=5)
    
    state["policy_results"] = policy_results
    state["tools_used"].append("Policy Lookup Tool")
    
    summary = f"Retrieved {len(policy_results)} grounding documents. Found citations: " + ", ".join(
        [ref for doc in policy_results for ref in doc.get("policy_refs", [])]
    )
    state = log_step(state, "Policy Retrieval Agent", summary, {"results_count": len(policy_results)})
    return state

# 2. Receipt Verification Agent
def receipt_verification_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Receipt Verification Agent", "Verifying receipt attachments for expenses.")
    db = state.get("db_session")
    expenses = state["claim"]["expenses"]
    
    is_valid, missing, policy_refs, itemized = check_receipts(expenses, db)
    
    state["receipt_results"] = {
        "is_valid": is_valid,
        "missing_docs": missing,
        "policy_refs": policy_refs,
        "itemized": itemized
    }
    state["tools_used"].append("Receipt Tool")
    
    msg = "All required receipts are present." if is_valid else f"Missing required receipts for {len(missing)} items."
    state = log_step(state, "Receipt Verification Agent", msg, state["receipt_results"])
    return state

# 3. Per Diem Checker Agent
def per_diem_checker_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Per Diem Checker Agent", "Validating meals expenses daily cap limits.")
    db = state.get("db_session")
    claim = state["claim"]
    
    approved, deducted, policy_refs, itemized = check_meal_limits(
        claim["expenses"], claim["start_date"], claim["end_date"], db
    )
    
    state["meal_results"] = {
        "approved": approved,
        "deducted": deducted,
        "policy_refs": policy_refs,
        "itemized": itemized
    }
    state["tools_used"].append("Meal Limit Tool")
    
    msg = f"Meals validation: Approved ${approved:.2f}, Deducted excess ${deducted:.2f}."
    state = log_step(state, "Per Diem Checker Agent", msg, state["meal_results"])
    return state

# 4. Lodging Checker Agent
def lodging_checker_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Lodging Checker Agent", "Validating hotel lodging nightly cap limits.")
    db = state.get("db_session")
    claim = state["claim"]
    
    approved, deducted, policy_refs, itemized = check_hotel_limits(
        claim["expenses"], claim["start_date"], claim["end_date"], db
    )
    
    state["hotel_results"] = {
        "approved": approved,
        "deducted": deducted,
        "policy_refs": policy_refs,
        "itemized": itemized
    }
    state["tools_used"].append("Hotel Limit Tool")
    
    msg = f"Lodging validation: Approved ${approved:.2f}, Deducted excess ${deducted:.2f}."
    state = log_step(state, "Lodging Checker Agent", msg, state["hotel_results"])
    return state

# 5. Ground Transport Checker Agent
def ground_transport_checker_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Ground Transport Checker Agent", "Validating taxi/rideshare daily limits.")
    db = state.get("db_session")
    claim = state["claim"]
    
    approved, deducted, policy_refs, itemized = check_ground_transport_limits(
        claim["expenses"], claim["start_date"], claim["end_date"], db
    )
    
    state["ground_results"] = {
        "approved": approved,
        "deducted": deducted,
        "policy_refs": policy_refs,
        "itemized": itemized
    }
    state["tools_used"].append("Ground Transport Tool")
    
    msg = f"Ground transport validation: Approved ${approved:.2f}, Deducted excess ${deducted:.2f}."
    state = log_step(state, "Ground Transport Checker Agent", msg, state["ground_results"])
    return state

# 6. Airfare Validation Agent
def airfare_validation_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Airfare Validation Agent", "Evaluating airfare booking class.")
    expenses = state["claim"]["expenses"]
    
    is_compliant = True
    violating_items = []
    policy_refs = ["POL-AIR-01"]
    
    for item in expenses:
        if item.get("category", "").lower() == "airfare":
            desc = item.get("description", "").lower()
            amount = item.get("amount", 0.0)
            if "business" in desc or "first" in desc:
                is_compliant = False
                violating_items.append(f"Airfare ({item.get('description')}) - ${amount:.2f}")
                
    state["airfare_results"] = {
        "is_compliant": is_compliant,
        "violating_items": violating_items,
        "policy_refs": policy_refs if not is_compliant else []
    }
    state["tools_used"].append("Airfare Validation Agent")
    
    msg = "Airfare is economy class and fully compliant." if is_compliant else f"Business/First class airfare exception detected: {', '.join(violating_items)}."
    state = log_step(state, "Airfare Validation Agent", msg, state["airfare_results"])
    return state

# 7. Duplicate Detector Agent
def duplicate_detector_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Duplicate Detector Agent", "Searching historical records for claim duplication or date overlap.")
    db = state.get("db_session")
    claim = state["claim"]
    
    is_duplicate, duplicate_details, policy_refs = detect_duplicates(
        claim["claim_id"], claim["employee_name"], claim["start_date"], claim["end_date"], claim["expenses"], db
    )
    
    state["duplicate_results"] = {
        "is_duplicate": is_duplicate,
        "details": duplicate_details,
        "policy_refs": policy_refs
    }
    state["tools_used"].append("Duplicate Detector")
    
    msg = "No duplicate claims or travel date overlaps detected." if not is_duplicate else f"Potential duplicates found: {', '.join(duplicate_details)}."
    state = log_step(state, "Duplicate Detector Agent", msg, state["duplicate_results"])
    return state

# 8. Compliance Agent
def compliance_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Compliance Agent", "Evaluating general submission policy compliance.")
    db = state.get("db_session")
    claim = state["claim"]
    
    is_timely, days_late, time_policy_refs, timeliness_desc = check_submission_timeliness(
        claim["end_date"], claim["submission_date"], db
    )
    
    ineligible_items = []
    cat_policy_refs = []
    ineligible_categories = ["spa", "minibar", "alcohol", "movies", "penalties", "fines", "gifts"]
    
    for item in claim["expenses"]:
        cat = item.get("category", "").lower()
        desc = item.get("description", "").lower()
        amt = item.get("amount", 0.0)
        
        matched = False
        if cat in ineligible_categories:
            matched = True
        else:
            for keyword in ineligible_categories:
                if keyword in desc or keyword in cat:
                    matched = True
                    break
                    
        if matched:
            ineligible_items.append(f"{item.get('category').capitalize()} ({item.get('description')}) - ${amt:.2f}")
            if "POL-CAT-02" not in cat_policy_refs:
                cat_policy_refs.append("POL-CAT-02")
                
    is_compliant = is_timely and len(ineligible_items) == 0
    
    state["compliance_results"] = {
        "is_timely": is_timely,
        "days_late": days_late,
        "ineligible_items": ineligible_items,
        "policy_refs": time_policy_refs + cat_policy_refs,
        "is_compliant": is_compliant,
        "explanation": f"{timeliness_desc} Ineligible expenses: {len(ineligible_items)} detected."
    }
    state["tools_used"].append("Date Validation Tool")
    
    msg = "All compliance rules satisfied." if is_compliant else f"Compliance checks flagged issues. Timely: {is_timely}, Ineligible items count: {len(ineligible_items)}."
    state = log_step(state, "Compliance Agent", msg, state["compliance_results"])
    return state

# 9. Approval Threshold Agent
def approval_threshold_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Approval Threshold Agent", "Assessing approved amount limits against delegation matrix.")
    db = state.get("db_session")
    claim = state["claim"]
    
    other_expenses = [
        item for item in claim["expenses"] 
        if item.get("category", "").lower() not in ["meals", "lodging", "ground", "ground_transport", "taxi", "rideshare"]
    ]
    
    ineligible_cats = ["spa", "minibar", "alcohol", "movies", "penalties", "fines", "gifts"]
    approved_other = 0.0
    for item in other_expenses:
        cat = item.get("category", "").lower()
        desc = item.get("description", "").lower()
        is_ineligible = False
        if cat in ineligible_cats:
            is_ineligible = True
        else:
            for kw in ineligible_cats:
                if kw in desc or kw in cat:
                    is_ineligible = True
                    break
        if not is_ineligible:
            approved_other += item.get("amount", 0.0)
            
    app_meals = state["meal_results"].get("approved", 0.0)
    app_hotel = state["hotel_results"].get("approved", 0.0)
    app_ground = state["ground_results"].get("approved", 0.0)
    
    calculated_approved = app_meals + app_hotel + app_ground + approved_other
    calculated_deducted = claim["total_claimed"] - calculated_approved
    
    tier_name, policy_refs, explain = evaluate_approval_tier(calculated_approved, db)
    
    state["threshold_results"] = {
        "calculated_approved": calculated_approved,
        "calculated_deducted": calculated_deducted,
        "tier": tier_name,
        "policy_refs": policy_refs,
        "explanation": explain
    }
    state["tools_used"].append("Approval Matrix Tool")
    
    msg = f"Delegation evaluation: Tier {tier_name}. Approved ${calculated_approved:.2f}, Deducted ${calculated_deducted:.2f}."
    state = log_step(state, "Approval Threshold Agent", msg, state["threshold_results"])
    return state

# 10. Decision Agent
def decision_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Decision Agent", "Synthesizing checker validations and invoking Gemini LLM for final recommendation.")
    
    receipt_info = state["receipt_results"]
    meal_info = state["meal_results"]
    hotel_info = state["hotel_results"]
    ground_info = state["ground_results"]
    airfare_info = state["airfare_results"]
    duplicate_info = state["duplicate_results"]
    compliance_info = state["compliance_results"]
    threshold_info = state["threshold_results"]
    
    policy_grounding = "\n\n".join([doc["text"] for doc in state["policy_results"]])
    
    prompt = f"""You are an expert AI Travel Auditor. Your role is to synthesize validation reports, consult company travel policies, and issue a structured recommendation.

### TRAVEL POLICY GROUNDING DATA:
{policy_grounding}

### CLAIM DETAILS:
Claim ID: {state["claim"]["claim_id"]}
Employee: {state["claim"]["employee_name"]}
Dates: {state["claim"]["start_date"]} to {state["claim"]["end_date"]}
Submission Date: {state["claim"]["submission_date"]}
Total Claimed Amount: ${state["claim"]["total_claimed"]:.2f}
Expenses: {json.dumps(state["claim"]["expenses"], indent=2)}

### PRE-CALCULATED AGENT VALIDATIONS:
1. Receipt Completeness:
   - Is Valid: {receipt_info["is_valid"]}
   - Missing Receipts Details: {receipt_info["missing_docs"]}
   - Policy Citations: {receipt_info["policy_refs"]}

2. Meals Validation (Daily Cap $75 limit):
   - Approved: ${meal_info["approved"]:.2f}
   - Deducted (Excess): ${meal_info["deducted"]:.2f}
   - Policy Citations: {meal_info["policy_refs"]}

3. Lodging Validation (Nightly Cap $200 limit):
   - Approved: ${hotel_info["approved"]:.2f}
   - Deducted (Excess): ${hotel_info["deducted"]:.2f}
   - Policy Citations: {hotel_info["policy_refs"]}

4. Ground Transport Validation (Daily Cap $50 limit):
   - Approved: ${ground_info["approved"]:.2f}
   - Deducted (Excess): ${ground_info["deducted"]:.2f}
   - Policy Citations: {ground_info["policy_refs"]}

5. Airfare Booking Class:
   - Compliant: {airfare_info["is_compliant"]}
   - Violating items: {airfare_info["violating_items"]}
   - Policy Citations: {airfare_info["policy_refs"]}

6. Historical Duplicate / Overlap Search:
   - Duplicates found: {duplicate_info["is_duplicate"]}
   - Overlap details: {duplicate_info["details"]}
   - Policy Citations: {duplicate_info["policy_refs"]}

7. General Compliance (Submission Window & Ineligible Categories):
   - Submission timely: {compliance_info["is_timely"]}
   - Days late: {compliance_info["days_late"]}
   - Ineligible items detected: {compliance_info["ineligible_items"]}
   - Policy Citations: {compliance_info["policy_refs"]}

8. Pre-Calculated Totals & Authorization Level:
   - Approved Sum: ${threshold_info["calculated_approved"]:.2f}
   - Deducted Sum: ${threshold_info["calculated_deducted"]:.2f}
   - Auth Level: {threshold_info["tier"]}
   - Policy Citations: {threshold_info["policy_refs"]}

---
### DECISION GUIDANCE CRITERIA:
- **APPROVE**: every expense item is eligible, all required receipts are attached, all amounts are within per-diem limits, and the total approved amount is within the auto-approval authority (AUTO <= $500 or MANAGER <= $2000).
- **PARTIAL_APPROVE**: the claim is valid but some items exceed per-diem caps (meals, hotel, ground). You must approve up to the cap and deduct the excess. All other policy criteria must be fully compliant.
- **REJECT**: the claimed items are completely ineligible (e.g. only contains spa and minibar - POL-CAT-02) with nothing reimbursable.
- **MANUAL_REVIEW**: Route to Manual Review if any of the following apply:
  - Any missing required receipts (POL-RCT-02) - DO NOT silently reject, route to review so the receipt can be requested.
  - Submission date exceeds the 30-day window (POL-TIME-01) - routes to Manual Review.
  - Airfare is Business/First-Class class (POL-AIR-01) - routes to Manual Review (do not auto-deduct since pre-approval might exist).
  - Approved amount exceeds Manager tier limit (i.e. > $2000 - POL-APR-03) - exceeds agent authority, routes to Manual Review.
  - Any historical duplicates or date overlaps are detected - routes to manual audit.
  - Any overall ambiguity, conflicting or suspect information.

*Reasoning Instructions:*
Compare pre-calculated totals and policy limits carefully.
- If there are missing receipts for required items, decision MUST be MANUAL_REVIEW.
- If airfare is business class, decision MUST be MANUAL_REVIEW.
- If submission is late, decision MUST be MANUAL_REVIEW.
- If approved total is > 2000, decision MUST be MANUAL_REVIEW.
- If all items are ineligible, decision is REJECT.
- If there are per-diem excess deductions but everything else is compliant and within approved thresholds, decision is PARTIAL_APPROVE.
- Cite every applicable rule (POL-*) inside the policy_refs array.

Explain your reasoning thoroughly, detail calculations, list why deductions were made, specify missing files, and cite relevant policy clauses. Ensure the JSON schema is matched exactly.
"""
    decision_dict = {}
    if settings.GEMINI_API_KEY:
        try:
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            response = client.models.generate_content(
                model='gemini-2.5-flash',
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ClaimAnalysisResponse,
                    temperature=0.1
                )
            )
            decision_dict = json.loads(response.text)
        except Exception as e:
            print("Gemini generation failed, using rule-based fallback decision:", e)
            decision_dict = generate_fallback_decision(state)
    else:
        decision_dict = generate_fallback_decision(state)
        
    state["final_decision"] = decision_dict
    state = log_step(state, "Decision Agent", f"Final decision rendered: {decision_dict['decision']}. Approved: ${decision_dict['approved_amount']:.2f}.", decision_dict)
    return state

def generate_fallback_decision(state: AgentState) -> Dict[str, Any]:
    claim = state["claim"]
    receipt_info = state["receipt_results"]
    meal_info = state["meal_results"]
    hotel_info = state["hotel_results"]
    ground_info = state["ground_results"]
    airfare_info = state["airfare_results"]
    duplicate_info = state["duplicate_results"]
    compliance_info = state["compliance_results"]
    threshold_info = state["threshold_results"]
    
    app_amount = threshold_info["calculated_approved"]
    ded_amount = threshold_info["calculated_deducted"]
    
    missing_docs = receipt_info["missing_docs"]
    policy_refs = list(set(
        receipt_info["policy_refs"] + 
        meal_info["policy_refs"] + 
        hotel_info["policy_refs"] + 
        ground_info["policy_refs"] + 
        airfare_info["policy_refs"] + 
        duplicate_info["policy_refs"] + 
        compliance_info["policy_refs"] + 
        threshold_info["policy_refs"]
    ))
    
    reasons = []
    decision = "APPROVE"
    
    if not receipt_info["is_valid"]:
        decision = "MANUAL_REVIEW"
        reasons.append("Missing required receipt(s).")
    if not airfare_info["is_compliant"]:
        decision = "MANUAL_REVIEW"
        reasons.append("Business/First class airfare booked.")
    if not compliance_info["is_timely"]:
        decision = "MANUAL_REVIEW"
        reasons.append("Claim submitted late (outside 30-day window).")
    if duplicate_info["is_duplicate"]:
        decision = "MANUAL_REVIEW"
        reasons.append("Potential historical duplicate claim or date overlap detected.")
    if threshold_info["tier"] == "DIRECTOR_MANUAL":
        decision = "MANUAL_REVIEW"
        reasons.append("Total approved amount exceeds $2,000 limit, requiring Director approval.")
        
    if decision == "APPROVE" and ded_amount > 0:
        if app_amount == 0:
            decision = "REJECT"
            reasons.append("All expenses claimed are ineligible under policy.")
        else:
            decision = "PARTIAL_APPROVE"
            reasons.append("Claim approved with per-diem limits deductions applied.")
            
    if not reasons:
        reasons.append("Claim complies with all company travel policies.")
        
    return {
        "claim_id": claim["claim_id"],
        "decision": decision,
        "approved_amount": app_amount,
        "deducted_amount": ded_amount,
        "missing_docs": missing_docs,
        "policy_refs": policy_refs,
        "confidence": 1.0,
        "explanation": " ".join(reasons),
        "tools_used": state["tools_used"]
    }

# 11. Output Validation Agent
def output_validation_agent(state: AgentState) -> AgentState:
    state = log_step(state, "Output Validation Agent", "Performing structural validation on output schema.")
    
    decision_data = state["final_decision"]
    is_valid, errors = validate_output_schema(decision_data)
    
    state["validation_results"] = {
        "is_valid": is_valid,
        "errors": errors
    }
    state["tools_used"].append("Output Validator")
    
    if is_valid:
        state = log_step(state, "Output Validation Agent", "Validation successful. Output schema complies with requirements.", state["validation_results"])
    else:
        state = log_step(state, "Output Validation Agent", f"Validation failed with {len(errors)} errors. Running schema repair.", state["validation_results"])
        repaired = generate_fallback_decision(state)
        state["final_decision"] = repaired
        state = log_step(state, "Output Validation Agent", "Repaired schema generated successfully via fallback logic.", {"status": "REPAIRED"})
        
    return state

# Compile LangGraph StateGraph
def build_agent_graph() -> StateGraph:
    workflow = StateGraph(AgentState)
    
    workflow.add_node("policy_retrieval", policy_retrieval_agent)
    workflow.add_node("receipt_verification", receipt_verification_agent)
    workflow.add_node("per_diem_checker", per_diem_checker_agent)
    workflow.add_node("lodging_checker", lodging_checker_agent)
    workflow.add_node("ground_transport_checker", ground_transport_checker_agent)
    workflow.add_node("airfare_validation", airfare_validation_agent)
    workflow.add_node("duplicate_detector", duplicate_detector_agent)
    workflow.add_node("compliance_agent", compliance_agent)
    workflow.add_node("threshold_agent", approval_threshold_agent)
    workflow.add_node("decision_agent", decision_agent)
    workflow.add_node("output_validation", output_validation_agent)
    
    workflow.set_entry_point("policy_retrieval")
    
    workflow.add_edge("policy_retrieval", "receipt_verification")
    workflow.add_edge("receipt_verification", "per_diem_checker")
    workflow.add_edge("per_diem_checker", "lodging_checker")
    workflow.add_edge("lodging_checker", "ground_transport_checker")
    workflow.add_edge("ground_transport_checker", "airfare_validation")
    workflow.add_edge("airfare_validation", "duplicate_detector")
    workflow.add_edge("duplicate_detector", "compliance_agent")
    workflow.add_edge("compliance_agent", "threshold_agent")
    workflow.add_edge("threshold_agent", "decision_agent")
    workflow.add_edge("decision_agent", "output_validation")
    workflow.add_edge("output_validation", END)
    
    return workflow.compile()

agent_graph = build_agent_graph()

def run_reimbursement_agent(claim: Dict[str, Any], db: Session = None) -> Dict[str, Any]:
    initial_state = {
        "claim": claim,
        "db_session": db,
        "policy_results": [],
        "receipt_results": {},
        "meal_results": {},
        "hotel_results": {},
        "ground_results": {},
        "airfare_results": {},
        "duplicate_results": {},
        "threshold_results": {},
        "compliance_results": {},
        "final_decision": {},
        "validation_results": {},
        "logs": [],
        "tools_used": []
    }
    
    final_output = agent_graph.invoke(initial_state)
    return final_output
