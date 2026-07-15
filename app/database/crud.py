import hashlib
from sqlalchemy.orm import Session
from app.database import models
from app.config import settings

def get_hash(password: str) -> str:
    # A robust SHA256-based password hashing helper to avoid bcrypt compiler locks on Windows VMs
    salt = "travel_reimbursement_agent_salt_123!"
    return hashlib.sha256((password + salt).encode('utf-8')).hexdigest()

# User CRUD
def get_user_by_username(db: Session, username: str):
    return db.query(models.User).filter(models.User.username == username).first()

def create_user(db: Session, username: str, password_raw: str, role: str = "admin"):
    db_user = models.User(
        username=username,
        password_hash=get_hash(password_raw),
        role=role
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

# Policy Settings CRUD
def get_policy_settings(db: Session):
    return db.query(models.PolicySetting).all()

def get_policy_setting_value(db: Session, key: str, default: str) -> str:
    setting = db.query(models.PolicySetting).filter(models.PolicySetting.key == key).first()
    return setting.value if setting else default

def update_policy_setting(db: Session, key: str, value: str):
    setting = db.query(models.PolicySetting).filter(models.PolicySetting.key == key).first()
    if setting:
        setting.value = value
        db.commit()
        db.refresh(setting)
    return setting

# Claims CRUD
def get_claim(db: Session, claim_id: str):
    return db.query(models.Claim).filter(models.Claim.claim_id == claim_id).first()

def get_claims(db: Session, skip: int = 0, limit: int = 100, status: str = None, search: str = None):
    query = db.query(models.Claim)
    if status:
        query = query.filter(models.Claim.status == status)
    if search:
        query = query.filter(
            (models.Claim.employee_name.contains(search)) | 
            (models.Claim.claim_id.contains(search)) |
            (models.Claim.decision.contains(search))
        )
    return query.order_by(models.Claim.created_at.desc()).offset(skip).limit(limit).all()

def count_claims(db: Session, status: str = None, search: str = None):
    query = db.query(models.Claim)
    if status:
        query = query.filter(models.Claim.status == status)
    if search:
        query = query.filter(
            (models.Claim.employee_name.contains(search)) | 
            (models.Claim.claim_id.contains(search)) |
            (models.Claim.decision.contains(search))
        )
    return query.count()

def create_claim_db(db: Session, claim_data: dict, expenses: list):
    db_claim = models.Claim(
        claim_id=claim_data["claim_id"],
        employee_name=claim_data["employee_name"],
        start_date=claim_data["start_date"],
        end_date=claim_data["end_date"],
        submission_date=claim_data["submission_date"],
        total_claimed=claim_data["total_claimed"],
        status="PENDING"
    )
    db.add(db_claim)
    
    for item in expenses:
        db_item = models.ExpenseItem(
            claim_id=claim_data["claim_id"],
            category=item["category"],
            description=item["description"],
            amount=item["amount"],
            receipt_attached=item["receipt_attached"]
        )
        db.add(db_item)
        
    db.commit()
    db.refresh(db_claim)
    return db_claim

def update_claim_analysis(db: Session, claim_id: str, analysis_results: dict):
    db_claim = get_claim(db, claim_id)
    if db_claim:
        db_claim.approved_amount = analysis_results.get("approved_amount", 0.0)
        db_claim.deducted_amount = analysis_results.get("deducted_amount", 0.0)
        db_claim.decision = analysis_results.get("decision", "MANUAL_REVIEW")
        db_claim.confidence = analysis_results.get("confidence", 1.0)
        db_claim.explanation = analysis_results.get("explanation", "")
        db_claim.policy_refs = ",".join(analysis_results.get("policy_refs", []))
        db_claim.tools_used = ",".join(analysis_results.get("tools_used", []))
        db_claim.status = "ANALYZED"
        db.commit()
        db.refresh(db_claim)
    return db_claim

def save_agent_log(db: Session, claim_id: str, agent_name: str, status: str, log_message: str, output_data: str = None):
    db_log = models.AgentLog(
        claim_id=claim_id,
        agent_name=agent_name,
        status=status,
        log_message=log_message,
        output_data=output_data
    )
    db.add(db_log)
    db.commit()
    return db_log

def get_agent_logs(db: Session, claim_id: str):
    return db.query(models.AgentLog).filter(models.AgentLog.claim_id == claim_id).order_by(models.AgentLog.timestamp.asc()).all()

# Database Seeder
def seed_database(db: Session):
    # 1. Seed admin user if not exists
    if not get_user_by_username(db, "admin"):
        create_user(db, "admin", "admin123", "admin")
        print("Admin user seeded.")
        
    # 2. Seed policy settings if not exist
    default_settings = [
        {"key": "MEAL_DAILY_LIMIT", "value": "75.0", "description": "Maximum meal reimbursement per day (USD)"},
        {"key": "LODGING_NIGHTLY_LIMIT", "value": "200.0", "description": "Maximum hotel reimbursement per night (USD)"},
        {"key": "GROUND_TRANSPORT_DAILY_LIMIT", "value": "50.0", "description": "Maximum taxi/rideshare reimbursement per day (USD)"},
        {"key": "RECEIPT_THRESHOLD", "value": "25.0", "description": "Receipts required for single expenses above this amount (USD)"},
        {"key": "SUBMISSION_WINDOW_DAYS", "value": "30", "description": "Days window within which a claim must be submitted"},
        {"key": "AUTO_APPROVE_LIMIT", "value": "500.0", "description": "Auto-approval threshold (USD)"},
        {"key": "MANAGER_APPROVE_LIMIT", "value": "2000.0", "description": "Manager approval threshold limit (USD)"}
    ]
    
    for s in default_settings:
        if not db.query(models.PolicySetting).filter(models.PolicySetting.key == s["key"]).first():
            db_setting = models.PolicySetting(
                key=s["key"],
                value=s["value"],
                description=s["description"]
            )
            db.add(db_setting)
            print(f"Policy setting seeded: {s['key']}={s['value']}")
    db.commit()
    
    # 3. Seed Sample Claims (CLM-001 to CLM-005)
    sample_claims = [
        {
            "claim": {
                "claim_id": "CLM-001",
                "employee_name": "A. Rivera",
                "start_date": "2026-06-10",
                "end_date": "2026-06-12",
                "submission_date": "2026-06-20",
                "total_claimed": 1110.0
            },
            "expenses": [
                {"category": "airfare", "description": "Round-trip economy airfare", "amount": 420.0, "receipt_attached": True},
                {"category": "lodging", "description": "Hotel, 2 nights @ $180", "amount": 360.0, "receipt_attached": True},
                {"category": "meals", "description": "Meals, 3 days @ ~$60/day", "amount": 180.0, "receipt_attached": True},
                {"category": "conference_fees", "description": "Conference registration", "amount": 150.0, "receipt_attached": True}
            ]
        },
        {
            "claim": {
                "claim_id": "CLM-002",
                "employee_name": "B. Osei",
                "start_date": "2026-06-14",
                "end_date": "2026-06-15",
                "submission_date": "2026-06-25",
                "total_claimed": 380.0
            },
            "expenses": [
                {"category": "spa", "description": "Hotel spa package", "amount": 300.0, "receipt_attached": True},
                {"category": "minibar", "description": "In-room minibar", "amount": 80.0, "receipt_attached": True}
            ]
        },
        {
            "claim": {
                "claim_id": "CLM-003",
                "employee_name": "C. Nakamura",
                "start_date": "2026-06-08",
                "end_date": "2026-06-10",
                "submission_date": "2026-06-22",
                "total_claimed": 940.0
            },
            "expenses": [
                {"category": "airfare", "description": "Round-trip economy airfare", "amount": 300.0, "receipt_attached": True},
                {"category": "lodging", "description": "Hotel, 2 nights @ $250", "amount": 500.0, "receipt_attached": True},
                {"category": "meals", "description": "Meals, 2 days @ $70/day", "amount": 140.0, "receipt_attached": True}
            ]
        },
        {
            "claim": {
                "claim_id": "CLM-004",
                "employee_name": "D. Fischer",
                "start_date": "2026-06-16",
                "end_date": "2026-06-18",
                "submission_date": "2026-06-28",
                "total_claimed": 3000.0
            },
            "expenses": [
                {"category": "airfare", "description": "Business-class international airfare", "amount": 2400.0, "receipt_attached": True},
                {"category": "lodging", "description": "Hotel, 3 nights", "amount": 600.0, "receipt_attached": False}
            ]
        },
        {
            "claim": {
                "claim_id": "CLM-005",
                "employee_name": "E. Haddad",
                "start_date": "2026-06-11",
                "end_date": "2026-06-11",
                "submission_date": "2026-06-24",
                "total_claimed": 220.0
            },
            "expenses": [
                {"category": "meals", "description": "Client dinner for 4 (business development)", "amount": 220.0, "receipt_attached": False}
            ]
        }
    ]
    
    for c in sample_claims:
        if not get_claim(db, c["claim"]["claim_id"]):
            create_claim_db(db, c["claim"], c["expenses"])
            print(f"Sample claim seeded: {c['claim']['claim_id']}")
            
    db.commit()
