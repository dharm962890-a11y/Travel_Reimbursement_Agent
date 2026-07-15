# LangGraph Test Report

This report documents the verification of the 11-node stateful LangGraph agent workflow that audits travel reimbursement claims.

---

## 1. Compiled Graph Structure (Nodes & Edges)

The state graph is compiled using LangGraph in [workflow.py](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/app/agents/workflow.py#L516-L545). It flows sequentially through 11 validation nodes:

```
[policy_retrieval]
       ↓
[receipt_verification]
       ↓
[per_diem_checker]
       ↓
[lodging_checker]
       ↓
[ground_transport_checker]
       ↓
[airfare_validation]
       ↓
[duplicate_detector]
       ↓
[compliance_agent]
       ↓
[threshold_agent]
       ↓
[decision_agent (Gemini 2.5 Flash)]
       ↓
[output_validation (Schema validation & repair)]
       ↓
     [END]
```

---

## 2. Core Agent Nodes & Functions

1. **`policy_retrieval`**: Conducts semantic context RAG matching from the PDF configuration settings.
2. **`receipt_verification`**: Analyzes receipt attachments for each transaction (flagged missing if category cost > $25 or category is airfare/lodging and no file is attached).
3. **`per_diem_checker`**: Calculates meal line sums against the daily cap.
4. **`lodging_checker`**: Calculates lodging hotel night costs against the limit.
5. **`ground_transport_checker`**: Calculates ground transport expenses per day against the cap.
6. **`airfare_validation`**: Audits airfare descriptions for Business or First class exceptions.
7. **`duplicate_detector`**: Audits overlapping employee travel dates and duplicate expense costs.
8. **`compliance_agent`**: Evaluates general company rules (such as late submission outside the 30-day window).
9. **`threshold_agent`**: Assigns the audit to approval tiers (AUTO, MANAGER, or DIRECTOR/MANUAL).
10. **`decision_agent`**: Synthesizes the results of all validation nodes and queries Gemini 2.5 Flash to output a final audit decision structured response.
11. **`output_validation`**: Validates the schema of the decision dictionary, falling back to a deterministic pythonic rule-engine if schema compliance validation fails.

---

## 3. LangGraph Execution Trace Evidence (From Database)

Below are the actual execution steps and nodes processed for the claims, as verified from `agent_logs`:

### CLM-001 (A. Rivera) Execution Trace
1. `[Policy Retrieval Agent]`: Initiating policy search for claim CLM-001. Found citations: `POL-PD-02`, `POL-PD-01`, `POL-PD-03`, `POL-AIR-01`, `POL-CAT-02`, `POL-RCT-02`, `POL-RCT-01`, `POL-TIME-01`.
2. `[Receipt Verification Agent]`: Verifying receipt attachments. Verdict: All required receipts present.
3. `[Per Diem Checker Agent]`: Validating meals daily cap. Verdict: Approved $180.00, Deducted $0.00.
4. `[Lodging Checker Agent]`: Validating nightly lodging limit. Verdict: Approved $360.00, Deducted $0.00.
5. `[Airfare Validation Agent]`: Evaluating airfare class. Verdict: Economy class compliant.
6. `[Duplicate Detector Agent]`: Searching database records. Verdict: No duplicates or date overlaps found.
7. `[Compliance Agent]`: Evaluating submission timeliness. Verdict: Fully compliant.
8. `[Approval Threshold Agent]`: Assessing tier limits. Verdict: Tier MANAGER ($1,110.00 approved).
9. `[Decision Agent]`: Querying Gemini LLM. Verdict: `APPROVE` decision returned.
10. `[Output Validation Agent]`: Validating schema. Verdict: Complies with schema.

### CLM-003 (C. Nakamura) Execution Trace
1. `[Lodging Checker Agent]`: Validating nightly lodging limit. Verdict: Approved $400.00, Deducted $100.00 (Exceeded $200 nightly limit on $250 room cost).
2. `[Approval Threshold Agent]`: Assessing tier limits. Verdict: Tier MANAGER ($840.00 approved).
3. `[Decision Agent]`: Querying Gemini LLM. Verdict: `PARTIAL_APPROVE` decision returned.

### CLM-004 (D. Fischer) Execution Trace
1. `[Receipt Verification Agent]`: Missing required receipts (Hotel receipt missing).
2. `[Airfare Validation Agent]`: Business class airfare exception detected ($2,400.00 international business fare).
3. `[Approval Threshold Agent]`: Verdict: Tier DIRECTOR_MANUAL (Approved amount of $2,800.00 exceeds $2,000 Manager threshold limit).
4. `[Decision Agent]`: Querying Gemini LLM. Verdict: `MANUAL_REVIEW` decision returned.
