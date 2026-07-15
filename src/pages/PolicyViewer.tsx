import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Search, ShieldAlert, Sparkles, BookOpen, Settings, Sliders, CheckCircle } from 'lucide-react';

export default function PolicyViewer() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [ragResults, setRagResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Load current policy configuration settings
  const { data: policies = {}, isLoading } = useQuery<Record<string, any>>({
    queryKey: ['policy-settings'],
    queryFn: async () => {
      const res = await api.get('/api/claims/policies');
      return res.data;
    }
  });

  // Local state for policy settings editing
  const [mealLimit, setMealLimit] = useState('');
  const [lodgingLimit, setLodgingLimit] = useState('');
  const [groundLimit, setGroundLimit] = useState('');
  const [receiptLimit, setReceiptLimit] = useState('');
  const [timeLimit, setTimeLimit] = useState('');

  // Initialize editing state when policies load
  React.useEffect(() => {
    if (policies && Object.keys(policies).length > 0) {
      setMealLimit(policies.MEAL_DAILY_LIMIT?.value || '75.0');
      setLodgingLimit(policies.LODGING_NIGHTLY_LIMIT?.value || '200.0');
      setGroundLimit(policies.GROUND_TRANSPORT_DAILY_LIMIT?.value || '50.0');
      setReceiptLimit(policies.RECEIPT_THRESHOLD?.value || '25.0');
      setTimeLimit(policies.SUBMISSION_WINDOW_DAYS?.value || '30');
    }
  }, [policies]);

  // Mutation: Save Policy Configuration
  const savePolicyMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      return await api.post('/api/claims/policies', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['policy-settings'] });
      setSuccessMsg('Policy parameters updated successfully.');
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  });

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    savePolicyMutation.mutate({
      MEAL_DAILY_LIMIT: mealLimit,
      LODGING_NIGHTLY_LIMIT: lodgingLimit,
      GROUND_TRANSPORT_DAILY_LIMIT: groundLimit,
      RECEIPT_THRESHOLD: receiptLimit,
      SUBMISSION_WINDOW_DAYS: timeLimit
    });
  };

  // Run Semantic RAG Search
  const handleRAGSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await api.get(`/api/claims/policies/search?q=${encodeURIComponent(searchQuery)}`);
      setRagResults(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pl-72">
      
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Compliance Policy Rules</h1>
        <p className="text-gray-400 mt-1">Configure company guidelines and execute RAG search checks on company regulations.</p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex gap-3 items-center">
          <CheckCircle className="h-5 w-5" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Interactive Vector Store Semantic Search */}
        <div className="glass-card p-6 rounded-2xl lg:col-span-2 space-y-6">
          <div className="border-b border-white/5 pb-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary-400" />
              <span>Interactive RAG Policy Lookup</span>
            </h3>
            <p className="text-xs text-gray-500 mt-1">Query the travel policy database. The agent uses this semantic context to ground its decisions.</p>
          </div>

          <form onSubmit={handleRAGSearch} className="relative">
            <Search className="absolute left-3 top-3 h-4.5 w-4.5 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. Do I need a receipt for a $30 taxi ride?"
              className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl pl-10 pr-24 py-2.5 text-sm text-white focus:outline-none focus:border-primary-500 placeholder-gray-500"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="absolute right-1.5 top-1.5 bottom-1.5 px-4 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition"
            >
              {isSearching ? 'Querying...' : 'RAG Query'}
            </button>
          </form>

          {/* RAG search results display */}
          <div className="space-y-4">
            {ragResults.length > 0 ? (
              ragResults.map((doc, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-white/2 border border-white/5 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-white uppercase tracking-wider">{doc.title}</span>
                    <span className="px-2 py-0.5 rounded bg-primary-500/10 text-primary-400 font-bold">
                      Match: {Math.round(doc.score * 100)}%
                    </span>
                  </div>
                  <p className="text-xs text-gray-300 leading-relaxed font-mono whitespace-pre-line p-3 bg-[#0a0c16]/50 rounded-lg">
                    {doc.text}
                  </p>
                  {doc.policy_refs && doc.policy_refs.length > 0 && (
                    <div className="flex gap-1.5 items-center">
                      <span className="text-[9px] text-gray-500 font-semibold uppercase">Rule Code:</span>
                      {doc.policy_refs.map((ref: string) => (
                        <span key={ref} className="text-[9px] font-bold text-emerald-400 bg-emerald-500/5 px-1.5 py-0.5 rounded">
                          {ref}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center text-gray-500 border border-white/5 border-dashed rounded-xl h-64">
                <BookOpen className="h-8 w-8 text-gray-600 mb-3" />
                <p className="text-sm font-semibold">Ready for search</p>
                <p className="text-xs text-gray-600 mt-1">Enter a query to inspect vector database semantic chunk hits.</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Policy Configuration Limits */}
        <div className="glass-card p-6 rounded-2xl space-y-6">
          <div className="border-b border-white/5 pb-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Sliders className="h-5 w-5 text-purple-400" />
              <span>Policy Caps Editor</span>
            </h3>
            <p className="text-xs text-gray-500 mt-1">Adjust limit parameters dynamically. Values are persisted to SQLite and checked by agents.</p>
          </div>

          {isLoading ? (
            <div className="h-48 flex items-center justify-center text-gray-500">
              <div className="h-6 w-6 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
            </div>
          ) : (
            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              
              <div>
                <label className="block font-semibold text-gray-400 uppercase tracking-wider mb-2">Meal Daily Cap (USD)</label>
                <input
                  type="number"
                  value={mealLimit}
                  onChange={(e) => setMealLimit(e.target.value)}
                  className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-400 uppercase tracking-wider mb-2">Hotel Nightly Cap (USD)</label>
                <input
                  type="number"
                  value={lodgingLimit}
                  onChange={(e) => setLodgingLimit(e.target.value)}
                  className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-400 uppercase tracking-wider mb-2">Ground Transport Cap (USD)</label>
                <input
                  type="number"
                  value={groundLimit}
                  onChange={(e) => setGroundLimit(e.target.value)}
                  className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-400 uppercase tracking-wider mb-2">Receipt Threshold Limit (USD)</label>
                <input
                  type="number"
                  value={receiptLimit}
                  onChange={(e) => setReceiptLimit(e.target.value)}
                  className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-400 uppercase tracking-wider mb-2">Submission delay Limit (Days)</label>
                <input
                  type="number"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(e.target.value)}
                  className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-gradient-to-r from-primary-500 to-purple-600 hover:from-primary-600 hover:to-purple-700 text-white font-bold rounded-xl shadow-lg shadow-primary-500/10 transition"
              >
                Save Dynamic Limits
              </button>

            </form>
          )}

          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex gap-3 text-[10px] leading-relaxed">
            <ShieldAlert className="h-4.5 w-4.5 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Dynamic Validation Capping:</span>
              <p className="mt-0.5 text-gray-400">Modifying limits here immediately updates how mathematical validation nodes calculate claims deductions.</p>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
