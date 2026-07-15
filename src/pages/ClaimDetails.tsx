import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { 
  User, 
  Calendar, 
  DollarSign, 
  FileText, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  HelpCircle,
  Clock,
  Wrench,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { Claim } from '../types';

interface ClaimDetailsProps {
  claimId: string;
  onClose: () => void;
}

export default function ClaimDetails({ claimId, onClose }: ClaimDetailsProps) {
  const queryClient = useQueryClient();
  const [overrideDecision, setOverrideDecision] = useState('');
  const [overrideExplanation, setOverrideExplanation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load claim details
  const { data: claim, isLoading } = useQuery<Claim>({
    queryKey: ['claim-details', claimId],
    queryFn: async () => {
      const res = await api.get(`/api/claims/${claimId}`);
      return res.data;
    }
  });

  // Override mutation
  const overrideMutation = useMutation({
    mutationFn: async (payload: { decision: string, explanation: string }) => {
      const formData = new FormData();
      formData.append('decision', payload.decision);
      formData.append('explanation', payload.explanation);
      return await api.post(`/api/claims/${claimId}/override`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['claim-details', claimId] });
      queryClient.invalidateQueries({ queryKey: ['claims-registry'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setOverrideDecision('');
      setOverrideExplanation('');
    }
  });

  const handleOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideDecision) return;
    setIsSubmitting(true);
    try {
      await overrideMutation.mutateAsync({
        decision: overrideDecision,
        explanation: overrideExplanation
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading || !claim) {
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-3">
        <div className="h-8 w-8 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
        <p className="text-gray-400 text-sm">Retrieving audit timeline...</p>
      </div>
    );
  }

  // Parse list values
  const policyRefs = claim.policy_refs ? claim.policy_refs.split(',').filter(Boolean) : [];
  const toolsUsed = claim.tools_used ? claim.tools_used.split(',').filter(Boolean) : [];
  const confidenceScore = claim.confidence !== undefined ? claim.confidence : 1.0;
  
  // Custom styled gauge chart values
  const strokeDashOffset = 100 - (confidenceScore * 100);

  return (
    <div className="p-6 space-y-8">
      
      {/* 1. Decision Header */}
      <div className="p-6 rounded-2xl bg-white/2 border border-white/5 flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">AI Audit Verdict</p>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            {claim.decision ? (
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-bold ${
                claim.decision === 'APPROVE' 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                  : claim.decision === 'PARTIAL_APPROVE'
                  ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                  : claim.decision === 'REJECT'
                  ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              }`}>
                {claim.decision.replace('_', ' ')}
              </span>
            ) : (
              <span className="text-gray-500 font-bold">UNAUDITED</span>
            )}
          </h3>
        </div>

        {/* Confidence score gauge */}
        <div className="flex items-center gap-3">
          <div className="relative h-16 w-16">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-white/5"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-primary-500 gauge-path"
                strokeWidth="3.5"
                strokeDasharray="100"
                style={{ '--target-offset': strokeDashOffset } as React.CSSProperties}
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
              {Math.round(confidenceScore * 100)}%
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">AI Confidence</p>
            <p className="text-xs text-gray-300 font-medium">Model certainty score</p>
          </div>
        </div>
      </div>

      {/* 2. Employee and Trip Details */}
      <div className="grid grid-cols-2 gap-6">
        <div className="glass-card p-4 rounded-xl flex items-center gap-4">
          <div className="h-10 w-10 rounded-lg bg-primary-500/10 flex items-center justify-center text-primary-400">
            <User className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Claimant</p>
            <p className="text-sm font-bold text-white">{claim.employee_name}</p>
          </div>
        </div>

        <div className="glass-card p-4 rounded-xl flex items-center gap-4">
          <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Travel Dates</p>
            <p className="text-xs text-gray-300 font-medium">{claim.start_date} to {claim.end_date}</p>
          </div>
        </div>
      </div>

      {/* 3. Expense Ledger */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <FileText className="h-4 w-4 text-gray-400" />
          <span>Claimed Expense Ledger</span>
        </h4>
        <div className="border border-white/5 rounded-xl overflow-hidden bg-white/1">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-white/3 text-gray-400 border-b border-white/5 font-semibold">
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-right">Claimed</th>
                <th className="py-3 px-4 text-center">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-gray-300">
              {claim.expenses.map((item, idx) => (
                <tr key={idx} className="hover:bg-white/2 transition">
                  <td className="py-3 px-4 font-semibold text-white capitalize">{item.category}</td>
                  <td className="py-3 px-4 text-gray-400">{item.description}</td>
                  <td className="py-3 px-4 text-right font-medium">${item.amount.toFixed(2)}</td>
                  <td className="py-3 px-4 text-center">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                      item.receipt_attached 
                        ? 'bg-emerald-500/10 text-emerald-400' 
                        : 'bg-red-500/10 text-red-400'
                    }`}>
                      {item.receipt_attached ? 'Attached' : 'Missing'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Financial Calculations Breakdown */}
      <div className="glass-card p-5 rounded-2xl space-y-4">
        <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 border-b border-white/5 pb-3">
          <DollarSign className="h-4.5 w-4.5 text-primary-400" />
          <span>Audited Reconcilement</span>
        </h4>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-400">Total Claimed Amount:</span>
            <span className="font-semibold text-white">${claim.total_claimed.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-purple-400">
            <span>Policy Limit Deductions:</span>
            <span className="font-bold">-${(claim.deducted_amount || 0.0).toFixed(2)}</span>
          </div>
          <div className="border-t border-white/5 my-2 pt-2 flex justify-between text-base font-bold">
            <span className="text-emerald-400">Net Approved Reimbursement:</span>
            <span className="text-emerald-400">${(claim.approved_amount || 0.0).toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* 5. AI Reasoning Explanation */}
      {claim.explanation && (
        <div className="glass-card p-5 rounded-2xl space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Zap className="h-4.5 w-4.5 text-primary-400" />
            <span>AI Reasoning & Justification</span>
          </h4>
          <p className="text-xs text-gray-300 leading-relaxed bg-[#11142c] p-4 rounded-xl border border-white/5">
            {claim.explanation}
          </p>
        </div>
      )}

      {/* 6. Cited Policy References & Tools Used */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Policies */}
        <div className="glass-card p-5 rounded-xl space-y-3">
          <h5 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Cited Policy Clauses</span>
          </h5>
          <div className="flex flex-wrap gap-2">
            {policyRefs.length > 0 ? (
              policyRefs.map((ref) => (
                <span 
                  key={ref} 
                  className="px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold"
                >
                  {ref}
                </span>
              ))
            ) : (
              <span className="text-xs text-gray-500">No rule citations recorded.</span>
            )}
          </div>
        </div>

        {/* Tools */}
        <div className="glass-card p-5 rounded-xl space-y-3">
          <h5 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Wrench className="h-4 w-4 text-purple-400" />
            <span>Agent Tools Triggered</span>
          </h5>
          <div className="flex flex-wrap gap-2">
            {toolsUsed.length > 0 ? (
              toolsUsed.map((tool) => (
                <span 
                  key={tool} 
                  className="px-2.5 py-1 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[10px] font-bold"
                >
                  {tool}
                </span>
              ))
            ) : (
              <span className="text-xs text-gray-500">No tools triggered.</span>
            )}
          </div>
        </div>

      </div>

      {/* 7. Manager Override Form */}
      <div className="border-t border-white/5 pt-6 space-y-4">
        <h4 className="text-sm font-bold text-white uppercase tracking-wider">Manager Decisions Override</h4>
        <form onSubmit={handleOverride} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setOverrideDecision('APPROVE')}
              className={`py-3 px-4 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                overrideDecision === 'APPROVE' 
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-md shadow-emerald-500/10' 
                  : 'bg-white/3 border-white/5 text-gray-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <CheckCircle className="h-4 w-4" />
              <span>Approve Claim</span>
            </button>
            <button
              type="button"
              onClick={() => setOverrideDecision('REJECT')}
              className={`py-3 px-4 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                overrideDecision === 'REJECT' 
                  ? 'bg-red-500/20 border-red-500 text-red-400 shadow-md shadow-red-500/10' 
                  : 'bg-white/3 border-white/5 text-gray-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <XCircle className="h-4 w-4" />
              <span>Reject Claim</span>
            </button>
          </div>

          {overrideDecision && (
            <div className="space-y-3 animate-in fade-in duration-200">
              <textarea
                required
                value={overrideExplanation}
                onChange={(e) => setOverrideExplanation(e.target.value)}
                placeholder="Provide details and override explanation for the audit trail..."
                className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-primary-500 placeholder-gray-600 min-h-[80px]"
              />
              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setOverrideDecision('');
                    setOverrideExplanation('');
                  }}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-primary-500 to-purple-600 text-white text-xs font-bold shadow-lg shadow-primary-500/10 hover:from-primary-600 transition"
                >
                  {isSubmitting ? 'Overriding...' : 'Confirm Decision Override'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

    </div>
  );
}
