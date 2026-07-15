import React from 'react';
import { ShieldCheck, Cpu, Code2, Network, Wrench, Sparkles, BookOpen } from 'lucide-react';

export default function About() {
  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pl-72">
      
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">System Architecture</h1>
        <p className="text-gray-400 mt-1">Under the hood of the HCLTech AI Travel Reimbursement Auditing Agent.</p>
      </div>

      {/* Grid boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Box 1: Multi-Agent Workflow */}
        <div className="glass-card p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-3 border-b border-white/5 pb-3">
            <Network className="h-6 w-6 text-primary-400" />
            <h3 className="text-lg font-bold text-white">LangGraph Orchestration Graph</h3>
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            The application relies on a stateful multi-agent execution pipeline implemented using 
            <span className="text-primary-400 font-semibold"> LangGraph</span>. Instead of a single model call, 
            the claim executes sequentially through 11 validation nodes.
          </p>
          <div className="bg-[#0a0c16]/50 p-4 rounded-xl border border-white/5 space-y-2 text-[11px] font-mono text-gray-400">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
              <span>1. policy_retrieval (Vector RAG lookup)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
              <span>2. receipt_verification (Receipt attached checks)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
              <span>3-5. per_diem_checker, lodging, ground caps</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
              <span>6. airfare_validation (Booking class limits)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
              <span>7. duplicate_detector (Date/item scans)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
              <span>8. compliance_agent (Submission window check)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
              <span>9. threshold_agent (Auto/Manager delegation tiers)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-purple-500" />
              <span>10. decision_agent (Gemini LLM synthesis)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>11. output_validation (Strict JSON check)</span>
            </div>
          </div>
        </div>

        {/* Box 2: RAG Pipeline */}
        <div className="glass-card p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-3 border-b border-white/5 pb-3">
            <BookOpen className="h-6 w-6 text-emerald-400" />
            <h3 className="text-lg font-bold text-white">Hybrid Semantic Vector RAG</h3>
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            The Vector Store indexes markdown headers and bullet points. It embeds them using Gemini's 
            <span className="text-emerald-400 font-semibold"> text-embedding-004</span> and saves a local JSON cache. 
            If the embedding service is offline or throws quota limits, the store falls back to a 
            <span className="text-emerald-400 font-semibold"> TF-IDF term frequency-overlap search</span>, ensuring high availability.
          </p>
          <div className="bg-[#0a0c16]/50 p-4 rounded-xl border border-white/5 space-y-2 text-[11px] text-gray-400">
            <div className="flex justify-between">
              <span>Embedding Model:</span>
              <span className="font-semibold text-white">text-embedding-004</span>
            </div>
            <div className="flex justify-between">
              <span>Similarity Metric:</span>
              <span className="font-semibold text-white">Cosine Similarity</span>
            </div>
            <div className="flex justify-between">
              <span>Cache Location:</span>
              <span className="font-mono text-white">data/policy_embeddings.json</span>
            </div>
            <div className="flex justify-between">
              <span>RAG Chunk Count:</span>
              <span className="font-semibold text-white">7 Distinct Sections</span>
            </div>
          </div>
        </div>

        {/* Box 3: LLM Integration */}
        <div className="glass-card p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-3 border-b border-white/5 pb-3">
            <Cpu className="h-6 w-6 text-purple-400" />
            <h3 className="text-lg font-bold text-white">Gemini 2.5 Flash Synthesis</h3>
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            For final decision logic and reasoning generation, the Decision Agent constructs a dense context payload, combining RAG-retrieved policy text and math calculations. 
            It calls the Gemini 2.5 Flash API requesting a strictly formatted JSON response structure matching the Pydantic schema `ClaimAnalysisResponse`.
          </p>
          <div className="bg-[#0a0c16]/50 p-4 rounded-xl border border-white/5 space-y-2 text-[11px] text-gray-400">
            <div className="flex justify-between">
              <span>LLM Model:</span>
              <span className="font-semibold text-white">gemini-2.5-flash</span>
            </div>
            <div className="flex justify-between">
              <span>Response Format:</span>
              <span className="font-semibold text-white">Structured JSON Schema</span>
            </div>
            <div className="flex justify-between">
              <span>Default Temperature:</span>
              <span className="font-semibold text-white">0.1 (Deterministic)</span>
            </div>
            <div className="flex justify-between font-bold text-emerald-400 mt-2">
              <span>Fallback Protection:</span>
              <span>Enabled (Rule-based Decision solver)</span>
            </div>
          </div>
        </div>

        {/* Box 4: Specialized Audit Tools */}
        <div className="glass-card p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-3 border-b border-white/5 pb-3">
            <Wrench className="h-6 w-6 text-cyan-400" />
            <h3 className="text-lg font-bold text-white">8 Programmatic Audit Tools</h3>
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            Rather than relying solely on fuzzy LLM mathematics (which is prone to calculation hallucination), we delegate calculations to programmatic tools. The LLM acts as the synthesiser, audit writer, and exception judge.
          </p>
          <div className="grid grid-cols-2 gap-3 text-[11px] text-gray-400">
            <div className="p-2.5 bg-white/2 rounded-lg border border-white/5">
              <span className="font-bold text-white block">limit_checker</span>
              Daily meal caps validator.
            </div>
            <div className="p-2.5 bg-white/2 rounded-lg border border-white/5">
              <span className="font-bold text-white block">hotel_checker</span>
              Nightly hotel caps validator.
            </div>
            <div className="p-2.5 bg-white/2 rounded-lg border border-white/5">
              <span className="font-bold text-white block">receipt_check</span>
              Verification of receipts.
            </div>
            <div className="p-2.5 bg-white/2 rounded-lg border border-white/5">
              <span className="font-bold text-white block">duplicate_check</span>
              History overlapping scanner.
            </div>
          </div>
        </div>

      </div>

      {/* Corporate compliance disclaimer */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-primary-500/10 to-purple-600/10 border border-white/10 flex items-center gap-5">
        <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-primary-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shrink-0">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="text-xs">
          <span className="font-bold text-white text-sm">Regulatory Audit Disclaimer</span>
          <p className="text-gray-400 mt-1">This compliance system is constructed in accordance with the HCLTech global business travel reimbursement framework. Agent validations do not constitute final financial authorization; all decisions are subject to corporate audit overrides.</p>
        </div>
      </div>

    </div>
  );
}
