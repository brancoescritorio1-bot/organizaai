export interface Period {
  id: number;
  name: string;
  start_date?: string;
  end_date?: string;
}

export interface Subject {
  id: number;
  month_year: string;
  subject_name: string;
  professor?: string;
  workload?: number;
  period_id: number;
  act1_end?: string;
  act2_end?: string;
  exam_end?: string;
}

export interface Attendance {
  id: number;
  mes_materia_id: number;
  periodo_id: number;
  data_aula_1: string;
  aula_1: boolean;
  data_aula_2: string;
  aula_2: boolean;
  data_aula_3: string;
  aula_3: boolean;
  data_aula_4: string;
  aula_4: boolean;
}

export interface Activities {
  id: number;
  mes_materia_id: number;
  periodo_id: number;
  atividade_1_nota: number;
  atividade_2_nota: number;
  prova_nota: number;
  atividade_1_status: string;
  atividade_2_status: string;
  atividade_1_prazo?: string;
  atividade_2_prazo?: string;
  prova_data?: string;
  atividade_1_inicio?: string;
  atividade_2_inicio?: string;
  prova_inicio?: string;
}

export interface WebContent {
  id: number;
  mes_materia_id: number;
  periodo_id: number;
  conteudo_1_assistido: boolean;
  data_1: string;
  conteudo_2_assistido: boolean;
  data_2: string;
  conteudo_3_assistido: boolean;
  data_3: string;
  conteudo_4_assistido: boolean;
  data_4: string;
}

export interface DashboardData {
  id: number;
  month_year: string;
  subject_name: string;
  period_id: number;
  aula1_present: number;
  aula2_present: number;
  aula3_present: number;
  aula4_present: number;
  act1_status: string;
  act1_grade: number | null;
  act2_status: string;
  act2_grade: number | null;
  exam_grade: number | null;
  c1_watched: number;
  c2_watched: number;
  c3_watched: number;
  c4_watched: number;
  act1_deadline?: string;
  act2_deadline?: string;
  exam_date?: string;
  act1_start?: string;
  act2_start?: string;
  exam_start?: string;
}

export interface FinancialCategory {
  id: number;
  name: string;
  type: 'receita' | 'despesa';
}

export interface FinancialAccount {
  id: number;
  name: string;
  initial_balance: number;
  credit_limit?: number | null;
  type: 'corrente' | 'credito' | 'dinheiro';
  closing_day?: number | null;
  due_day?: number | null;
  due_on_purchase?: boolean | null;
}

export type PaymentMethodType =
  | 'pix'
  | 'dinheiro'
  | 'debito'
  | 'credito'
  | 'boleto'
  | 'transferencia'
  | 'outro';

export interface FinancialTransactionSplit {
  name: string;
  amount: number;
  percentage?: number;
  allocation_mode?: 'value' | 'percent';
  status?: 'pago' | 'pendente';
}

export interface FinancialPaymentPart {
  part_id?: string;
  payment_method: PaymentMethodType | string;
  account_id: number | null;
  amount: number;
  installments?: number;
  status?: 'pago' | 'pendente';
}

export interface FinancialPurchaseAllocation {
  responsible_name: string;
  part_id: string;
  payment_method?: PaymentMethodType | string;
  account_id?: number | null;
  amount: number;
}

export interface FinancialTransaction {
  id: number;
  description: string;
  amount: number;
  gross_amount?: number | null;
  discount_amount?: number | null;
  type: 'receita' | 'despesa';
  category_id: number | null;
  account_id: number | null;
  date: string;
  due_date?: string | null;
  status: 'pago' | 'pendente';
  is_installment?: boolean;
  installment_number?: number | null;
  total_installments?: number | null;
  parent_transaction_id?: number | null;
  is_transfer?: boolean;
  transfer_account_id?: number | null;
  transfer_group_id?: string | null;
  is_composite_parent?: boolean;
  payment_method?: string | null;
  purchase_group_id?: string | null;
  payment_part_id?: string | null;
  responsavel_pagamento?: string | null;
  payment_parts?: FinancialPaymentPart[];
  allocations?: FinancialPurchaseAllocation[];
  splits?: FinancialTransactionSplit[];
  financial_categories?: { name: string } | null;
  financial_accounts?: { name: string } | null;
}

export interface Client {
  id: number;
  name: string;
  phone?: string;
  last_purchase?: string | null;
}

export interface ClientSale {
  id: number;
  client_id: number;
  description: string;
  total_amount: number;
  installment_count: number;
  purchase_date: string;
  due_day: number;
}

export interface ClientInstallment {
  id: number;
  sale_id: number;
  installment_number: number;
  amount: number;
  due_date: string;
  status: 'pendente' | 'pago';
  payment_date?: string;
  client_sales?: {
    description: string;
    installment_count: number;
    clients: {
      name: string;
      phone?: string;
    }
  }
}

export interface ChacaraUser {
  id: number;
  name: string;
  phone: string;
  street?: string;
  house_number?: string;
  cpf?: string;
  rua?: string;
  casa?: string;
  last_reading: number;
  last_water_reading?: number;
  has_energy?: boolean;
  has_water?: boolean;
  energy_meters_count?: number;
  water_meters_count?: number;
  last_reading_2?: number;
  last_water_reading_2?: number;
  energy_active?: boolean;
  water_active?: boolean;
  energy_meter_statuses?: boolean[];
  water_meter_statuses?: boolean[];
  energy_readings?: { prev: number; curr: number }[];
  water_readings?: { prev: number; curr: number }[];
}

export interface ChacaraBill {
  id: number;
  user_id: string; // This is the owner UUID
  chacara_user_id: number; // This is the resident ID
  month_reference: string;
  reading_date: string;
  due_date: string;
  // Energy
  prev_reading: number;
  curr_reading: number;
  prev_reading_2?: number;
  curr_reading_2?: number;
  kwh_value: number;
  // Water
  water_prev_reading: number;
  water_curr_reading: number;
  water_prev_reading_2?: number;
  water_curr_reading_2?: number;
  water_value: number;
  water_service_fee?: number;
  energy_readings?: { prev: number; curr: number }[];
  water_readings?: { prev: number; curr: number }[];
  // Apportionment
  apportionment_value: number;
  include_apportionment: boolean;
  
  reserve_fund: number;
  total: number;
  include_reserve_fund: boolean;
  status: 'pending' | 'paid' | 'partial';
  payment_date?: string;
  amount_paid?: number;
  paid_categories?: Record<string, boolean>;
  is_divergent?: boolean;
  observations?: string;
  created_at?: string;
}

export interface ChacaraSettings {
  id: number;
  default_kwh: number;
  default_water_value: number;
  default_water_service_fee?: number;
  default_apportionment_value: number;
  default_due_day: number;
  default_reading_day: number;
  reserve_fund_value: number;
  default_month_reference?: string;
  whatsapp_observation?: string;
}

export interface ChacaraAccountability {
  id: string;
  user_id: string;
  month_reference: string;
  initial_reserve_fund: number;
  initial_apportionment: number;
  initial_services: number;
  created_at?: string;
}

export interface ChacaraExpense {
  id: string;
  accountability_id: string;
  month_reference?: string;
  description: string;
  category: string;
  amount: number;
  date: string;
  receipt_url?: string;
  created_at?: string;
}

export interface PersonalTask {
  id: number;
  user_id?: string;
  title: string;
  description?: string;
  due_date?: string;
  due_time?: string;
  category?: string;
  tags?: string[];
  item_type?: 'task' | 'note';
  completed_at?: string | null;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'completed';
  eisenhower_quadrant?: 'urgent_important' | 'not_urgent_important' | 'urgent_not_important' | 'not_urgent_not_important';
  created_at?: string;
}

export interface PersonalHabit {
  id: string;
  user_id?: string;
  name: string;
  frequency: 'daily' | 'weekdays' | 'custom' | 'monthly_days' | 'specific_dates';
  days_of_week: number[]; // 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sab
  month_days?: number[]; // 1..31 for monthly_days
  specific_dates?: string[]; // YYYY-MM-DD for specific_dates
  times_per_day?: number; // default 1
  duration_days?: number | null; // null/undefined = continuous
  start_date?: string | null; // YYYY-MM-DD
  target?: string;
  category?: string;
  is_active: boolean;
  created_at?: string;
}

export interface PersonalHabitLog {
  id?: string;
  habit_id: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  count?: number;
  completed_at?: string | null;
}

export type DailyMood = 'otimo' | 'bom' | 'neutro' | 'cansado' | 'dificil';

export interface PersonalDailyCheckin {
  id?: string;
  date: string; // YYYY-MM-DD
  mood: DailyMood;
  energy: 1 | 2 | 3 | 4 | 5;
  note?: string;
  created_at?: string;
  updated_at?: string;
}

export interface EmailTemplate {
  id: number;
  name: string;
  subject_template: string;
  body_template: string;
  created_at?: string;
}

export interface Escala {
  id: number;
  name: string;
  description?: string;
  email_subject_template?: string;
  email_body_template?: string;
  template_id?: number;
  created_at?: string;
}

export interface EscalaEmail {
  id: number;
  escala_id: number;
  email: string;
  created_at?: string;
}
