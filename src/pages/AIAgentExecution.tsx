import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { 
  Play, 
  Sparkles, 
  Terminal, 
  CheckCircle, 
  Activity,
  ArrowRight,
  ShieldCheck,
  ChevronLeft,
  XCircle
} from 'lucide-react';
import { AgentLog, Claim } from '../types';

interface GraphNode {
  id: string;
  label: string;
  role: string;
}

const GRAPH_NODES: GraphNode[] = [
  { id: 'policy_retrieval', label: 'Policy Retrieval', role: 'Retrieving grounding policy via Vector RAG' },
  { id: 'receipt_verification', label: 'Receipt Verification', role: 'Checking required receipts (> $25, air/hotel)' },
  { id: 'per_diem_checker', label: 'Per Diem Checker', role: 'Comparing meal bills against $75 cap' },
  { id: 'lodging_checker', label: 'Lodging Checker', role: 'Comparing lodging bills against $200 cap' },
  { id: 'ground_transport_checker', label: 'Ground Transport', role: 'Comparing taxi bills against $50 cap' },
  { id: 'airfare_validation', label: 'Airfare Validation', role: 'Verifying booking class is economy only' },
  { id: 'duplicate_detector', label: 'Duplicate Detector', role: 'Scanning database for claim duplication' },
  { id: 'compliance_agent', label: 'Compliance Agent', role: 'Validating submission delay (30-day window)' },
  { id: 'threshold_agent', label: 'Threshold Agent', role: 'Evaluating delegation of approval thresholds' },
  { id: 'decision_agent', label: 'Decision Agent', role: 'Synthesizing with Gemini 2.5 Flash' },
  { id: 'output_validation', label: 'Output Validation', role: 'Checking output JSON schema matching' }
];

export default function AIAgentExecution() {
  const { claimId } = useParams<{ claimId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isRunning, setIsRunning] = useState(false);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const [completedNodes, setCompletedNodes] = useState<Record<string, boolean>>({});
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  // Load claim details
  const { data: claim } = useQuery<Claim>({
    queryKey: ['claim-details', claimId],
    queryFn: async () => {
      const res = await api.get(`/api/claims/${claimId}`);
      return res.data;
    }
  });

  // Query: Fetch logs from DB
  const { refetch: fetchLogs } = useQuery<AgentLog[]>({
    queryKey: ['agent-logs', claimId],
    queryFn: async () => {
      const res = await api.get(`/api/agents/logs?claim_id=${claimId}`);
      return res.data;
    },
    enabled: false
  });

  // Mutation: Trigger Agent Analysis
  const runAgentMutation = useMutation({
    mutationFn: async () => {
      setIsRunning(true);
      setCompletedNodes({});
      setActiveNode(null);
      setLogs([]);
      return await api.post(`/api/claims/${claimId}/analyze`);
    },
    onSuccess: (res) => {
      setIsRunning(false);
      setActiveNode(null);
      queryClient.invalidateQueries({ queryKey: ['claim-details', claimId] });
      queryClient.invalidateQueries({ queryKey: ['claims-registry'] });
    },
    onError: () => {
      setIsRunning(false);
      setActiveNode(null);
    }
  });

  // Log Polling Loop during execution
  useEffect(() => {
    let intervalId: any;
    
    if (isRunning) {
      intervalId = setInterval(async () => {
        try {
          const { data } = await fetchLogs();
          if (data) {
            setLogs(data);
            
            // Map logs to visual node states
            const newCompleted: Record<string, boolean> = {};
            let currentActive: string | null = null;
            
            data.forEach((log) => {
              const logNode = GRAPH_NODES.find(n => n.label + " Agent" === log.agent_name || n.label === log.agent_name || log.agent_name.startsWith(n.label));
              if (logNode) {
                if (log.status === 'SUCCESS') {
                  newCompleted[logNode.id] = true;
                } else {
                  currentActive = logNode.id;
                }
              }
            });
            
            // Deduce active node by finding the first node in nodes list that is not completed
            if (!currentActive) {
              const pendingNode = GRAPH_NODES.find(node => !newCompleted[node.id]);
              if (pendingNode) {
                currentActive = pendingNode.id;
              }
            }
            
            setCompletedNodes(newCompleted);
            setActiveNode(currentActive);
          }
        } catch (e) {
          console.error("Failed to poll agent logs:", e);
        }
      }, 500);
    }
    
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isRunning, fetchLogs]);

  // Scroll to console bottom
  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleStartAudit = () => {
    runAgentMutation.mutate();
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pl-72 min-h-screen">
      
      {/* Header navigations */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/claims')}
          className="p-2 text-gray-400 hover:text-white rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            AI Agent Execution Control
          </h1>
          <p className="text-gray-400 mt-1">
            Running LangGraph multi-agent validator on claim <span className="font-semibold text-primary-400">{claimId}</span> ({claim?.employee_name})
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Interactive Graph Map */}
        <div className="glass-card p-6 rounded-2xl lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center border-b border-white/5 pb-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary-400" />
              <span>LangGraph Nodes Execution Path</span>
            </h3>
            
            {!isRunning && (
              <button
                onClick={handleStartAudit}
                className="bg-primary-500 hover:bg-primary-600 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-primary-500/20 transition flex items-center gap-2 text-xs"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Trigger AI Audit Run</span>
              </button>
            )}
            {isRunning && (
              <div className="flex items-center gap-2 text-xs text-primary-400">
                <div className="h-3 w-3 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
                <span className="font-semibold uppercase tracking-wider animate-pulse">Graph Executing...</span>
              </div>
            )}
          </div>

          {/* Node graph grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GRAPH_NODES.map((node, index) => {
              const isCompleted = !!completedNodes[node.id];
              const isActive = activeNode === node.id;
              
              let statusClass = 'border-white/5 bg-white/2 text-gray-500';
              if (isActive) {
                statusClass = 'border-primary-500 bg-primary-500/10 text-primary-400 node-pulse-active';
              } else if (isCompleted) {
                statusClass = 'border-emerald-500/40 bg-emerald-500/5 text-emerald-400';
              }

              return (
                <div 
                  key={node.id} 
                  className={`border p-4 rounded-xl transition-all duration-300 flex items-start gap-4 ${statusClass}`}
                >
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                    isActive 
                      ? 'bg-primary-500 text-white' 
                      : isCompleted 
                      ? 'bg-emerald-500 text-white' 
                      : 'bg-white/5 text-gray-600'
                  }`}>
                    {index + 1}
                  </div>
                  <div>
                    <h5 className="font-bold text-white text-xs">{node.label}</h5>
                    <p className="text-[10px] text-gray-500 mt-1">{node.role}</p>
                    
                    <div className="mt-2.5 flex items-center gap-1.5 text-[10px] font-semibold">
                      {isActive && <span className="text-primary-400">Running Node...</span>}
                      {isCompleted && (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <CheckCircle className="h-3.5 w-3.5" />
                          <span>Validation Saved</span>
                        </span>
                      )}
                      {!isActive && !isCompleted && <span className="text-gray-600">Pending Execution</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Console Logs Console */}
        <div className="glass-card p-6 rounded-2xl flex flex-col h-[580px]">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-white/5 pb-3">
            <Terminal className="h-5 w-5 text-purple-400" />
            <span>Agent Pipeline Logs Stream</span>
          </h3>

          <div className="flex-1 bg-[#0a0c16] rounded-xl p-4 font-mono text-[11px] overflow-y-auto space-y-3 border border-white/5 shadow-inner">
            {logs.length > 0 ? (
              logs.map((log, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-gray-500 font-semibold border-b border-white/2 pb-0.5">
                    <span>{log.agent_name}</span>
                    <span>{log.timestamp.split(' ')[1] || log.timestamp}</span>
                  </div>
                  <p className="text-gray-300 leading-normal">{log.log_message}</p>
                  
                  {log.output_data && (
                    <details className="mt-1 cursor-pointer text-primary-400 hover:text-primary-300">
                      <summary className="text-[9px] font-semibold uppercase tracking-wider">Inspect Output Payload</summary>
                      <pre className="mt-1 p-2 bg-white/2 border border-white/5 rounded text-[9px] text-emerald-500 overflow-x-auto select-all max-h-36">
                        {JSON.stringify(JSON.parse(log.output_data), null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-gray-600 text-xs">
                No active execution. Click "Trigger AI Audit Run" to execute pipeline.
              </div>
            )}
            <div ref={consoleEndRef} />
          </div>

          {/* Verdict Summary block */}
          {!isRunning && claim && claim.decision && (
            <div className="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex gap-3 items-center">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <div className="text-xs">
                <span className="font-bold text-white">Analysis Complete</span>
                <p className="text-gray-400 mt-0.5">Decision: {claim.decision}. Reimbursement: ${(claim.approved_amount || 0).toFixed(2)}</p>
              </div>
              <button
                onClick={() => navigate('/claims')}
                className="ml-auto p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 rounded text-emerald-400 text-[10px] font-bold uppercase transition"
              >
                View
              </button>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
