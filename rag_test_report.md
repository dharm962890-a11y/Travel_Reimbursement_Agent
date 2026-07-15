# RAG Test Report

This report documents the verification of the lightweight RAG retrieval pipeline used by the Policy Retrieval Agent.

---

## 1. Document Extraction & Chunking

The RAG pipeline operates on the dynamically generated PDF policy file:
- **PDF Location**: [travel_policy.pdf](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/app/data/travel_policy.pdf).
- **PDF Reader**: Utilizes `pypdf` to extract text page-by-page.
- **Section Segmentation**: Text is parsed and segmented dynamically into logical policy blocks (e.g., `1. Eligible & Ineligible Categories`, `2. Per-Diem & Category Limits`, etc.) using regular expression segmenters.
- **Evidence**: [policy_lookup.py:L29-L63](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/app/tools/policy_lookup.py#L29-L63).

---

## 2. Vector Indexing & Cosine Similarity

- **Embeddings Model**: Calls `text-embedding-004` to generate vectors if the Gemini API key is available.
- **Local Embedding Cache**: Cached vectors are stored in [policy_embeddings.json](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/app/data/policy_embeddings.json) to eliminate redundant API network calls on boot.
- **Retrieval Engine**:
  - If the Gemini API is online, search queries are embedded and compared against cached vector embeddings using a math cosine similarity lookup engine:
    $$\text{similarity} = \frac{\mathbf{v_1} \cdot \mathbf{v_2}}{\|\mathbf{v_1}\| \|\mathbf{v_2}\|}$$
  - If the API is offline, the retriever falls back to a normalized keyword match frequency lookup.
- **Evidence**: [policy_lookup.py:L119-L178](file:///c:/Users/Dharmendra/Desktop/POC/Travel_Reimbursement_Agent/app/tools/policy_lookup.py#L119-L178).

---

## 3. Grounding Context Citations Verified

When `policy_retrieval_agent` is called, it successfully retrieves the top 5 grounding blocks containing policy citations:
- **Cited IDs**: `POL-PD-01`, `POL-PD-02`, `POL-PD-03`, `POL-AIR-01`, `POL-RCT-01`, `POL-RCT-02`, `POL-TIME-01`, `POL-CAT-02`, `POL-CAT-01`.
- **Evidence**: Extracted logs show:
  > `[Policy Retrieval Agent]: Retrieved 5 grounding documents. Found citations: POL-PD-02, POL-PD-01, POL-PD-03, POL-AIR-01, POL-CAT-02, POL-PD-01, POL-CAT-01, POL-AIR-01, POL-RCT-02, POL-RCT-01, POL-TIME-01`
