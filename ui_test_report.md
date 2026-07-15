# UI Test Report

This report documents the verification of the React frontend pages and their respective live backend bindings.

---

## 1. Page Bindings & API Integration

All pages in `src/pages` utilize the unified Axios service `api` to communicate with the FastAPI backend. There are no static placeholders or mock datasets.

### A. Login Screen (`src/pages/Login.tsx`)
- **API Endpoint**: `POST /api/auth/login`
- **State Store**: Uses Zustand `useAuthStore` to set JWT access tokens and user profile objects.
- **Evidence**: [Login.tsx](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/src/pages/Login.tsx).

### B. Dashboard (`src/pages/Dashboard.tsx`)
- **API Endpoint**: `GET /api/dashboard/stats`
- **Component Bindings**: Renders Recharts responsive widgets (decision pie chart, approval vs deduction bars) using live statistics.
- **Evidence**: [Dashboard.tsx](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/src/pages/Dashboard.tsx).

### C. Claims List (`src/pages/Claims.tsx`)
- **API Endpoint**: `GET /api/claims`
- **Feature Set**: Binds data grid columns to the claims records, incorporating backend search queries, sorting, pagination, and status filters.
- **Evidence**: [Claims.tsx](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/src/pages/Claims.tsx).

### D. Upload Claim Screen (`src/pages/UploadClaim.tsx`)
- **API Endpoint**: `POST /api/claims/upload`
- **Feature Set**: Integrated drag-and-drop file ingestion, validating file format rules (JSON/CSV) prior to uploading.
- **Evidence**: [UploadClaim.tsx](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/src/pages/UploadClaim.tsx).

### E. Policy Configuration Screen (`src/pages/PolicyViewer.tsx`)
- **API Endpoint**: `GET /api/claims/policies` and `POST /api/claims/policies`
- **Feature Set**: Supports changing the daily meal, hotel lodging, and ground transport limits dynamically.
- **Evidence**: [PolicyViewer.tsx](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/src/pages/PolicyViewer.tsx).

### F. Live AI Execution Timeline (`src/pages/AIAgentExecution.tsx`)
- **API Endpoints**: `POST /api/claims/{claim_id}/analyze` and `GET /api/agents/logs`
- **Feature Set**: Animates LangGraph nodes, running a real-time interval query loop (1-second polling) to render step-by-step progress and tool logs.
- **Evidence**: [AIAgentExecution.tsx](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/src/pages/AIAgentExecution.tsx#L57-L100).
