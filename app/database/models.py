import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database.db import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="admin") # admin, manager, employee

class Claim(Base):
    __tablename__ = "claims"
    
    id = Column(Integer, primary_key=True, index=True)
    claim_id = Column(String, unique=True, index=True, nullable=False)
    employee_name = Column(String, nullable=False)
    start_date = Column(String, nullable=False) # YYYY-MM-DD
    end_date = Column(String, nullable=False) # YYYY-MM-DD
    submission_date = Column(String, nullable=False) # YYYY-MM-DD
    total_claimed = Column(Float, nullable=False)
    approved_amount = Column(Float, nullable=True, default=0.0)
    deducted_amount = Column(Float, nullable=True, default=0.0)
    decision = Column(String, nullable=True) # APPROVE, PARTIAL_APPROVE, REJECT, MANUAL_REVIEW
    confidence = Column(Float, nullable=True, default=1.0)
    explanation = Column(Text, nullable=True)
    policy_refs = Column(String, nullable=True) # comma separated rule IDs
    status = Column(String, default="PENDING") # PENDING, IN_PROGRESS, ANALYZED
    tools_used = Column(String, nullable=True) # comma separated tool names
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    expenses = relationship("ExpenseItem", back_populates="claim", cascade="all, delete-orphan")
    agent_logs = relationship("AgentLog", back_populates="claim", cascade="all, delete-orphan")

class ExpenseItem(Base):
    __tablename__ = "expense_items"
    
    id = Column(Integer, primary_key=True, index=True)
    claim_id = Column(String, ForeignKey("claims.claim_id", ondelete="CASCADE"), nullable=False)
    category = Column(String, nullable=False) # meals, lodging, airfare, ground, conference_fees, etc.
    description = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    receipt_attached = Column(Boolean, default=False)
    
    claim = relationship("Claim", back_populates="expenses")

class AgentLog(Base):
    __tablename__ = "agent_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    claim_id = Column(String, ForeignKey("claims.claim_id", ondelete="CASCADE"), nullable=False)
    agent_name = Column(String, nullable=False) # Policy Retrieval, Receipt Verification, etc.
    status = Column(String, nullable=False) # RUNNING, SUCCESS, FAILED
    log_message = Column(Text, nullable=True)
    output_data = Column(Text, nullable=True) # JSON details
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    
    claim = relationship("Claim", back_populates="agent_logs")

class PolicySetting(Base):
    __tablename__ = "policy_settings"
    
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True, index=True, nullable=False)
    value = Column(String, nullable=False)
    description = Column(String, nullable=True)
