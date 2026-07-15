from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import db, crud, models
from app.schemas.claims import AgentLogResponse
from app.services import auth_service

router = APIRouter(prefix="/api/agents", tags=["Agents Logs"])

@router.get("/logs", response_model=List[AgentLogResponse])
def get_claim_agent_logs(
    claim_id: str = Query(..., description="The ID of the claim, e.g. CLM-001"),
    db_session: Session = Depends(db.get_db),
    current_user: models.User = Depends(auth_service.get_current_user)
):
    claim = crud.get_claim(db_session, claim_id)
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
        
    logs = crud.get_agent_logs(db_session, claim_id)
    return logs
