import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { 
  Search, 
  Filter, 
  ChevronDown, 
  ChevronRight, 
  Play, 
  Eye, 
  Download, 
  Settings,
  Sparkles,
  ChevronLeft,
  X,
  FileSpreadsheet,
  FileJson
} from 'lucide-react';
import { Claim } from '../types';
import ClaimDetails from './ClaimDetails';

export default function Claims() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  
  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [sortField, setSortField] = useState('claim_id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  
  // Expandable row states
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  
  // Sidebar Detail Panel State
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);

  // Load claims from backend
  const { data: claims = [], isLoading, refetch } = useQuery<Claim[]>({
    queryKey: ['claims-registry'],
    queryFn: async () => {
      const res = await api.get('/api/claims');
      return res.data;
    }
  });

  // Mutation: Trigger Agent Analysis
  const analyzeMutation = useMutation({
    mutationFn: async (claimId: string) => {
      return await api.post(`/api/claims/${claimId}/analyze`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['claims-registry'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    }
  });

  // Toggle row expansion
  const toggleRow = (claimId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedRows(prev => ({
      ...prev,
      [claimId]: !prev[claimId]
    }));
  };

  // Trigger analysis execution page redirect
  const handleRunAgent = (claimId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/agent-execution/${claimId}`);
  };

  // Show details panel
  const handleOpenDetails = (claimId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedClaimId(claimId);
  };

  // Handle Sort
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Export to JSON
  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(json_formatter(claims));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `claims_export_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Helper for JSON serialization
  const json_formatter = (data: any) => {
    return JSON.stringify(data, null, 2);
  };

  // Export to CSV
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Claim ID,Employee Name,Start Date,End Date,Submission Date,Total Claimed,Approved,Deducted,Decision,Status\n";
    
    claims.forEach(c => {
      csvContent += `"${c.claim_id}","${c.employee_name}","${c.start_date}","${c.end_date}","${c.submission_date}",${c.total_claimed},${c.approved_amount || 0},${c.deducted_amount || 0},"${c.decision || ''}","${c.status}"\n`;
    });
    
    const encodedUri = encodeURI(csvContent);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", encodedUri);
    downloadAnchor.setAttribute("download", `claims_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Client side search and sorting
  const filteredClaims = claims.filter(c => {
    const matchesSearch = c.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.claim_id.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === '' || c.status === statusFilter;
    const matchesDecision = decisionFilter === '' || 
                            (decisionFilter === 'PENDING_DECISION' ? !c.decision : c.decision === decisionFilter);
                            
    return matchesSearch && matchesStatus && matchesDecision;
  });

  const sortedClaims = [...filteredClaims].sort((a, b) => {
    let valA = a[sortField as keyof Claim];
    let valB = b[sortField as keyof Claim];
    
    if (typeof valA === 'string' && typeof valB === 'string') {
      return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
    }
    if (typeof valA === 'number' && typeof valB === 'number') {
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    }
    return 0;
  });

  // Paginated data
  const totalItems = sortedClaims.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedClaims = sortedClaims.slice(startIndex, startIndex + itemsPerPage);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pl-72 relative min-h-screen">
      
      {/* Header and exports */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Claims Registry</h1>
          <p className="text-gray-400 mt-1">Audit, sort, verify, and export employee travel reimbursements.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleExportJSON}
            className="px-4 py-2 bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 hover:text-white rounded-xl transition font-semibold text-xs flex items-center gap-1.5"
          >
            <FileJson className="h-4 w-4" />
            <span>Export JSON</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 hover:text-white rounded-xl transition font-semibold text-xs flex items-center gap-1.5"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter and search panel */}
      <div className="glass-card p-4 rounded-xl flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-3 h-4.5 w-4.5 text-gray-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search employee or claim id..."
            className="w-full bg-[#161c3e]/30 border border-white/5 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary-500 placeholder-gray-500"
          />
        </div>

        {/* Filters select inputs */}
        <div className="flex flex-wrap gap-4 w-full md:w-auto justify-end">
          
          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#11142c] border border-white/5 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-primary-500"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="ANALYZED">ANALYZED</option>
            </select>
          </div>

          {/* Decision Filter */}
          <select
            value={decisionFilter}
            onChange={(e) => setDecisionFilter(e.target.value)}
            className="bg-[#11142c] border border-white/5 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-primary-500"
          >
            <option value="">All Decisions</option>
            <option value="PENDING_DECISION">Pending Analysis</option>
            <option value="APPROVE">APPROVE</option>
            <option value="PARTIAL_APPROVE">PARTIAL APPROVE</option>
            <option value="REJECT">REJECT</option>
            <option value="MANUAL_REVIEW">MANUAL REVIEW</option>
          </select>

        </div>

      </div>

      {/* Main Table Grid */}
      <div className="glass-card rounded-2xl overflow-hidden shadow-xl border border-white/5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/5 text-gray-400 font-semibold bg-white/2">
                <th className="py-4 px-4 w-10"></th>
                <th 
                  className="py-4 px-4 cursor-pointer hover:text-white transition select-none"
                  onClick={() => handleSort('claim_id')}
                >
                  Claim ID {sortField === 'claim_id' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th 
                  className="py-4 px-4 cursor-pointer hover:text-white transition select-none"
                  onClick={() => handleSort('employee_name')}
                >
                  Employee Name {sortField === 'employee_name' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th 
                  className="py-4 px-4 cursor-pointer hover:text-white transition select-none"
                  onClick={() => handleSort('start_date')}
                >
                  Travel Dates {sortField === 'start_date' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th 
                  className="py-4 px-4 text-right cursor-pointer hover:text-white transition select-none"
                  onClick={() => handleSort('total_claimed')}
                >
                  Total Claimed {sortField === 'total_claimed' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th className="py-4 px-4 text-right">Approved</th>
                <th className="py-4 px-4 text-right">Deducted</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-4">Decision</th>
                <th className="py-4 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-500">
                    <div className="h-6 w-6 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin mx-auto mb-2" />
                    <span>Fetching claims database...</span>
                  </td>
                </tr>
              ) : paginatedClaims.length > 0 ? (
                paginatedClaims.map((claim) => {
                  const isExpanded = !!expandedRows[claim.claim_id];
                  return (
                    <React.Fragment key={claim.claim_id}>
                      <tr 
                        className="hover:bg-white/3 transition cursor-pointer"
                        onClick={(e) => handleOpenDetails(claim.claim_id, e)}
                      >
                        <td className="py-4 px-4 text-center">
                          <button
                            onClick={(e) => toggleRow(claim.claim_id, e)}
                            className="p-1 rounded bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition"
                          >
                            {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </button>
                        </td>
                        <td className="py-4 px-4 font-semibold text-white">{claim.claim_id}</td>
                        <td className="py-4 px-4 text-gray-300">{claim.employee_name}</td>
                        <td className="py-4 px-4 text-gray-400">{claim.start_date} to {claim.end_date}</td>
                        <td className="py-4 px-4 text-right font-medium text-gray-300">${claim.total_claimed.toFixed(2)}</td>
                        <td className="py-4 px-4 text-right font-bold text-emerald-400">
                          {claim.status === 'ANALYZED' ? `$${(claim.approved_amount || 0).toFixed(2)}` : '-'}
                        </td>
                        <td className="py-4 px-4 text-right font-bold text-purple-400">
                          {claim.status === 'ANALYZED' ? `$${(claim.deducted_amount || 0).toFixed(2)}` : '-'}
                        </td>
                        <td className="py-4 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            claim.status === 'PENDING' 
                              ? 'bg-amber-400/10 text-amber-500' 
                              : 'bg-emerald-400/10 text-emerald-500'
                          }`}>
                            {claim.status}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          {claim.decision ? (
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              claim.decision === 'APPROVE' 
                                ? 'bg-emerald-400/10 text-emerald-500' 
                                : claim.decision === 'PARTIAL_APPROVE'
                                ? 'bg-purple-400/10 text-purple-500'
                                : claim.decision === 'REJECT'
                                ? 'bg-red-400/10 text-red-500'
                                : 'bg-amber-400/10 text-amber-500'
                            }`}>
                              {claim.decision}
                            </span>
                          ) : (
                            <span className="text-gray-500">Pending Run</span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <div className="flex justify-center gap-2">
                            <button
                              onClick={(e) => handleOpenDetails(claim.claim_id, e)}
                              className="p-2 bg-white/5 hover:bg-white/10 text-primary-400 hover:text-primary-300 rounded-lg transition"
                              title="View details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={(e) => handleRunAgent(claim.claim_id, e)}
                              className="p-2 bg-primary-500/10 hover:bg-primary-500/20 text-primary-400 hover:text-white rounded-lg transition"
                              title="Run AI Agent analysis"
                            >
                              <Play className="h-4 w-4 fill-primary-400 hover:fill-white" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* Expanded row (Expense items) */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={10} className="bg-white/1 px-8 py-4">
                            <div className="space-y-3">
                              <h5 className="font-semibold text-xs text-gray-400 uppercase tracking-wider">Itemized Expenses Breakdown</h5>
                              <div className="border border-white/5 rounded-xl overflow-hidden">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="bg-white/2 text-gray-400 font-semibold border-b border-white/5">
                                      <th className="py-2.5 px-4">Category</th>
                                      <th className="py-2.5 px-4">Description</th>
                                      <th className="py-2.5 px-4 text-right">Amount</th>
                                      <th className="py-2.5 px-4 text-center">Receipt Attached</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-white/5">
                                    {claim.expenses.map((item, idx) => (
                                      <tr key={idx} className="hover:bg-white/2 transition">
                                        <td className="py-2.5 px-4 font-medium text-white capitalize">{item.category}</td>
                                        <td className="py-2.5 px-4 text-gray-400">{item.description}</td>
                                        <td className="py-2.5 px-4 text-right font-medium text-gray-300">${item.amount.toFixed(2)}</td>
                                        <td className="py-2.5 px-4 text-center">
                                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                                            item.receipt_attached 
                                              ? 'bg-emerald-500/10 text-emerald-500' 
                                              : 'bg-red-500/10 text-red-500'
                                          }`}>
                                            {item.receipt_attached ? 'YES' : 'NO'}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-gray-500">No matching claims found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-white/5 flex items-center justify-between">
            <span className="text-xs text-gray-500">
              Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, totalItems)} of {totalItems} claims
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg bg-white/5 border border-white/5 text-gray-400 hover:text-white disabled:opacity-30 disabled:hover:text-gray-400 transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center text-xs font-semibold text-white px-2">
                Page {currentPage} of {totalPages}
              </div>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg bg-white/5 border border-white/5 text-gray-400 hover:text-white disabled:opacity-30 disabled:hover:text-gray-400 transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Slide-out details panel */}
      {selectedClaimId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end transition-opacity duration-300">
          <div className="w-full max-w-2xl bg-[#0e1124] border-l border-white/10 h-full overflow-y-auto relative animate-in slide-in-from-right duration-300 flex flex-col">
            <div className="p-6 border-b border-white/5 flex items-center justify-between bg-[#13162f]">
              <h2 className="text-xl font-bold text-white">Reimbursement Claim Details</h2>
              <button
                onClick={() => setSelectedClaimId(null)}
                className="p-2 text-gray-400 hover:text-white rounded-lg bg-white/5 hover:bg-white/10 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="flex-1">
              <ClaimDetails claimId={selectedClaimId} onClose={() => setSelectedClaimId(null)} />
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
