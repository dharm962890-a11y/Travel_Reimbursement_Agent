import csv
import io
import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, status
from sqlalchemy.orm import Session
from app.database import db, crud, models
from app.schemas.claims import ClaimResponse, ClaimCreate, ClaimAnalysisResponse
from app.schemas.auth import UserResponse
from app.services import auth_service
from app.agents.workflow import run_reimbursement_agent

router = APIRouter(prefix="/api/claims", tags=["Claims"])

@router.get("", response_model=List[ClaimResponse])
def get_claims_list(
    skip: int = 0,
    limit: int = 100,
    status: Optional[str] = None,
    search: Optional[str] = None,
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    claims = crud.get_claims(db_session, skip=skip, limit=limit, status=status, search=search)
    return claims

@router.get("/policies")
def get_policies_list(
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    """Retrieves dynamic policy configurations."""
    settings = db_session.query(models.PolicySetting).all()
    return {s.key: {"value": s.value, "description": s.description} for s in settings}

@router.get("/policies/search")
def search_policies(
    q: str = Query(..., description="Semantic search query"),
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    """Performs semantic vector RAG search against policy documents."""
    from app.tools.policy_lookup import lookup_policy
    results = lookup_policy(q, limit=3)
    return results

@router.post("/policies")
def update_policy_values(
    config: dict,
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    """Updates policy settings dynamically."""
    for key, val in config.items():
        crud.update_policy_setting(db_session, key, str(val))
    return {"message": "Policy settings updated successfully."}

@router.get("/{claim_id}", response_model=ClaimResponse)
def get_claim_details(
    claim_id: str,
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    claim = crud.get_claim(db_session, claim_id)
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
    return claim

@router.post("/upload")
async def upload_claim_file(
    file: UploadFile = File(...),
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    content = await file.read()
    filename = file.filename.lower()
    
    try:
        if filename.endswith(".json"):
            data = json.loads(content.decode("utf-8"))
            if isinstance(data, dict):
                claims_to_import = [data]
            elif isinstance(data, list):
                claims_to_import = data
            else:
                raise HTTPException(status_code=400, detail="JSON must be an object or an array of objects")
                
            for claim_data in claims_to_import:
                claim_id = claim_data.get("claim_id")
                if not claim_id:
                    raise HTTPException(status_code=400, detail="Missing claim_id in JSON")
                
                if crud.get_claim(db_session, claim_id):
                    continue
                    
                crud.create_claim_db(
                    db_session, 
                    claim_data=claim_data,
                    expenses=claim_data.get("expenses", [])
                )
                
        elif filename.endswith(".csv"):
            text = content.decode("utf-8")
            f = io.StringIO(text)
            reader = csv.DictReader(f)
            
            claims_map = {}
            for row in reader:
                claim_id = row.get("claim_id")
                if not claim_id:
                    continue
                    
                if claim_id not in claims_map:
                    claims_map[claim_id] = {
                        "claim": {
                            "claim_id": claim_id,
                            "employee_name": row.get("employee_name"),
                            "start_date": row.get("start_date"),
                            "end_date": row.get("end_date"),
                            "submission_date": row.get("submission_date"),
                            "total_claimed": float(row.get("total_claimed", 0.0))
                        },
                        "expenses": []
                    }
                    
                claims_map[claim_id]["expenses"].append({
                    "category": row.get("category"),
                    "description": row.get("description"),
                    "amount": float(row.get("amount", 0.0)),
                    "receipt_attached": row.get("receipt_attached", "false").lower() in ["true", "1", "yes"]
                })
                
            for c_id, val in claims_map.items():
                if crud.get_claim(db_session, c_id):
                    continue
                crud.create_claim_db(db_session, val["claim"], val["expenses"])
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format. Only JSON or CSV are allowed.")
            
        return {"status": "SUCCESS", "message": f"Successfully processed file: {file.filename}"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")

@router.post("/create", response_model=ClaimResponse)
def create_claim_manual(
    claim_data: ClaimCreate,
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    if crud.get_claim(db_session, claim_data.claim_id):
        raise HTTPException(status_code=400, detail=f"Claim ID {claim_data.claim_id} already exists")
    
    expenses_list = [exp.dict() for exp in claim_data.expenses]
    claim_dict = {
        "claim_id": claim_data.claim_id,
        "employee_name": claim_data.employee_name,
        "start_date": claim_data.start_date,
        "end_date": claim_data.end_date,
        "submission_date": claim_data.submission_date,
        "total_claimed": claim_data.total_claimed
    }
    
    db_claim = crud.create_claim_db(db_session, claim_dict, expenses_list)
    return db_claim

@router.post("/{claim_id}/analyze", response_model=ClaimResponse)
def analyze_claim(
    claim_id: str,
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    db_claim = crud.get_claim(db_session, claim_id)
    if not db_claim:
        raise HTTPException(status_code=404, detail="Claim not found")
        
    claim_dict = {
        "claim_id": db_claim.claim_id,
        "employee_name": db_claim.employee_name,
        "start_date": db_claim.start_date,
        "end_date": db_claim.end_date,
        "submission_date": db_claim.submission_date,
        "total_claimed": db_claim.total_claimed,
        "expenses": [
            {
                "category": exp.category,
                "description": exp.description,
                "amount": exp.amount,
                "receipt_attached": exp.receipt_attached
            } for exp in db_claim.expenses
        ]
    }
    
    try:
        db_session.query(models.AgentLog).filter(models.AgentLog.claim_id == claim_id).delete()
        db_session.commit()
        
        agent_result = run_reimbursement_agent(claim_dict, db_session)
        decision_data = agent_result["final_decision"]
        
        updated_claim = crud.update_claim_analysis(db_session, claim_id, decision_data)
        return updated_claim
    except Exception as e:
        db_session.rollback()
        raise HTTPException(status_code=500, detail=f"Agent analysis failed: {str(e)}")

@router.post("/{claim_id}/override")
def override_claim_decision(
    claim_id: str,
    decision: str = Form(...),
    explanation: str = Form(...),
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    db_claim = crud.get_claim(db_session, claim_id)
    if not db_claim:
        raise HTTPException(status_code=404, detail="Claim not found")
        
    if decision not in ["APPROVE", "REJECT", "MANUAL_REVIEW", "PARTIAL_APPROVE"]:
        raise HTTPException(status_code=400, detail="Invalid decision override value")
        
    db_claim.decision = decision
    db_claim.explanation = f"[Manual Override by {current_user.username}]: {explanation}"
    db_claim.status = "ANALYZED"
    
    db_session.commit()
    db_session.refresh(db_claim)
    return db_claim
