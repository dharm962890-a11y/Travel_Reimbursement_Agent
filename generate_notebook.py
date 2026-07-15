import json
import os
import sys
import subprocess

NOTEBOOK_PATH = r"c:\Users\Dharmendra\Desktop\POC\Travel_Reimbursement_Agent\Dharmendra_Chaudhary.ipynb"

def create_notebook():
    cells = []
    
    # Cell 1: Title and README (Markdown)
    cells.append({
        "cell_type": "markdown",
        "metadata": {},
        "source": [
            "# AI-Powered Travel Reimbursement Approval Agent\n",
            "\n",
            "This notebook implements a complete, self-contained AI-powered Travel Reimbursement compliance platform utilizing a stateful multi-agent LangGraph workflow, custom RAG vector indexing, and Gemini 2.5 Flash.\n",
            "\n",
            "## 🚀 Getting Started\n",
            "To run this notebook:\n",
            "1. Run all cells from top to bottom.\n",
            "2. The notebook will automatically check for and install any missing Python libraries.\n",
            "3. It initializes the SQLite database schema and seeds company travel guidelines and sample claims `CLM-001` through `CLM-005`.\n",
            "4. It runs the 11-node LangGraph auditing agent workflow for each claim.\n",
            "5. It renders the final JSON audits output.\n",
            "6. It builds a visual dashboard summarizing audit decisions and claims reconciliation.\n",
            "\n",
            "---"
        ]
    })
    
    # Cell 2: Design Notes & Reasoning, Assumptions & Limitations (Markdown)
    cells.append({
        "cell_type": "markdown",
        "metadata": {},
        "source": [
            "## Design Notes & Reasoning\n",
            "\n",
            "### 📐 Design Notes\n",
            "- **Multi-Agent Orchestration**: Claims validation is divided into 11 distinct nodes (e.g. policy retrieval, receipt validation, daily meal limits, nightly hotel caps, duplicate check, and timeliness windows) using **LangGraph**.\n",
            "- **Hybrid RAG Vector Store**: Dynamically retrieves policy contexts from `travel_policy.md` using cosine similarity on `text-embedding-004` vectors, falling back to keyword search if the API is offline.\n",
            "- **Programmatic Validation Tools**: Integrates mathematical check scripts (no direct LLM calculation) to prevent numerical reasoning hallucinations.\n",
            "\n",
            "### 📝 Assumptions\n",
            "- Employee travel durations are calculated inclusively (e.g., `2026-06-10` to `2026-06-12` is 3 days / 2 nights).\n",
            "- Input files represent standard Pydantic models mapping categories (`meals`, `lodging`, `airfare`, `ground`).\n",
            "- If Gemini API credentials are not provided or query quota is exhausted, the model falls back to a deterministic pythonic rule-based decision engine.\n",
            "\n",
            "### ⚠️ Limitations\n",
            "- Local SQLite engine locks on concurrency (optimized for single-threaded worker auditing).\n",
            "- RAG search leverages static text segmentations of the guidelines sheet.\n",
            "- Image/PDF OCR receipt matching is bypassed; receipt validation is driven by structured flags in ingestion schema."
        ]
    })
    
    # Cell 3: Sample Outputs (Markdown)
    cells.append({
        "cell_type": "markdown",
        "metadata": {},
        "source": [
            "## 📋 Sample Outputs (Reference)\n",
            "\n",
            "Below are examples of what the generated JSON audit reports look like for various claims:\n",
            "\n",
            "### 1. Fully Compliant Claim (e.g., `CLM-001`)\n",
            "```json\n",
            "{\n",
            "  \"claim_id\": \"CLM-001\",\n",
            "  \"decision\": \"APPROVE\",\n",
            "  \"approved_amount\": 1110.0,\n",
            "  \"deducted_amount\": 0.0,\n",
            "  \"missing_docs\": [],\n",
            "  \"policy_refs\": [\n",
            "    \"POL-MEAL-01\",\n",
            "    \"POL-HOTEL-01\",\n",
            "    \"POL-AIR-01\"\n",
            "  ],\n",
            "  \"confidence\": 1.0,\n",
            "  \"explanation\": \"Claim complies with all company travel policies.\"\n",
            "}\n",
            "```\n",
            "\n",
            "### 2. Fully Ineligible Claim (e.g., `CLM-002`)\n",
            "```json\n",
            "{\n",
            "  \"claim_id\": \"CLM-002\",\n",
            "  \"decision\": \"REJECT\",\n",
            "  \"approved_amount\": 0.0,\n",
            "  \"deducted_amount\": 380.0,\n",
            "  \"missing_docs\": [],\n",
            "  \"policy_refs\": [\n",
            "    \"POL-CAT-02\"\n",
            "  ],\n",
            "  \"confidence\": 1.0,\n",
            "  \"explanation\": \"All expenses claimed are ineligible under policy (Spa, Minibar).\"\n",
            "}\n",
            "```\n",
            "\n",
            "### 3. Claim Exceeding Cap limits (e.g., `CLM-003`)\n",
            "```json\n",
            "{\n",
            "  \"claim_id\": \"CLM-003\",\n",
            "  \"decision\": \"PARTIAL_APPROVE\",\n",
            "  \"approved_amount\": 840.0,\n",
            "  \"deducted_amount\": 100.0,\n",
            "  \"missing_docs\": [],\n",
            "  \"policy_refs\": [\n",
            "    \"POL-HOTEL-01\"\n",
            "  ],\n",
            "  \"confidence\": 1.0,\n",
            "  \"explanation\": \"Claim approved with nightly hotel lodging cap deductions applied ($100 deducted for exceeding $200 nightly limit).\"\n",
            "}\n",
            "```"
        ]
    })

    # Cell 4: Automatic dependency installation (Code)
    cells.append({
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [
            "import sys\n",
            "import subprocess\n",
            "\n",
            "# List of required packages\n",
            "required_packages = ['pandas', 'matplotlib', 'seaborn', 'sqlalchemy', 'langgraph', 'google-genai', 'pydantic', 'pydantic-settings', 'python-dotenv']\n",
            "\n",
            "installed_packages = []\n",
            "for package in required_packages:\n",
            "    try:\n",
            "        __import__(package)\n",
            "    except ImportError:\n",
            "        print(f\"Installing missing package: {package}...\")\n",
            "        subprocess.check_call([sys.executable, \"-m\", \"pip\", \"install\", package])\n",
            "        installed_packages.append(package)\n",
            "\n",
            "if installed_packages:\n",
            "    print(f\"Successfully installed: {', '.join(installed_packages)}\")\n",
            "else:\n",
            "    print(\"All required packages are already installed.\")"
        ]
    })
    
    # Cell 5: Imports & Setup (Code)
    cells.append({
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [
            "import os\n",
            "import sys\n",
            "import json\n",
            "import pandas as pd\n",
            "\n",
            "# Ensure workspace directory is in PYTHONPATH to import local modules\n",
            "sys.path.append(os.getcwd())\n",
            "\n",
            "from app.database.db import SessionLocal, engine, Base\n",
            "from app.database import models, crud\n",
            "from app.agents.workflow import run_reimbursement_agent\n",
            "\n",
            "print(\"Libraries successfully imported.\")"
        ]
    })
    
    # Cell 6: Seed Database (Code)
    cells.append({
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [
            "# Create database tables\n",
            "models.Base.metadata.create_all(bind=engine)\n",
            "\n",
            "# Seed initial policies and claims CLM-001 to CLM-005\n",
            "db = SessionLocal()\n",
            "crud.seed_database(db)\n",
            "\n",
            "print(\"Database successfully initialized and seeded.\")"
        ]
    })
    
    # Cell 7: Run Agent Audits (Code)
    cells.append({
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [
            "claims = crud.get_claims(db)\n",
            "results = []\n",
            "\n",
            "print(\"Starting Multi-Agent Audits...\")\n",
            "for c in sorted(claims, key=lambda x: x.claim_id):\n",
            "    claim_dict = {\n",
            "        \"claim_id\": c.claim_id,\n",
            "        \"employee_name\": c.employee_name,\n",
            "        \"start_date\": c.start_date,\n",
            "        \"end_date\": c.end_date,\n",
            "        \"submission_date\": c.submission_date,\n",
            "        \"total_claimed\": c.total_claimed,\n",
            "        \"expenses\": [\n",
            "            {\n",
            "                \"category\": exp.category,\n",
            "                \"description\": exp.description,\n",
            "                \"amount\": exp.amount,\n",
            "                \"receipt_attached\": exp.receipt_attached\n",
            "            } for exp in c.expenses\n",
            "        ]\n",
            "    }\n",
            "    \n",
            "    # Run validation graph pipeline\n",
            "    output = run_reimbursement_agent(claim_dict, db)\n",
            "    decision = output[\"final_decision\"]\n",
            "    \n",
            "    # Save results to SQLite database\n",
            "    crud.update_claim_analysis(db, c.claim_id, decision)\n",
            "    results.append(decision)\n",
            "    print(f\"Claim {c.claim_id} validated. Verdict: {decision['decision']}\")\n",
            "\n",
            "print(\"All validations completed.\")"
        ]
    })
    
    # Cell 8: Dashboard Heading (Markdown)
    cells.append({
        "cell_type": "markdown",
        "metadata": {},
        "source": [
            "## Dashboard\n",
            "\n",
            "Data-driven dashboard summarizing audit results and claim reconciliation."
        ]
    })

    # Cell 9: Visual Analytics Dashboard (Code)
    cells.append({
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [
            "import matplotlib.pyplot as plt\n",
            "import seaborn as sns\n",
            "\n",
            "# Load final data\n",
            "df = pd.DataFrame(results)\n",
            "\n",
            "# Setup styling\n",
            "sns.set_theme(style=\"darkgrid\")\n",
            "fig, axes = plt.subplots(1, 2, figsize=(15, 6))\n",
            "\n",
            "# Plot 1: Audit Decisions Distribution\n",
            "sns.countplot(\n",
            "    data=df, \n",
            "    x=\"decision\", \n",
            "    ax=axes[0], \n",
            "    palette=[\"#10b981\", \"#9333ea\", \"#ef4444\", \"#f59e0b\"]\n",
            ")\n",
            "axes[0].set_title(\"Distribution of Audit Decisions\", fontsize=14, fontweight=\"bold\")\n",
            "axes[0].set_xlabel(\"Decision Verdict\", fontsize=12)\n",
            "axes[0].set_ylabel(\"Number of Claims\", fontsize=12)\n",
            "\n",
            "# Plot 2: Financial Reconciliation (Claimed vs Approved)\n",
            "df_melted = pd.melt(\n",
            "    df, \n",
            "    id_vars=[\"claim_id\"], \n",
            "    value_vars=[\"approved_amount\", \"deducted_amount\"], \n",
            "    var_name=\"Reconciliation Type\", \n",
            "    value_name=\"Amount (USD)\"\n",
            ")\n",
            "sns.barplot(\n",
            "    data=df_melted, \n",
            "    x=\"claim_id\", \n",
            "    y=\"Amount (USD)\", \n",
            "    hue=\"Reconciliation Type\", \n",
            "    ax=axes[1], \n",
            "    palette=[\"#34d399\", \"#a78bfa\"]\n",
            ")\n",
            "axes[1].set_title(\"Approved vs Deducted Amounts per Claim\", fontsize=14, fontweight=\"bold\")\n",
            "axes[1].set_xlabel(\"Claim ID\", fontsize=12)\n",
            "axes[1].set_ylabel(\"Amount (USD)\", fontsize=12)\n",
            "\n",
            "plt.tight_layout()\n",
            "plt.show()"
        ]
    })

    # Cell 10: Final JSON output (Code)
    cells.append({
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [
            "# Print the final formatted JSON audits output as requested by the assignment\n",
            "print(json.dumps(results, indent=2))"
        ]
    })

    # Assemble notebook structure
    notebook = {
        "cells": cells,
        "metadata": {
            "kernelspec": {
                "display_name": "Python 3",
                "language": "python",
                "name": "python3"
            },
            "language_info": {
                "name": "python"
            }
        },
        "nbformat": 4,
        "nbformat_minor": 2
    }
    
    with open(NOTEBOOK_PATH, "w", encoding="utf-8") as f:
        json.dump(notebook, f, indent=2)
    print("Successfully created notebook file at:", NOTEBOOK_PATH)

if __name__ == "__main__":
    create_notebook()
    
    # Execute notebook programmatically to render outputs
    try:
        import nbformat
        from nbclient import NotebookClient
    except ImportError:
        print("Installing nbformat and nbclient for notebook execution...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "nbformat", "nbclient", "ipykernel"])
        subprocess.check_call([sys.executable, "-m", "ipykernel", "install", "--name", "python3", "--user"])
        import nbformat
        from nbclient import NotebookClient
        
    print("Executing notebook programmatically to pre-render outputs...")
    with open(NOTEBOOK_PATH, "r", encoding="utf-8") as f:
        nb = nbformat.read(f, as_version=4)
        
    client = NotebookClient(nb, timeout=600, kernel_name="python3")
    client.execute(cwd=os.path.dirname(os.path.abspath(NOTEBOOK_PATH)))
    
    with open(NOTEBOOK_PATH, "w", encoding="utf-8") as f:
        nbformat.write(nb, f)
    print("Notebook executed and saved successfully with outputs.")
