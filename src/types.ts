export interface Vendor {
  id: string;
  name: string;
  username: string;
  phone?: string;
  address?: string;
  customer_count?: number;
  created_at: string;
}
export interface Worker {
  id: string;
  vendor_id: string;
  name: string;
  username: string;
  password?: string;
  phone?: string;
  today_supply?: number;
  salary_amount?: number;  // monthly salary
  daily_wage?: number;     // daily wage rate
  bank_name?: string;
  account_number?: string;
  ifsc_code?: string;
  upi_id?: string;
  created_at: string;
}

export interface WorkerAttendance {
  id: string;
  worker_id: string;
  worker_name?: string;
  date: string;
  shift?: 'AM' | 'PM' | 'full';
  status: 'present' | 'absent';
  created_at: string;
}

export interface WorkerSalarySummary {
  worker_id: string;
  worker_name: string;
  monthly_salary: number;
  daily_wage: number;
  total_working_days: number;
  present_days: number;
  absent_days: number;
  per_day_salary: number;
  salary_deduction: number;
  final_salary: number;
  salary_paid?: boolean;
  salary_paid_date?: string | null;
}
export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  username?: string;
  password?: string;
  default_rate?: number;
  cattle_feed_reduction?: number;
  gender?: 'male' | 'female';
  vendor_id?: string;
  customer_code?: string;
  bank_name?: string;
  account_number?: string;
  ifsc_code?: string;
  upi_id?: string;
  status?: 'active' | 'deactivated';
  deactivated_at?: string | null;
  reactivated_at?: string | null;
  status_updated_by?: string | null;
  created_at: string;
}

export interface MilkEntry {
  id: string;
  customer_id: string;
  customer_name: string;
  worker_id?: string;
  worker_name?: string;
  fat?: number;
  snf?: number;
  date: string;
  shift: 'AM' | 'PM';
  liters: number;
  rate: number;
  amount: number;
  created_at: string;
}

export interface Advance {
  id: string;
  customer_id: string;
  customer_name: string;
  date: string;
  amount: number;
  type: 'advance' | 'deduction';
  created_at: string;
}

export interface FeedType {
  id: string;
  name: string;
  rate: number;
  created_at: string;
}

export interface FeedPurchase {
  id: string;
  customer_id: string;
  customer_name: string;
  feed_type_id: string;
  feed_name: string;
  date: string;
  quantity: number;
  unit_price?: number;
  amount: number;
  created_at: string;
}

export interface FeedReduction {
  id: string;
  customer_id: string;
  feed_type_id?: string | number | null;
  customer_name?: string;
  month: string;
  quantity: number;
  unit_price: number;
  amount: number;
  created_at: string;
}

export interface Stats {
  totalCustomers: number;
  todaySupply: number;
  todayAM: number;
  todayPM: number;
  monthlyRevenue: number;
  monthlyAdvances?: number;
  monthlyFeed?: number;
  cattle_feed_reduction?: number;
  pendingPayments: number;
}

export type BillingCycle = '1-10' | '11-20' | '21-end' | 'full' | 'custom';

export interface BillingRecord {
  customer_id: string;
  name: string;
  phone?: string;
  upi_id?: string;
  bank_name?: string;
  account_number?: string;
  ifsc_code?: string;
  customer_code?: string;
  total_liters: number;
  total_amount: number;
  total_advance: number;
  total_deduction: number;
  total_feed: number;
  cattle_feed_reduction: number;
  net_cattle_feed: number;
  remaining_feed_balance: number;
  final_payable: number;
  advance_balance: number;
  original_bill_amount: number;
  other_charges: number;
  discount_adjustment: number;
  amount_paid: number;
  outstanding_balance: number;
}

export interface BillAdjustmentHistoryRecord {
  id: number;
  original_amount: number;
  previous_other_charges: number;
  previous_discount_adjustment: number;
  other_charges: number;
  discount_adjustment: number;
  final_bill_amount: number;
  updated_at: string;
  updated_by: string;
}

export type CattleType = 'cow' | 'buffalo';
export type CattleStatus = 'active' | 'lactating' | 'dry' | 'pregnant' | 'sold';

export interface Cattle {
  id: string;
  customer_id: string;
  customer_name?: string;
  customer_code?: string;
  name?: string;
  type: CattleType;
  dob?: string;
  status: CattleStatus;
  vaccination_count?: number;
  last_vaccination_date?: string;
  next_due_date?: string;
  created_at: string;
}

export interface CattleVaccination {
  id: string;
  cattle_id: string;
  customer_id: string;
  cattle_name?: string;
  cattle_type?: CattleType;
  customer_name?: string;
  customer_code?: string;
  vaccination_date: string;
  next_due_date?: string;
  administered_by?: string;
  notes?: string;
  created_at: string;
}

export interface VendorRequest {
  id: string;
  vendor_name: string;
  address?: string;
  phone?: string;
  email: string;
  requested_username: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_note?: string;
  created_at: string;
  reviewed_at?: string;
}

export interface MissingEntryItem {
  customerId?: number;
  customerName?: string;
  customerCode?: string;
  shift: 'AM' | 'PM';
  date?: string;
  daysOverdue?: number;
  group?: 'today' | 'yesterday' | 'older';
  label: string;
  detail: string;
  status?: 'pending' | 'missing';
}

export interface MissingEntriesGroups {
  today: MissingEntryItem[];
  yesterday: MissingEntryItem[];
  older: MissingEntryItem[];
}

export interface MissingEntriesResponse {
  role: 'customer' | 'vendor' | 'admin' | 'worker' | 'unknown';
  date?: string;
  todayIST?: string;
  yesterdayIST?: string;
  customerId?: number;
  customerName?: string;
  vendorId?: number;
  vendorName?: string;
  isApplicable: boolean;
  count: number;
  totalCount?: number;
  todayCount?: number;
  yesterdayCount?: number;
  olderCount?: number;
  groups?: MissingEntriesGroups;
  amMissing?: boolean;
  pmMissing?: boolean;
  amMissingCount?: number;
  pmMissingCount?: number;
  title?: string;
  message?: string;
  reason?: string;
  entries: MissingEntryItem[];
}

// ─── Historical Missing Entries (aliases) ───────────────────────────────────

export type HistoricalMissingEntryItem = MissingEntryItem;
export type HistoricalMissingGroups = MissingEntriesGroups;
export type HistoricalMissingEntriesResponse = MissingEntriesResponse;
