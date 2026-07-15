from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class ExpenseItemBase(BaseModel):
    category: str = Field(..., description="Category: airfare, lodging, meals, ground, conference_fees, etc.")
    description: str = Field(..., description="Details of the expense")
    amount: float = Field(..., gt=0, description="Cost in USD")
    receipt_attached: bool = Field(False, description="True if a receipt is provided")

class ExpenseItemCreate(ExpenseItemBase):
    pass

class ExpenseItemResponse(ExpenseItemBase):
    id: int
    claim_id: str

    class Config:
        from_attributes = True

class ClaimCreate(BaseModel):
    claim_id: str = Field(..., description="Unique claim identifier, e.g. CLM-001")
    employee_name: str = Field(..., description="Employee's full name")
    start_date: str = Field(..., description="Trip start date (YYYY-MM-DD)")
    end_date: str = Field(..., description="Trip end date (YYYY-MM-DD)")
    submission_date: str = Field(..., description="Date of claim submission (YYYY-MM-DD)")
    total_claimed: float = Field(..., description="Total claim cost in USD")
    expenses: List[ExpenseItemCreate] = Field(..., description="List of itemized expenses")

class ClaimAnalysisResponse(BaseModel):
    claim_id: str
    decision: str = Field(..., description="APPROVE, PARTIAL_APPROVE, REJECT, MANUAL_REVIEW")
    approved_amount: float
    deducted_amount: float
    missing_docs: List[str] = Field(default_factory=list)
    policy_refs: List[str] = Field(default_factory=list)
    confidence: float = Field(..., ge=0.0, le=1.0)
    explanation: str
    tools_used: List[str] = Field(default_factory=list)

class ClaimResponse(BaseModel):
    id: int
    claim_id: str
    employee_name: str
    start_date: str
    end_date: str
    submission_date: str
    total_claimed: float
    approved_amount: Optional[float] = 0.0
    deducted_amount: Optional[float] = 0.0
    decision: Optional[str] = None
    confidence: Optional[float] = 1.0
    explanation: Optional[str] = None
    policy_refs: Optional[str] = None
    status: str
    tools_used: Optional[str] = None
    created_at: datetime
    expenses: List[ExpenseItemResponse] = []

    class Config:
        from_attributes = True

class AgentLogResponse(BaseModel):
    id: int
    claim_id: str
    agent_name: str
    status: str
    log_message: Optional[str] = None
    output_data: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True

class PolicySettingBase(BaseModel):
    key: str
    value: str
    description: Optional[str] = None

class PolicySettingResponse(PolicySettingBase):
    id: int

    class Config:
        from_attributes = True

class DashboardStats(BaseModel):
    total_claims: int
    approved_count: int
    partial_count: int
    rejected_count: int
    manual_review_count: int
    total_claimed_sum: float
    total_approved_sum: float
    total_deducted_sum: float
    average_approval: float
    average_deduction: float
    confidence_distribution: dict
    decision_distribution: dict
    recent_claims: List[ClaimResponse]
