import os
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.config import settings
from app.database import db, crud, models
from app.api import auth_router, claims_router, dashboard_router, agents_router

app = FastAPI(
    title="Travel Reimbursement Approval Agent API",
    description="Enterprise REST API with LangGraph multi-agent claims validation engine and Gemini 2.5 Flash",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(claims_router.router)
app.include_router(dashboard_router.router)
app.include_router(agents_router.router)

def create_policy_pdf_if_missing():
    pdf_dir = os.path.join(os.path.dirname(__file__), "data")
    os.makedirs(pdf_dir, exist_ok=True)
    pdf_path = os.path.join(pdf_dir, "travel_policy.pdf")
    
    if os.path.exists(pdf_path):
        return
        
    print("Generating travel_policy.pdf...")
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        
        doc = SimpleDocTemplate(pdf_path, pagesize=letter)
        styles = getSampleStyleSheet()
        
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=18,
            leading=22,
            spaceAfter=15
        )
        heading_style = ParagraphStyle(
            'HeadingStyle',
            parent=styles['Heading2'],
            fontSize=13,
            leading=16,
            spaceBefore=10,
            spaceAfter=5
        )
        body_style = ParagraphStyle(
            'BodyStyle',
            parent=styles['BodyText'],
            fontSize=10,
            leading=13,
            spaceAfter=6
        )
        
        story = []
        story.append(Paragraph("<b>HCLTECH TRAVEL REIMBURSEMENT POLICY</b>", title_style))
        story.append(Spacer(1, 10))
        
        policy_text = [
            ("1. Eligible & Ineligible Categories", "heading"),
            ("POL-CAT-01 — Eligible categories — Reimbursable when incurred for a documented business purpose:", "body"),
            ("• Airfare (economy class only — see POL-AIR-01)<br/>• Lodging (hotel room charges)<br/>• Meals (subject to per-diem limits — see POL-PD-01)<br/>• Ground transport (taxi, rideshare, train, rental car, parking)<br/>• Conference / registration fees", "body"),
            ("POL-CAT-02 — Ineligible items — Never reimbursable; rejected (deducted in full):", "body"),
            ("• Alcohol and minibar charges<br/>• Spa, gym, and personal entertainment<br/>• In-room movies, personal shopping, gifts<br/>• Traffic fines, penalties, and late fees<br/>• Any personal (non-business) expense", "body"),
            
            ("2. Per-Diem & Category Limits", "heading"),
            ("POL-PD-01 — Meals — Maximum $75 per day. Amounts above the daily cap are deducted; the rest is reimbursed.", "body"),
            ("POL-PD-02 — Lodging — Maximum $200 per night. Amounts above the nightly cap are deducted; the rest is reimbursed.", "body"),
            ("POL-PD-03 — Ground transport — Maximum $50 per day. Amounts above the cap are deducted.", "body"),
            ("POL-AIR-01 — Airfare class — Only economy class airfare is reimbursable. Business/first-class fares are a policy exception and must be routed to Manual Review (not auto-deducted, because a pre-approval may exist).", "body"),
            
            ("3. Receipt Rules", "heading"),
            ("POL-RCT-01 — Receipt required above $25 — Any single line item greater than $25 requires an attached, itemized receipt. Airfare and lodging always require a receipt regardless of amount.", "body"),
            ("POL-RCT-02 — Missing receipt handling — If a receipt is missing for an item that requires one, the item is not silently rejected — the claim is routed to Manual Review so the reviewer can request the receipt.", "body"),
            
            ("4. Approval Thresholds", "heading"),
            ("Thresholds are evaluated on the total reimbursable amount (after per-diem deductions but before final decision).", "body"),
            ("POL-APR-01 — Auto-approve tier — Total <= $500: may be auto-approved by the agent if fully compliant.", "body"),
            ("POL-APR-02 — Manager tier — Total > $500 and <= $2,000: eligible for approval, treated as approvable when fully compliant.", "body"),
            ("POL-APR-03 — Director / Manual-Review tier — Total > $2,000: exceeds the agent's auto-approval authority and must be routed to Manual Review (director approval required), even if otherwise compliant.", "body"),
            
            ("5. Timeliness", "heading"),
            ("POL-TIME-01 — Submission window — Claims must be submitted within 30 days of the expense date. Late claims are routed to Manual Review.", "body"),
            
            ("6. Decision Guidance (how the rules combine)", "heading"),
            ("Approve — every item eligible, all receipts present, all within per-diem, total within an approvable tier (POL-APR-01 / POL-APR-02).", "body"),
            ("Partially Approve — the claim is valid but some amounts exceed per-diem caps; reimburse up to the cap and deduct the excess.", "body"),
            ("Reject — the claimed items are ineligible (POL-CAT-02) with nothing reimbursable.", "body"),
            ("Manual Review — any ambiguity, policy exception, high value (POL-APR-03), missing required receipt (POL-RCT-02), or conflicting information. Prefer Manual Review over forcing a decision.", "body")
        ]
        
        for text, style_type in policy_text:
            if style_type == "heading":
                story.append(Spacer(1, 8))
                story.append(Paragraph(f"<b>{text}</b>", heading_style))
            else:
                story.append(Paragraph(text, body_style))
                
        doc.build(story)
        print("Successfully generated travel_policy.pdf")
    except Exception as e:
        print("Failed to generate PDF using reportlab, fallback to text file content:", e)

@app.on_event("startup")
def on_startup():
    models.Base.metadata.create_all(bind=db.engine)
    
    db_session = db.SessionLocal()
    try:
        crud.seed_database(db_session)
    finally:
        db_session.close()
        
    create_policy_pdf_if_missing()

@app.get("/")
def read_root():
    return {"message": "Welcome to the Travel Reimbursement Approval Agent API", "status": "RUNNING"}

if __name__ == "__main__":
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=True)
