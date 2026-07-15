# AI-Powered Travel Reimbursement Approval Agent

An enterprise-grade, compliance-auditing platform utilizing a stateful multi-agent LangGraph workflow, custom RAG vector indexing, and Gemini 2.5 Flash. The platform automatically reviews employee travel reimbursement claims, validates expenses against structured policies, applies per-diem/nightly caps, scans for duplicates, and assigns a final compliance decision (Approve, Partial Approve, Reject, or route to Manual Review).

---

## 📖 Project Overview

Managing corporate travel expenses manually is slow, error-prone, and susceptible to policy leaks. This project solves these challenges by combining programmatic validations with Generative AI reasoning:
- **Programmatic Rules** check exact constraints (e.g., duplicate receipts, date overlaps, exact per-diem limits).
- **RAG Vector Store** queries semantic context from PDF guidelines (such as `travel_policy.pdf`) using cosine similarity embeddings.
- **Stateful Multi-Agent Graph (LangGraph)** routes claims sequentially through validation nodes, synthesizing rules and semantic context into a structured final decision payload.
- **Enterprise Demo Stack** includes a React (TS + Vite + Tailwind/MUI) dashboard alongside a FastAPI backend running SQLite.

---

## 🎨 Key Features

- **Multi-Agent Stateful Workflow**: Powered by LangGraph to orchestrate 11 verification checkpoints.
- **Dynamic Policy RAG Search**: Extracts page-by-page policy requirements from `travel_policy.pdf` with embedding-based lookup and safe fallback query matching.
- **Dynamic Caps Editor**: Live settings dashboard allowing compliance admins to adjust daily meal caps, nightly lodging limits, and receipt thresholds in real-time.
- **JSON & CSV Claim Intake**: Supports batch CSV spreadsheets and structured JSON claim ingestion.
- **Fail-Safe Programmatic Engine**: If LLM connections fail, the system falls back to rule-based evaluation, ensuring 100% availability.
- **SSO Authentication Demo**: Secure JWT-based session security with mock credential mapping.

---

## 📐 Architecture Diagram

The claim auditing graph coordinates decisions through 11 sequential validation steps:

```mermaid
graph TD
    A[Claim Intake: JSON/CSV] --> B[1. policy_retrieval_agent]
    B --> C[2. receipt_verification]
    C --> D[3. meal_limit_checker]
    D --> E[4. lodging_limit_checker]
    E --> F[5. ground_transport_checker]
    F --> G[6. airfare_class_validation]
    G --> H[7. duplicate_detector]
    H --> I[8. compliance_agent]
    I --> J[9. threshold_agent]
    J --> K[10. decision_agent Gemini LLM]
    K --> L[11. output_validation_agent]
    L --> M{Result Valid?}
    M -- Yes --> N[Write to DB & Return Audit Outcome]
    M -- No (Fallback) --> O[Run Programmatic Solver]
    O --> N

    subgraph "Knowledge & Data Layer"
        V[(Vector DB / Local Embeddings)]
        DBS[(SQLite DB / SQLAlchemy)]
        P[PDF Parser - pypdf]
        V -.-> B
        DBS -.-> H
    end
```

---

## 💻 Tech Stack

- **Backend**: FastAPI, Uvicorn, Python 3.11+, SQLAlchemy, SQLite, Pydantic, ReportLab (for PDF generation).
- **Agents & AI**: LangGraph, Google GenAI SDK (Gemini 2.5 Flash), Vector RAG.
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Material UI (MUI), Zustand (State), Recharts (Analytics), Axios.
- **Containerization**: Docker, Docker Compose.

---

## 📁 Repository Structure

```
├── .env.example                # Template for environment settings
├── .gitignore                  # Git ignore rules
├── Dharmendra_Chaudhary.ipynb  # Self-contained compliance validation notebook
├── Dockerfile.backend          # Docker recipe for python backend
├── Dockerfile.frontend         # Docker recipe for React client build
├── docker-compose.yml          # Container orchestrator
├── LICENSE                     # MIT License file
├── README.md                   # Project documentation
├── api_test_report.md          # API endpoints verification report
├── requirements.txt            # Python backend dependencies
├── package.json                # Vite project dependencies
├── app/                        # FastAPI Backend Application
│   ├── main.py                 # Application bootstrapper
│   ├── config.py               # Pydantic environment configurations
│   ├── agents/                 # LangGraph logic and graph definition
│   │   ├── state.py
│   │   └── workflow.py         # 11-node state graph
│   ├── api/                    # API router directories
│   │   ├── agents_router.py
│   │   ├── auth_router.py
│   │   ├── claims_router.py
│   │   └── dashboard_router.py
│   ├── data/                   # Travel policy guidelines and PDF data
│   │   ├── travel_policy.md
│   │   └── travel_policy.pdf
│   ├── database/               # Database context, tables, and CRUD
│   │   ├── db.py
│   │   ├── models.py
│   │   └── crud.py
│   ├── schemas/                # Pydantic response models
│   │   ├── auth.py
│   │   └── claims.py
│   ├── services/               # Cryptography and JWT auth
│   │   └── auth_service.py
│   └── tools/                  # Mathematical validation tool scripts
│       ├── approval_matrix.py
│       ├── date_validator.py
│       ├── duplicate_check.py
│       ├── hotel_limit_checker.py
│       ├── limit_checker.py
│       ├── ground_transport.py
│       ├── output_schema_validator.py
│       └── policy_lookup.py
├── src/                        # React Frontend Application (Vite + TS)
│   ├── main.tsx                # App entryway
│   ├── App.tsx                 # Router mapping
│   ├── App.css
│   ├── index.css               # Core Tailwind directives
│   ├── components/             # Reusable widgets (e.g., Sidebar)
│   ├── pages/                  # Views (Dashboard, Live Agent Exec, etc.)
│   │   ├── Claims.tsx
│   │   ├── Dashboard.tsx
│   │   ├── Login.tsx
│   │   ├── PolicyViewer.tsx
│   │   └── UploadClaim.tsx
│   ├── services/               # Axios connection setup
│   ├── store/                  # Zustand authentication state
│   ├── theme/                  # MUI styling parameters
│   └── types/                  # Shared TypeScript interfaces
```

---

## 🚀 Installation & Setup

### ⚙️ Environment Configuration

Before launching the local server or Docker containers, copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

Open `.env` and configure:
```ini
HOST=0.0.0.0
PORT=8000
GEMINI_API_KEY=your_gemini_api_key_here
JWT_SECRET=your_jwt_secret_key_here
DATABASE_URL=sqlite:///./travel_reimbursement.db
```

---

### 🐍 Backend Setup (FastAPI)

Prerequisites: **Python 3.11+**

1. Create and activate a virtual environment:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate
   ```
2. Install python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the uvicorn development server:
   ```bash
   uvicorn app.main:app --reload
   ```
   *Note: On startup, the backend generates `travel_policy.pdf` automatically if missing and creates/seeds the database with default compliance policies and 5 sample claims.*

---

### ⚛️ Frontend Setup (React)

Prerequisites: **Node.js 22+**

1. Install dependencies:
   ```bash
   npm install
   ```
2. Launch Vite development server:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:5173](http://localhost:5173) in your browser.

---

### 🐳 Docker Compose Setup

To run the frontend, backend, and database in containerized environments:

1. Build and run containers:
   ```bash
   docker compose up --build
   ```
2. Access points:
   - **React Application**: [http://localhost:5173](http://localhost:5173)
   - **FastAPI API Documentation (Swagger UI)**: [http://localhost:8000/docs](http://localhost:8000/docs)
   - **Default Credentials**: `admin` / `admin123` *(Click "Fill Demo Credentials" on the login screen to auto-fill)*

---

## 📓 Notebook Execution

The repository contains `Dharmendra_Chaudhary.ipynb` in the root folder, which implements the full agentic auditing pipeline in a single, top-to-bottom executable notebook.

To run the notebook:
1. Open `Dharmendra_Chaudhary.ipynb` in Jupyter Notebook, VS Code, or Google Colab.
2. Select a kernel with Python 3.11+ active.
3. Make sure `.env` containing your `GEMINI_API_KEY` is present in the workspace root.
4. Run all cells. The notebook will:
   - Detect and auto-install missing packages (`google-genai`, `langgraph`, etc.).
   - Initialize and seed the SQLite tables.
   - Run the 11-node state graph against claims `CLM-001` to `CLM-005`.
   - Render structured compliance payloads and generate inline analysis plots.

---

## 📡 API Documentation

### Authentication Endpoints
- `POST /api/auth/login`: Signs in compliance users and yields JWT bearer tokens.
- `GET /api/auth/me`: Retrieves current active session details.

### Claims Management Endpoints
- `GET /api/claims`: Lists all claims in the database registry.
- `GET /api/claims/{claim_id}`: Retrieves details of a specific claim.
- `POST /api/claims/create`: Inserts a new claim payload manually.
- `POST /api/claims/upload`: Accepts a CSV file or JSON file to batch ingest new claims.
- `POST /api/claims/{claim_id}/analyze`: Triggers the LangGraph validation workflow for a claim.
- `POST /api/claims/{claim_id}/override`: Allows human auditors to override agent decisions.

### Policy Rules Endpoints
- `GET /api/claims/policies`: Gets active company policies (meal caps, limits, submission delay windows).
- `POST /api/claims/policies`: Updates default policy rules dynamically.
- `GET /api/claims/policies/search`: Runs RAG queries against policies, returning vector similarities.

### Agents Logging Endpoints
- `GET /api/agents/logs`: Streams execution logs and intermediate payloads from LangGraph nodes.

---

## 📈 Sample Outputs

Below are the audited compliance decisions generated by the LangGraph engine for the default seeded database claims:

| Claim ID | Employee Name | Total Claimed | Approved Amount | Deducted Amount | Final Decision | Reason / Exceptions Identified |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CLM-001** | A. Rivera | $1,110.00 | $1,110.00 | $0.00 | **APPROVE** | Fully compliant. Routed for Manager approval due to value ($1,110.00). |
| **CLM-002** | B. Osei | $380.00 | $0.00 | $380.00 | **REJECT** | Ineligible expenses claimed (Spa: $300, Minibar: $80) under POL-CAT-02. |
| **CLM-003** | C. Nakamura | $940.00 | $840.00 | $100.00 | **PARTIAL_APPROVE** | Lodging claimed ($250/night) exceeded nightly limit ($200/night). Deducted $100.00. |
| **CLM-004** | D. Fischer | $3,000.00 | $0.00 | $0.00 | **MANUAL_REVIEW** | Exceeds agent limit ($3,000 > $2,000), uses business-class airfare, and lodging receipt is missing. |
| **CLM-005** | E. Haddad | $220.00 | $0.00 | $0.00 | **MANUAL_REVIEW** | Single meal expense ($220.00) exceeds receipt threshold ($25.00) and is missing a receipt. |

---

## 📸 Screenshots

The web application provides interactive views to manage and execute the agentic workflow:

1. **Compliance Dashboard**: Visually displays financial indicators, decision ratios (Approve vs. Reject), and overall reimbursement summaries.
2. **Claims Registry**: Lists all active cases, detailing amounts claimed, approved sums, and their state (Pending vs. Analyzed).
3. **Claim Ingestion Portal**: Drag-and-drop utility for processing CSV spreadsheets and testing claims with inline JSON editors.
4. **Interactive RAG Policy Lookup**: Compliance query interface to search policy guidelines.
5. **Agent Execution Control**: Live execution stream showing active nodes in the LangGraph state machine, displaying intermediate logs in real-time.

*(UI assets can be found in the [src/assets/](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/src/assets/) folder)*

---

## 🚀 Future Enhancements

- **Receipt OCR Integration**: Incorporate multimodal LLM capabilities to scan receipt images directly and verify descriptions/merchant names.
- **Multicurrency Processing**: Support dynamic exchange rate lookup for international business travel expenses.
- **Corporate System Sync**: Integration hooks for SAP, Workday, or Concur.

---

## 📄 License

Distributed under the MIT License. See [LICENSE](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/LICENSE) for details.
