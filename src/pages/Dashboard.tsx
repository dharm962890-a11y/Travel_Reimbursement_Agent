import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { 
  FileCheck, 
  AlertTriangle, 
  DollarSign, 
  TrendingUp, 
  Scale, 
  ArrowRight,
  TrendingDown,
  Sparkles
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { DashboardStats } from '../types';

const COLORS = ['#10b981', '#9333ea', '#ef4444', '#f59e0b']; // Approved, Partial, Rejected, Manual

export default function Dashboard() {
  const navigate = useNavigate();

  // Load Dashboard Summary Stats
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await api.get('/api/dashboard');
      return res.data;
    },
    refetchInterval: 5000 // Poll every 5s for live updates during agent runs!
  });

  // Load Financial Trends
  const { data: trends, isLoading: trendsLoading } = useQuery({
    queryKey: ['dashboard-trends'],
    queryFn: async () => {
      const res = await api.get('/api/dashboard/trends');
      return res.data;
    }
  });

  if (statsLoading || trendsLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4">
        <div className="h-10 w-10 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
        <p className="text-gray-400 font-medium">Aggregating audit metrics...</p>
      </div>
    );
  }

  // Format Recharts data
  const statusPieData = [
    { name: 'Approved', value: stats?.approved_count || 0 },
    { name: 'Partially Approved', value: stats?.partial_count || 0 },
    { name: 'Rejected', value: stats?.rejected_count || 0 },
    { name: 'Manual Review', value: stats?.manual_review_count || 0 }
  ].filter(d => d.value > 0);

  const barData = [
    { name: 'Total Claims', value: stats?.total_claims || 0 },
    { name: 'Approved', value: stats?.approved_count || 0 },
    { name: 'Partial', value: stats?.partial_count || 0 },
    { name: 'Rejected', value: stats?.rejected_count || 0 },
    { name: 'Manual Review', value: stats?.manual_review_count || 0 }
  ];

  const confidenceData = Object.entries(stats?.confidence_distribution || {}).map(([key, val]) => ({
    name: key,
    Claims: val
  }));

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pl-72">
      
      {/* Dashboard Welcome Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            Claims Analytics Cockpit
          </h1>
          <p className="text-gray-400 mt-1">Real-time tracking of AI Agent validations and company compliance.</p>
        </div>
        <button
          onClick={() => navigate('/upload')}
          className="bg-gradient-to-r from-primary-500 to-purple-600 hover:from-primary-600 hover:to-purple-700 text-white font-semibold py-3 px-5 rounded-xl shadow-lg shadow-primary-500/20 transition duration-200 flex items-center gap-2"
        >
          <Sparkles className="h-4 w-4" />
          <span>Upload New Claim</span>
        </button>
      </div>

      {/* KPI Cards row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        
        {/* KPI: Claims Processed */}
        <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Claims Audited</p>
              <h3 className="text-3xl font-extrabold text-white mt-2">{stats?.total_claims}</h3>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary-500/10 flex items-center justify-center text-primary-400">
              <FileCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="text-xs text-gray-500 mt-4 flex items-center gap-1.5">
            <span className="text-emerald-400 font-semibold">{stats?.approved_count} Auto-Approved</span>
          </div>
        </div>

        {/* KPI: Total Claimed */}
        <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Claimed</p>
              <h3 className="text-3xl font-extrabold text-white mt-2">${stats?.total_claimed_sum.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</h3>
            </div>
            <div className="h-10 w-10 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="text-xs text-gray-500 mt-4">
            Average claim: <span className="text-gray-300 font-medium">${((stats?.total_claimed_sum || 0) / (stats?.total_claims || 1)).toFixed(2)}</span>
          </div>
        </div>

        {/* KPI: Total Approved */}
        <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Approved</p>
              <h3 className="text-3xl font-extrabold text-emerald-400 mt-2">${stats?.total_approved_sum.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</h3>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="text-xs text-gray-500 mt-4">
            Reimbursement Rate: <span className="text-emerald-400 font-semibold">{stats?.total_claimed_sum ? ((stats.total_approved_sum / stats.total_claimed_sum) * 100).toFixed(1) : 0}%</span>
          </div>
        </div>

        {/* KPI: Total Deducted */}
        <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Deductions</p>
              <h3 className="text-3xl font-extrabold text-purple-400 mt-2">${stats?.total_deducted_sum.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</h3>
            </div>
            <div className="h-10 w-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400">
              <TrendingDown className="h-5 w-5" />
            </div>
          </div>
          <div className="text-xs text-gray-500 mt-4">
            Deduction Rate: <span className="text-purple-400 font-semibold">{stats?.total_claimed_sum ? ((stats.total_deducted_sum / stats.total_claimed_sum) * 100).toFixed(1) : 0}%</span>
          </div>
        </div>

      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Line Chart: Financial Trends */}
        <div className="glass-card p-6 rounded-2xl lg:col-span-2">
          <h4 className="text-lg font-bold text-white mb-6">Financial Trends (Claimed vs Approved)</h4>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} />
                <YAxis stroke="#9ca3af" fontSize={11} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#11142c', border: '1px solid rgba(255,255,255,0.08)' }} 
                  labelStyle={{ color: '#fff' }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Line type="monotone" dataKey="Claimed" stroke="#818cf8" strokeWidth={3} activeDot={{ r: 8 }} />
                <Line type="monotone" dataKey="Approved" stroke="#34d399" strokeWidth={3} />
                <Line type="monotone" dataKey="Deducted" stroke="#a78bfa" strokeWidth={2} strokeDasharray="5 5" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart: Status Distribution */}
        <div className="glass-card p-6 rounded-2xl">
          <h4 className="text-lg font-bold text-white mb-6">Decision breakdown</h4>
          <div className="h-80 flex flex-col justify-between items-center">
            {statusPieData.length > 0 ? (
              <>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {statusPieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#11142c', border: '1px solid rgba(255,255,255,0.08)' }}
                        itemStyle={{ color: '#fff' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-4 w-full text-xs px-2 mb-2">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <div className="h-3 w-3 rounded-full bg-emerald-500" />
                    <span>Approved ({stats?.approved_count})</span>
                  </div>
                  <div className="flex items-center gap-2 text-purple-400">
                    <div className="h-3 w-3 rounded-full bg-purple-500" />
                    <span>Partial ({stats?.partial_count})</span>
                  </div>
                  <div className="flex items-center gap-2 text-red-400">
                    <div className="h-3 w-3 rounded-full bg-red-500" />
                    <span>Rejected ({stats?.rejected_count})</span>
                  </div>
                  <div className="flex items-center gap-2 text-amber-500">
                    <div className="h-3 w-3 rounded-full bg-amber-500" />
                    <span>Manual Review ({stats?.manual_review_count})</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">No decisions rendered yet.</div>
            )}
          </div>
        </div>

      </div>

      {/* Secondary Graphs row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Bar Chart: Claims statuses */}
        <div className="glass-card p-6 rounded-2xl">
          <h4 className="text-lg font-bold text-white mb-6">Process Status Counts</h4>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} />
                <YAxis stroke="#9ca3af" fontSize={11} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#11142c', border: '1px solid rgba(255,255,255,0.08)' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Bar dataKey="value" fill="#4f68f3" radius={[4, 4, 0, 0]}>
                  {barData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#818cf8' : COLORS[(index - 1) % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar Chart: Confidence Distribution */}
        <div className="glass-card p-6 rounded-2xl">
          <h4 className="text-lg font-bold text-white mb-6">AI Agent Confidence Distribution</h4>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={confidenceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} />
                <YAxis stroke="#9ca3af" fontSize={11} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#11142c', border: '1px solid rgba(255,255,255,0.08)' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Bar dataKey="Claims" fill="#9333ea" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Recent Claims Registry Quickview */}
      <div className="glass-card p-6 rounded-2xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h4 className="text-lg font-bold text-white">Recent Claims Log</h4>
            <p className="text-xs text-gray-500">Quick oversight of the latest claim analyses run by the agent.</p>
          </div>
          <button
            onClick={() => navigate('/claims')}
            className="text-xs font-semibold text-primary-400 hover:text-primary-300 flex items-center gap-1.5 transition"
          >
            <span>Open Claims Registry</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/5 text-gray-400 font-semibold">
                <th className="py-3 px-4">Claim ID</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Dates</th>
                <th className="py-3 px-4 text-right">Claimed</th>
                <th className="py-3 px-4 text-right">Approved</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {stats?.recent_claims && stats.recent_claims.length > 0 ? (
                stats.recent_claims.map((claim) => (
                  <tr 
                    key={claim.claim_id} 
                    onClick={() => navigate('/claims')} 
                    className="hover:bg-white/5 cursor-pointer transition"
                  >
                    <td className="py-4 px-4 font-semibold text-white">{claim.claim_id}</td>
                    <td className="py-4 px-4 text-gray-300">{claim.employee_name}</td>
                    <td className="py-4 px-4 text-gray-400">{claim.start_date} to {claim.end_date}</td>
                    <td className="py-4 px-4 text-right font-medium text-gray-300">${claim.total_claimed.toFixed(2)}</td>
                    <td className="py-4 px-4 text-right font-bold text-emerald-400">
                      {claim.status === 'ANALYZED' ? `$${(claim.approved_amount || 0).toFixed(2)}` : '-'}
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
                        <span className="text-gray-600">-</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-500">No claims loaded in database.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
