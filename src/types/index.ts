export interface ExpenseItem {
  id?: number;
  claim_id?: string;
  category: string;
  description: string;
  amount: number;
  receipt_attached: boolean;
}

export interface Claim {
  id: number;
  claim_id: string;
  employee_name: string;
  start_date: string;
  end_date: string;
  submission_date: string;
  total_claimed: number;
  approved_amount?: number;
  deducted_amount?: number;
  decision?: 'APPROVE' | 'PARTIAL_APPROVE' | 'REJECT' | 'MANUAL_REVIEW';
  confidence?: number;
  explanation?: string;
  policy_refs?: string; // Comma-separated rule IDs
  status: 'PENDING' | 'IN_PROGRESS' | 'ANALYZED';
  tools_used?: string; // Comma-separated tool names
  created_at: string;
  expenses: ExpenseItem[];
}

export interface AgentLog {
  id: number;
  claim_id: string;
  agent_name: string;
  status: 'RUNNING' | 'SUCCESS' | 'FAILED';
  log_message?: string;
  output_data?: string;
  timestamp: string;
}

export interface PolicySetting {
  id: number;
  key: string;
  value: string;
  description?: string;
}

export interface DashboardStats {
  total_claims: number;
  approved_count: number;
  partial_count: number;
  rejected_count: number;
  manual_review_count: number;
  total_claimed_sum: number;
  total_approved_sum: number;
  total_deducted_sum: number;
  average_approval: number;
  average_deduction: number;
  confidence_distribution: Record<string, number>;
  decision_distribution: Record<string, number>;
  recent_claims: Claim[];
}

export interface UserProfile {
  id: number;
  username: string;
  role: string;
}
