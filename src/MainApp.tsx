import React, { useState, useEffect, useCallback, useMemo, Suspense, lazy } from 'react';
import { 
  BookOpen, 
  Calendar, 
  CheckCircle2, 
  LayoutDashboard, 
  Users, 
  Plus, 
  Trash2, 
  Edit2, 
  Save, 
  Download,
  GraduationCap,
  FileText,
  MonitorPlay,
  Layers,
  Edit3,
  Settings,
  LogOut,
  Shield,
  Bell,
  Wallet,
  TrendingUp,
  TrendingDown,
  DollarSign,
  PieChart,
  CreditCard,
  Banknote,
  ArrowRight,
  ArrowRightLeft,
  AlertTriangle,
  ShoppingCart,
  Clock,
  UserPlus,
  ShoppingBag,
  Zap,
  Briefcase,
  History,
  Search,
  Filter,
  ChevronUp,
  ChevronDown,
  Trees,
  PlusCircle,
  Check,
  Phone,
  MessageSquare,
  User,
  ListTodo,
  LayoutGrid,
  AlertCircle,
  X,
  BrainCircuit,
  Megaphone,
  Key,
  Lock,
  Menu,
  Home
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { Session, SupabaseClient } from '@supabase/supabase-js';
import { Subject, Attendance, Activities, WebContent, DashboardData, Period, FinancialCategory, FinancialAccount, FinancialTransaction, FinancialTransactionSplit, FinancialPurchaseAllocation, PaymentMethodType, Client, ClientSale, ClientInstallment, PersonalTask, PersonalHabit, PersonalHabitLog, PersonalDailyCheckin, DailyMood } from './types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toPng } from 'html-to-image';
import { PdfService } from './lib/PdfService';
import * as XLSX from 'xlsx';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell, PieChart as RechartsPieChart, Pie } from 'recharts';
import { NotificationCenter } from './components/NotificationCenter';
import { WorkEscalas } from './components/WorkEscalas';
import { FinancialMetricCard, FinancialHeader, FinancialStatusBadge } from './components/FinancialComponents';
import { AppModule } from './components/Sidebar';
import { HomePage, QuickNoteItem } from './components/HomePage';
import { PersonalModule } from './components/PersonalModule';
import { ModuleBottomNav } from './components/ModuleSubNav';
import { FloatingDockNav } from './components/FloatingDockNav';
import {
  round2,
  normalizeDateStr,
  calculateCreditCardInvoiceDates,
  isCardDueOnPurchaseDate,
  getCreditCardInvoiceWindow,
  doesTransactionBelongToCompetence,
  distributeInstallmentsCents,
  distributeByPercentagesCents,
  distributeAllocationsMatrixCents,
  validatePurchaseDivisions,
  isCompositeParentTransaction,
  isCompositeChildTransaction,
  getPaymentMethodLabel,
  inferDefaultPaymentMethod,
  resolvePurchaseGroup,
  buildPurchaseGroupSummaryMap,
  getTransactionPaidAndPending,
  parseSplitsSafe,
  ResolvedPurchaseGroup,
  getAccountCreditLimit,
  isInvoicePaymentTransaction,
  isTransferTransaction,
  computeFinancialDashboard,
} from './lib/financeMath';

const parseMonthYear = (str: string) => {
  if (!str) return { m: 0, y: 0 };
  const match = str.match(/([a-zA-Z]+|\d+)[/\s-]+(\d{4})/);
  if (match) {
    let mStr = match[1].toLowerCase();
    let y = Number(match[2]);
    let m = 0;
    if (!isNaN(Number(mStr))) {
      m = Number(mStr);
    } else {
      const months = {
        'jan': 1, 'fev': 2, 'feb': 2, 'mar': 3, 'abr': 4, 'apr': 4,
        'mai': 5, 'may': 5, 'jun': 6, 'jul': 7, 'ago': 8, 'aug': 8,
        'set': 9, 'sep': 9, 'out': 10, 'oct': 10, 'nov': 11, 'dez': 12, 'dec': 12
      };
      for (const [key, val] of Object.entries(months)) {
        if (mStr.startsWith(key)) {
          m = val;
          break;
        }
      }
    }
    return { m, y };
  }
  return { m: 0, y: 0 };
};

// --- Components ---

const TabButton = ({ active, onClick, icon: Icon, label }: { active: boolean, onClick: () => void, icon: any, label: string }) => (
  <motion.button
    whileTap={{ scale: 0.96 }}
    onClick={onClick}
    className={cn(
      "relative flex flex-col items-center justify-center py-2.5 px-1 transition-colors duration-150 flex-1 min-w-0 cursor-pointer",
      active ? "text-[#0071e3] dark:text-[#0a84ff]" : "text-[#86868b] dark:text-zinc-400 hover:text-[#1d1d1f] dark:hover:text-white"
    )}
  >
    {active && (
      <motion.div
        layoutId="activeTabIndicator"
        className="absolute inset-0 bg-black/[0.04] dark:bg-white/[0.08] rounded-xl"
        initial={false}
        transition={{ type: "spring", stiffness: 500, damping: 35 }}
      />
    )}
    <div className="relative z-10 flex flex-col items-center w-full">
      <motion.div
        animate={{ scale: active ? 1.05 : 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
      >
        <Icon size={17} className="mb-1" />
      </motion.div>
      <span className={cn(
        "text-[10px] md:text-xs tracking-tight truncate w-full text-center transition-colors duration-150", 
        active ? "text-[#0071e3] dark:text-[#0a84ff] font-semibold" : "text-[#86868b] dark:text-zinc-400 font-medium"
      )}>
        {label}
      </span>
    </div>
  </motion.button>
);

const Card = ({ children, title, icon: Icon, className = "" }: { children: React.ReactNode, title?: string, icon?: any, key?: any, className?: string }) => (
  <div className={cn("bg-white dark:bg-[#1c1c1e] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs overflow-hidden mb-6 transition-all hover:border-black/[0.1] dark:hover:border-white/[0.14]", className)}>
    {title && (
      <div className="px-5 md:px-6 py-3.5 border-b border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between bg-white/70 dark:bg-white/[0.02]">
        <div className="flex items-center gap-2.5">
          {Icon && <Icon size={17} className="text-[#1d1d1f] dark:text-[#f5f5f7]" />}
          <h3 className="font-bold text-[#1d1d1f] dark:text-[#f5f5f7] text-sm sm:text-base tracking-tight">{title}</h3>
        </div>
      </div>
    )}
    <div className="p-5 md:p-6">
      {children}
    </div>
  </div>
);

const Input = ({ label, type = "text", className = "", containerClassName = "", noMargin = false, ...props }: any) => (
  <div className={cn("w-full", !noMargin && "mb-4", containerClassName)}>
    {label && <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">{label}</label>}
    <input
      type={type}
      autoComplete="off"
      spellCheck="false"
      {...props}
      className={cn(
        "w-full px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all text-xs sm:text-sm font-medium placeholder:text-[#86868b] dark:placeholder:text-zinc-500 text-[#1d1d1f] dark:text-[#f5f5f7]",
        className
      )}
    />
  </div>
);

const Select = ({ label, options, className = "", containerClassName = "", noMargin = false, ...props }: any) => (
  <div className={cn("w-full", !noMargin && "mb-4", containerClassName)}>
    {label && <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">{label}</label>}
    <select
      {...props}
      className={cn(
        "w-full px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all text-xs sm:text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7] appearance-none cursor-pointer",
        className
      )}
    >
      <option value="">Selecione...</option>
      {options.map((opt: any) => (
        <option key={opt.id} value={opt.id}>{opt.month_year || opt.name} {opt.subject_name ? `- ${opt.subject_name}` : ''}</option>
      ))}
    </select>
  </div>
);


// --- Main App ---

const ResponsibleManager = lazy(() => import('./components/ResponsibleManager').then(mod => ({ default: mod.ResponsibleManager })));
const FixedBillsManager = lazy(() => import('./components/FixedBillsManager').then(mod => ({ default: mod.FixedBillsManager })));
const ChacaraManager = lazy(() => import('./components/ChacaraManager').then(mod => ({ default: mod.ChacaraManager })));
const ChacaraFinanceDashboard = lazy(() => import('./components/ChacaraFinanceDashboard').then(mod => ({ default: mod.ChacaraFinanceDashboard })));
const SafetyReportGenerator = lazy(() => import('./components/SafetyReportGenerator').then(mod => ({ default: mod.SafetyReportGenerator })));
const MarketingManager = lazy(() => import('./components/MarketingManager').then(mod => ({ default: mod.MarketingManager })));
import { useDialog } from './components/DialogContext';

export const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
};

export const WhatsAppIcon = ({ size = 20, className = "" }: { size?: number, className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.067 2.877 1.215 3.076.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

export default function MainApp({ onLogout, session, supabaseClient }: { onLogout: () => void, session: Session | null, supabaseClient: SupabaseClient | null }) {
  const { confirm: dialogConfirm, alert: dialogAlert, askOptions } = useDialog();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedPeriodFilter, setSelectedPeriodFilter] = useState<string>('all');
  const [selectedSubjectDashboardFilter, setSelectedSubjectDashboardFilter] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [usersError, setUsersError] = useState<string | null>(null);

  // Form States
  const [subjectForm, setSubjectForm] = useState({ 
    month_year: '', 
    subject_name: '', 
    professor: '', 
    workload: '', 
    period_id: ''
  });
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  
  const [periodForm, setPeriodForm] = useState({ name: '' });
  const [editingPeriod, setEditingPeriod] = useState<Period | null>(null);
  
  const [attendanceForm, setAttendanceForm] = useState<Partial<Attendance>>({});
  const [activitiesForm, setActivitiesForm] = useState<Partial<Activities>>({});
  const [webContentForm, setWebContentForm] = useState<Partial<WebContent>>({});
  const [dashboardData, setDashboardData] = useState<DashboardData[]>([]);
  const [chacaraBills, setChacaraBills] = useState<any[]>([]);
  const [isEditing, setIsEditing] = useState<Record<string, boolean>>({});
  const [settingsSubjectId, setSettingsSubjectId] = useState<string>('');

  const [settingsForm, setSettingsForm] = useState<Partial<Activities>>({});

  const [gradeConfig3rd, setGradeConfig3rd] = useState(() => {
    try {
      const saved = localStorage.getItem('academic_grade_config_3rd');
      return saved ? JSON.parse(saved) : {
        act1_max: '3500',
        act2_max: '3500',
        exam_max: '5000',
        min_passing: '6000'
      };
    } catch {
      return {
        act1_max: '3500',
        act2_max: '3500',
        exam_max: '5000',
        min_passing: '6000'
      };
    }
  });

  const handleSaveGradeConfig3rd = () => {
    try {
      localStorage.setItem('academic_grade_config_3rd', JSON.stringify(gradeConfig3rd));
      dialogAlert('Configuração de notas a partir do 3° período salva com sucesso!', 'Sucesso');
    } catch (e) {
      dialogAlert('Erro ao salvar configuração.');
    }
  };

  // Main Module State (includes 'home' as default)
  const [activeModule, setActiveModule] = useState<AppModule>('home');
  const [coverCustomizerOpen, setCoverCustomizerOpen] = useState(false);
  const [quickNotes, setQuickNotes] = useState<QuickNoteItem[]>(() => {
    try {
      const saved = localStorage.getItem('organizaai_quick_notes');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleAddQuickNote = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setQuickNotes((prev) => {
      const next: QuickNoteItem[] = [
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text: trimmed, createdAt: new Date().toISOString() },
        ...prev,
      ];
      try {
        localStorage.setItem('organizaai_quick_notes', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleDeleteQuickNote = (id: string) => {
    setQuickNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      try {
        localStorage.setItem('organizaai_quick_notes', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [finCategories, setFinCategories] = useState<FinancialCategory[]>([]);
  const [finAccounts, setFinAccounts] = useState<FinancialAccount[]>([]);
  const [finTransactions, setFinTransactions] = useState<FinancialTransaction[]>([]);
  const [finResponsibles, setFinResponsibles] = useState<any[]>([]);
  const [finDashboard, setFinDashboard] = useState<any>(null);
  const [isUpdatingDueDates, setIsUpdatingDueDates] = useState(false);
  const [isResettingFinance, setIsResettingFinance] = useState(false);

  const [finFilter, setFinFilter] = useState({
    month: new Date().getMonth(),
    year: new Date().getFullYear()
  });

  const canonicalFinDashboard = useMemo(
    () =>
      computeFinancialDashboard({
        transactions: finTransactions,
        accounts: finAccounts,
        categories: finCategories,
        month: finFilter.month,
        year: finFilter.year,
      }),
    [finTransactions, finAccounts, finCategories, finFilter.month, finFilter.year]
  );

  const activeFinDashboard = useMemo(() => {
    // Prefer canonical client computation when transactions are loaded so optimistic updates match immediately;
    // fallback to server finDashboard if transactions array is empty while finDashboard has data.
    if (finTransactions.length > 0 || finAccounts.length > 0) {
      return canonicalFinDashboard;
    }
    return finDashboard || canonicalFinDashboard;
  }, [finTransactions.length, finAccounts.length, canonicalFinDashboard, finDashboard]);
  const purchaseGroupSummaryMap = useMemo(
    () => buildPurchaseGroupSummaryMap(finTransactions),
    [finTransactions]
  );
  const [selectedPersonFilter, setSelectedPersonFilter] = useState<string>('all');
  
  // Client Module State
  const [clients, setClients] = useState<Client[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [clientSales, setClientSales] = useState<ClientSale[]>([]);
  const [clientInstallments, setClientInstallments] = useState<ClientInstallment[]>([]);
  const [clientForm, setClientForm] = useState({ name: '', phone: '' });
  const [whatsappMessageTemplate, setWhatsappMessageTemplate] = useState('Olá {nome}, tudo bem?');
  const [sentMessages, setSentMessages] = useState<string[]>([]);
  
  // Personal Tasks, Habits & Daily Check-ins State
  const [personalTasks, setPersonalTasks] = useState<PersonalTask[]>([]);
  const [personalHabits, setPersonalHabits] = useState<PersonalHabit[]>([]);
  const [personalHabitLogs, setPersonalHabitLogs] = useState<PersonalHabitLog[]>([]);
  const [personalCheckins, setPersonalCheckins] = useState<PersonalDailyCheckin[]>([]);
  const [personalTaskForm, setPersonalTaskForm] = useState<Partial<PersonalTask>>({
    title: '',
    description: '',
    due_date: '',
    priority: 'medium',
    status: 'pending',
    eisenhower_quadrant: 'not_urgent_not_important'
  });
  
  // Escalas State
  const [escalas, setEscalas] = useState<any[]>([]);
  const [escalaEmails, setEscalaEmails] = useState<any[]>([]);
  const [clientSaleForm, setClientSaleForm] = useState({
    client_id: '',
    description: '',
    total_amount: '',
    installment_count: '1',
    purchase_date: new Date().toISOString().split('T')[0],
    due_day: '10'
  });
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  
  const [finCategoryForm, setFinCategoryForm] = useState({ name: '', type: 'despesa' });
  
  const [finAccountForm, setFinAccountForm] = useState({ name: '', initial_balance: '', credit_limit: '', type: 'corrente', closing_day: '', due_day: '', due_on_purchase: false });
  type FormPaymentPart = {
    part_id: string;
    payment_method: PaymentMethodType;
    account_id: string;
    amount: string;
    amountTouched: boolean;
    installments: string;
    status: 'pago' | 'pendente';
  };
  const createDefaultPaymentPart = (idx = 1): FormPaymentPart => ({
    part_id: `part_${idx}`,
    payment_method: 'pix',
    account_id: '',
    amount: '',
    amountTouched: false,
    installments: '1',
    status: 'pago',
  });
  const createEmptyFinTxForm = () => ({
    description: '',
    amount: '',
    discount: '',
    type: 'despesa',
    category_id: '',
    account_id: '',
    to_account_id: '',
    is_transfer: false,
    date: new Date().toISOString().split('T')[0],
    due_date: '',
    status: 'pago',
    is_installment: false,
    total_installments: '1',
    responsibleMode: 'value' as 'value' | 'percent',
    splits: [] as FinancialTransactionSplit[],
    payment_parts: [createDefaultPaymentPart(1)] as FormPaymentPart[],
    allocations: [] as FinancialPurchaseAllocation[],
    allocationsTouched: false,
  });
  const [finTransactionForm, setFinTransactionForm] = useState(createEmptyFinTxForm);
  const [inlineNewRespPrompt, setInlineNewRespPrompt] = useState<{ index: number; name: string } | null>(null);
  const [selectedCreditCardId, setSelectedCreditCardId] = useState<string>('');
  const [payInvoiceModal, setPayInvoiceModal] = useState<{
    cardId: number;
    cardName: string;
    totalPending: number;
    payingAccountId: string;
    paymentDate: string;
  } | null>(null);
  
  const [editingFinCategory, setEditingFinCategory] = useState<FinancialCategory | null>(null);
  const [editingFinAccount, setEditingFinAccount] = useState<FinancialAccount | null>(null);
  const [editingFinTransaction, setEditingFinTransaction] = useState<FinancialTransaction | null>(null);
  const [editingPurchaseGroup, setEditingPurchaseGroup] = useState<ResolvedPurchaseGroup | null>(null);
  const [editingClientInstallment, setEditingClientInstallment] = useState<ClientInstallment | null>(null);
  const [clientInstallmentForm, setClientInstallmentForm] = useState({
    amount: '',
    due_date: '',
    status: 'pendente' as 'pendente' | 'pago'
  });
  const [expandedTransactions, setExpandedTransactions] = useState<Set<number>>(new Set());
  const [expandedPurchaseDetails, setExpandedPurchaseDetails] = useState<Set<number>>(new Set());
  const [finExtractFilter, setFinExtractFilter] = useState({
    type: 'all',
    category_id: 'all',
    account_id: 'all',
    status: 'all',
    responsible: 'all',
    search: '',
    showAllMonths: false,
    sortBy: 'id'
  });
  const [selectedAccountForDetails, setSelectedAccountForDetails] = useState<any>(null);

  const toggleTransaction = (id: number) => {
    const newSet = new Set(expandedTransactions);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedTransactions(newSet);
  };

  const togglePurchaseDetails = (id: number) => {
    setExpandedPurchaseDetails((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderPurchaseDetailsPanel = (groupSummary: ResolvedPurchaseGroup) => {
    return (
      <div className="px-4 py-3.5 bg-gray-50/80 dark:bg-white/[0.025] border-t border-gray-100 dark:border-white/[0.06] space-y-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200/60 dark:border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-3 tabular-nums text-[11px] text-gray-600 dark:text-zinc-300">
            <span>
              Total: <strong className="text-gray-900 dark:text-zinc-100">R$ {groupSummary.totalAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
            </span>
            {groupSummary.discountAmount > 0 && (
              <span className="text-emerald-600 dark:text-emerald-400">
                (Bruto R$ {groupSummary.grossAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Desc R$ {groupSummary.discountAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})
              </span>
            )}
            <span>
              Pago: <strong className="text-emerald-600 dark:text-emerald-400">R$ {groupSummary.paidAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
            </span>
            <span>
              Pendente: <strong className="text-amber-600 dark:text-amber-400">R$ {groupSummary.pendingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
            Detalhamento da compra
          </span>
        </div>

        {/* Formas de Pagamento */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
            Formas de pagamento ({groupSummary.paymentParts.length})
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {groupSummary.paymentParts.map((part, pIdx) => {
              const pAcc = finAccounts.find((a) => a.id === Number(part.account_id));
              return (
                <div
                  key={part.part_id || pIdx}
                  className="p-2.5 rounded-xl bg-white dark:bg-zinc-900/80 border border-gray-200/80 dark:border-white/[0.07] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-800 dark:text-zinc-100">
                        {getPaymentMethodLabel(part.payment_method)}
                        {part.installments > 1 && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold">
                            {part.installments}x
                          </span>
                        )}
                      </span>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">
                        {pAcc?.name || 'Conta removida'}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-bold text-gray-900 dark:text-zinc-100">
                        R$ {Number(part.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                      <span className={cn(
                        "text-[10px] font-bold",
                        part.pendingCount === 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : part.paidCount > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-gray-400 dark:text-zinc-500"
                      )}>
                        {part.pendingCount === 0 ? 'Quitado' : part.paidCount > 0 ? `${part.paidCount}/${part.children.length} pagas` : 'Pendente'}
                      </span>
                    </div>
                  </div>
                  {part.children.length > 0 && (
                    <div className="space-y-1 pt-1.5 border-t border-gray-100 dark:border-white/[0.06]">
                      {part.children.map((ch) => (
                        <div key={ch.id} className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                          <span className="text-gray-600 dark:text-zinc-300 truncate">
                            {ch.is_installment ? `Parcela ${ch.installment_number}/${ch.total_installments}` : 'À vista'}
                            {ch.due_date ? ` • Venc ${formatDateString(ch.due_date)}` : ''}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold text-gray-800 dark:text-zinc-200">
                              R$ {Number(ch.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleSingleInstallmentStatus(ch)}
                              className={cn(
                                "px-2 py-0.5 rounded font-bold text-[10px] cursor-pointer transition-colors",
                                ch.status === 'pago'
                                  ? "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                                  : "bg-gray-100 dark:bg-white/[0.08] text-gray-600 dark:text-zinc-300 hover:bg-emerald-600 hover:text-white"
                              )}
                              title="Alternar status deste pagamento/parcela"
                            >
                              {ch.status === 'pago' ? 'Pago' : 'Pendente'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Responsáveis */}
        {groupSummary.splits.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Responsáveis ({groupSummary.splits.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {groupSummary.splits.map((sp, sIdx) => (
                <button
                  key={sIdx}
                  type="button"
                  onClick={() => handleToggleSplitStatus(groupSummary.anchor, sIdx)}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer tabular-nums",
                    sp.status === 'pago'
                      ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                      : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-white/[0.08] text-gray-700 dark:text-zinc-200 hover:border-indigo-400"
                  )}
                  title="Clique para alternar pagamento deste responsável"
                >
                  <span className={sp.status === 'pago' ? "line-through" : ""}>{sp.name}</span>
                  <span className="font-bold">R$ {Number(sp.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  {sp.percentage != null && (
                    <span className="text-[10px] opacity-70">({Number(sp.percentage).toFixed(1)}%)</span>
                  )}
                  {sp.status === 'pago' && <Check size={11} />}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Matriz Cruzada Responsável x Forma de Pagamento */}
        {groupSummary.allocations &&
          groupSummary.allocations.length > 0 &&
          groupSummary.splits.length > 0 &&
          groupSummary.paymentParts.length > 1 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                Distribuição por Responsável × Forma de Pagamento
              </p>
              <div className="overflow-x-auto rounded-xl border border-gray-200/80 dark:border-white/[0.07] bg-white dark:bg-zinc-900/80">
                <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-white/[0.06] bg-gray-50/70 dark:bg-white/[0.02]">
                      <th className="py-2 px-3 font-bold text-gray-600 dark:text-zinc-300">Responsável</th>
                      {groupSummary.paymentParts.map((part, pIdx) => {
                        const pAcc = finAccounts.find((a) => a.id === Number(part.account_id));
                        return (
                          <th key={part.part_id || pIdx} className="py-2 px-3 text-right font-bold text-gray-600 dark:text-zinc-300 whitespace-nowrap">
                            {pAcc?.name || getPaymentMethodLabel(part.payment_method)}
                            {part.installments > 1 ? ` (${part.installments}x)` : ''}
                          </th>
                        );
                      })}
                      <th className="py-2 px-3 text-right font-bold text-gray-800 dark:text-zinc-100">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupSummary.splits.map((sp, rIdx) => {
                      const rowTotal = round2(
                        groupSummary.paymentParts.reduce((s, part) => {
                          const cell = groupSummary.allocations.find(
                            (a) =>
                              a.responsible_name.toLowerCase() === sp.name.toLowerCase() &&
                              a.part_id === part.part_id
                          );
                          return s + Number(cell?.amount || 0);
                        }, 0)
                      );
                      return (
                        <tr key={rIdx} className="border-b border-gray-100/70 dark:border-white/[0.04]">
                          <td className="py-1.5 px-3 font-semibold text-gray-800 dark:text-zinc-200">{sp.name}</td>
                          {groupSummary.paymentParts.map((part, pIdx) => {
                            const cell = groupSummary.allocations.find(
                              (a) =>
                                a.responsible_name.toLowerCase() === sp.name.toLowerCase() &&
                                a.part_id === part.part_id
                            );
                            const cellAmt = Number(cell?.amount || 0);
                            return (
                              <td key={part.part_id || pIdx} className="py-1.5 px-3 text-right text-gray-600 dark:text-zinc-300">
                                R$ {cellAmt.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </td>
                            );
                          })}
                          <td className="py-1.5 px-3 text-right font-bold text-gray-900 dark:text-zinc-100">
                            R$ {rowTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50/70 dark:bg-white/[0.02] font-bold">
                      <td className="py-1.5 px-3 text-gray-700 dark:text-zinc-200">Total</td>
                      {groupSummary.paymentParts.map((part, pIdx) => (
                        <td key={part.part_id || pIdx} className="py-1.5 px-3 text-right text-gray-800 dark:text-zinc-100">
                          R$ {Number(part.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                      ))}
                      <td className="py-1.5 px-3 text-right text-indigo-600 dark:text-indigo-400">
                        R$ {Number(groupSummary.totalAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
      </div>
    );
  };

  const fetchWithAuth = useCallback(async (url: string, options: RequestInit = {}) => {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
      'Authorization': `Bearer ${session?.access_token}`
    } as HeadersInit;
    const response = await fetch(url, { ...options, headers });
    if (response.ok) {
      console.log(`[fetchWithAuth SUCCESS] ${options.method || 'GET'} ${url}`, { status: response.status });
    } else {
      console.warn(`[fetchWithAuth FAILED] ${options.method || 'GET'} ${url}`, { status: response.status });
    }
    return response;
  }, [session]);

  const toggleEdit = (key: string) => {
    setIsEditing(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSaveSettings = async (data: any) => {
    if (!settingsSubjectId) return;
    
    // Convert empty strings to null
    const payload = Object.entries(data).reduce((acc: any, [key, value]) => {
      acc[key] = value === '' ? null : value;
      return acc;
    }, {});

    try {
      const res = await fetchWithAuth(`/api/activities/${settingsSubjectId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchDashboard();
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar: ${err.message || 'Erro desconhecido'}`);
      }
    } catch (e) {
      dialogAlert("Erro de conexão ao salvar.");
    }
  };

  const fetchPeriods = async () => {
    try {
      const res = await fetchWithAuth('/api/periods');
      if (res.ok) {
        const data = await res.json();
        setPeriods(Array.isArray(data) ? data : []);
      } else {
        console.error("Error in fetchPeriods:", res.status, await res.text().catch(()=>''));
        setPeriods([]);
      }
    } catch (e) {
      console.error("Error fetching in fetchPeriods:", e);
      setPeriods([]);
    }
  };

  const fetchSubjects = async () => {
    try {
      const res = await fetchWithAuth('/api/subjects');
      if (res.ok) {
        const data = await res.json();
        setSubjects(Array.isArray(data) ? data : []);
      } else {
        console.error("Error in fetchSubjects:", res.status, await res.text().catch(()=>''));
        setSubjects([]);
      }
    } catch (e) {
      console.error("Error fetching in fetchSubjects:", e);
      setSubjects([]);
    }
  };

  const calculateFinalScore = (item: DashboardData) => {
    const av1 = Math.min(item.act1_grade || 0, 2500);
    const av2 = Math.min(item.act2_grade || 0, 2500);
    const exam = Math.min(item.exam_grade || 0, 5000);
    
    const activityBonus = (item.act1_status === 'Concluída' ? 200 : 0) + (item.act2_status === 'Concluída' ? 200 : 0);
    const webBonus = (item.c1_watched || 0) * 400 + (item.c2_watched || 0) * 400 + (item.c3_watched || 0) * 400 + (item.c4_watched || 0) * 400;
    
    return av1 + av2 + exam + activityBonus + webBonus;
  };

  const fetchDashboard = async () => {
    try {
      const res = await fetchWithAuth('/api/dashboard');
      if (res.ok) {
        const data = await res.json();
        const dashboardArray = Array.isArray(data) ? data : [];
        setDashboardData(dashboardArray);
      } else {
        console.error("Error in fetchDashboard:", res.status, await res.text().catch(()=>''));
        setDashboardData([]);
      }
    } catch (e) {
      console.error("Error fetching dashboard:", e);
      setDashboardData([]);
    }
  };

  const fetchChacaraBills = async () => {
    try {
      const res = await fetchWithAuth('/api/chacara/bills');
      if (res.ok) {
        const data = await res.json();
        setChacaraBills(Array.isArray(data) ? data : []);
      } else {
        console.error("Error in fetchChacaraBills:", res.status, await res.text().catch(()=>''));
        setChacaraBills([]);
      }
    } catch (e) {
      console.error("Error fetching in fetchChacaraBills:", e);
      setChacaraBills([]);
    }
  };

  const fetchUsers = async () => {
    try {
      setUsersError(null);
      const res = await fetchWithAuth('/api/users');
      if (res.status === 501) {
        // Service role key missing
        const errorData = await res.json().catch(() => ({}));
        setUsersError(errorData.error || "Service role key not configured on server.");
        setUsersList([]);
        return;
      }
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        setUsersError(errorData.error || `Error ${res.status}: Failed to fetch users`);
        setUsersList([]);
        return;
      }
      const data = await res.json();
      setUsersList(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.error("Error fetching users:", e);
      setUsersError(e.message || "Network error fetching users");
    }
  };

  // --- Financial Module Functions ---

  const fetchFinancialData = useCallback(async () => {
    try {
      const query = `?month=${finFilter.month}&year=${finFilter.year}`;
      const [catRes, accRes, transRes, dashRes] = await Promise.all([
        fetchWithAuth('/api/finance/categories'),
        fetchWithAuth('/api/finance/accounts'),
        fetchWithAuth('/api/finance/transactions'),
        fetchWithAuth(`/api/finance/dashboard${query}`)
      ]);
      
      let cats = [], accs = [], trans = [], dash = null;

      if (catRes.ok) {
        const text = await catRes.text();
        cats = text.startsWith('<') ? [] : JSON.parse(text);
        if (text.startsWith('<')) console.error('catRes returned HTML:', text.slice(0, 100));
      }
      if (accRes.ok) {
        const text = await accRes.text();
        accs = text.startsWith('<') ? [] : JSON.parse(text);
        if (text.startsWith('<')) console.error('accRes returned HTML:', text.slice(0, 100));
      }
      if (transRes.ok) {
        const text = await transRes.text();
        trans = text.startsWith('<') ? [] : JSON.parse(text);
        if (text.startsWith('<')) console.error('transRes returned HTML:', text.slice(0, 100));
      }
      if (dashRes.ok) {
        const text = await dashRes.text();
        dash = text.startsWith('<') ? null : JSON.parse(text);
        if (text.startsWith('<')) console.error('dashRes returned HTML:', text.slice(0, 100));
      }

      setFinCategories(Array.isArray(cats) ? cats : []);
      setFinAccounts(Array.isArray(accs) ? accs : []);
      setFinTransactions(Array.isArray(trans) ? trans : []);
      setFinDashboard(dash);
    } catch (e) {
      console.error("Error fetching financial data:", e);
    }
  }, [fetchWithAuth, finFilter]);

  const fetchResponsibles = async () => {
    try {
      const res = await fetchWithAuth('/api/finance/responsibles');
      if (res.ok) {
        const data = await res.json();
        setFinResponsibles(data);
      }
    } catch (error) {
      console.error('Error fetching responsibles:', error);
    }
  };

  const fetchPersonalTasks = async () => {
    try {
      const res = await fetchWithAuth('/api/personal/tasks');
      if (res.ok) {
        const data = await res.json();
        setPersonalTasks(Array.isArray(data) ? data : []);
      } else {
        console.error("Error in fetchPersonalTasks:", res.status, await res.text().catch(()=>''));
        setPersonalTasks([]);
      }
    } catch (e) {
      console.error("Error fetching personal tasks:", e);
    }
  };

  const fetchPersonalHabits = async () => {
    try {
      const res = await fetchWithAuth('/api/personal/habits');
      if (res.ok) {
        const data = await res.json();
        setPersonalHabits(Array.isArray(data) ? data : []);
      } else {
        setPersonalHabits([]);
      }
    } catch (e) {
      console.error("Error fetching personal habits:", e);
    }
  };

  const fetchPersonalHabitLogs = async () => {
    try {
      const res = await fetchWithAuth('/api/personal/habit-logs');
      if (res.ok) {
        const data = await res.json();
        setPersonalHabitLogs(Array.isArray(data) ? data : []);
      } else {
        setPersonalHabitLogs([]);
      }
    } catch (e) {
      console.error("Error fetching personal habit logs:", e);
    }
  };

  const fetchPersonalCheckins = async () => {
    try {
      const res = await fetchWithAuth('/api/personal/checkins');
      if (res.ok) {
        const data = await res.json();
        setPersonalCheckins(Array.isArray(data) ? data : []);
      } else {
        setPersonalCheckins([]);
      }
    } catch (e) {
      console.error("Error fetching personal checkins:", e);
    }
  };

  const fetchEscalas = async () => {
    try {
      const res = await fetchWithAuth('/api/work/escalas');
      if (res.ok) {
        setEscalas(await res.json());
      }
    } catch (e) {
      console.error("Error fetching escalas:", e);
    }
  };

  const generateEmailMessage = (escalaName: string, month: number, year: number) => {
    const greeting = getGreeting();
    const date = new Date(year, month);
    const monthName = date.toLocaleString('pt-BR', { month: 'long' });
    
    return `${greeting}!
Segue escala de revezamento ${escalaName} referente ao mês de ${monthName} de ${year}.
Informo que as escalas da GMNL já estão disponíveis no site.
Escalas GMNL ${year}`;
  }

  const fetchClients = async () => {
    try {
      const res = await fetchWithAuth('/api/clients');
      if (res.ok) {
        const data = await res.json();
        setClients(Array.isArray(data) ? data : []);
      } else {
        console.error("Error in fetchClients:", res.status, await res.text().catch(()=>''));
        setClients([]);
      }
    } catch (e) {
      console.error("Error fetching clients:", e);
    }
  };

  const fetchClientSales = async () => {
    try {
      const res = await fetchWithAuth('/api/client-sales');
      if (res.ok) {
        const data = await res.json();
        setClientSales(Array.isArray(data) ? data : []);
      } else {
        console.error("Error in fetchClientSales:", res.status, await res.text().catch(()=>''));
        setClientSales([]);
      }
    } catch (e) {
      console.error("Error fetching client sales:", e);
    }
  };

  const fetchClientInstallments = async () => {
    try {
      const query = `?month=${finFilter.month}&year=${finFilter.year}`;
      const res = await fetchWithAuth(`/api/client-installments${query}`);
      if (res.ok) {
        const data = await res.json();
        setClientInstallments(Array.isArray(data) ? data : []);
      } else {
        console.error("Error in fetchClientInstallments:", res.status, await res.text().catch(()=>''));
        setClientInstallments([]);
      }
    } catch (e) {
      console.error("Error fetching client installments:", e);
    }
  };

  useEffect(() => {
    if (activeModule === 'home') {
      fetchFinancialData();
      fetchPersonalTasks();
      fetchPersonalHabits();
      fetchPersonalHabitLogs();
      fetchPersonalCheckins();
      fetchChacaraBills();
      fetchClients();
      fetchClientSales();
      fetchClientInstallments();
      fetchDashboard();
      fetchEscalas();
    } else if (activeModule === 'financial' || activeModule === 'work') {
      fetchFinancialData();
      if (activeModule === 'financial') {
        fetchResponsibles();
      }
      fetchClients();
      fetchClientSales();
      fetchClientInstallments();
      if (activeModule === 'work') fetchEscalas();
    } else if (activeModule === 'personal') {
      fetchPersonalTasks();
      fetchPersonalHabits();
      fetchPersonalHabitLogs();
      fetchPersonalCheckins();
    }
  }, [activeModule, activeTab, fetchFinancialData, finFilter]);

  const handleSavePersonalTask = async () => {
    try {
      if (personalTaskForm.id) {
        await fetchWithAuth(`/api/personal/tasks/${personalTaskForm.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(personalTaskForm)
        });
      } else {
        await fetchWithAuth('/api/personal/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(personalTaskForm)
        });
      }
      setPersonalTaskForm({ title: '', description: '', due_date: '', priority: 'medium', status: 'pending', eisenhower_quadrant: 'not_urgent_not_important' });
      fetchPersonalTasks();
      dialogAlert('Tarefa salva com sucesso!', 'Sucesso');
    } catch (e) {
      console.error("Error saving personal task:", e);
    }
  };

  const handleDeletePersonalTask = async (id: number) => {
    try {
      await fetchWithAuth(`/api/personal/tasks/${id}`, { method: 'DELETE' });
      fetchPersonalTasks();
    } catch (e) {
      console.error("Error deleting personal task:", e);
    }
  };

  const handleTogglePersonalTask = async (task: PersonalTask) => {
    try {
      await fetchWithAuth(`/api/personal/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...task, status: task.status === 'pending' ? 'completed' : 'pending' })
      });
      fetchPersonalTasks();
    } catch (e) {
      console.error("Error toggling personal task:", e);
    }
  };

  const handleQuickCreateTask = async (task: {
    title: string;
    due_date?: string;
    due_time?: string;
    category?: string;
    item_type?: 'task' | 'note';
    priority: 'low' | 'medium' | 'high';
  }) => {
    try {
      const res = await fetchWithAuth('/api/personal/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title,
          description: '',
          due_date: task.due_date || '',
          due_time: task.due_time || '',
          category: task.category || '',
          item_type: task.item_type || 'task',
          priority: task.priority,
          status: 'pending',
          eisenhower_quadrant:
            task.priority === 'high' ? 'urgent_important' : 'not_urgent_important',
        }),
      });
      if (res.ok) {
        fetchPersonalTasks();
      }
    } catch (e) {
      console.error('Error quick-creating personal task:', e);
    }
  };

  const handleCreateOrUpdatePersonalTask = async (task: Partial<PersonalTask>) => {
    const isEdit = Boolean(task.id);
    const url = isEdit ? `/api/personal/tasks/${task.id}` : '/api/personal/tasks';
    const method = isEdit ? 'PUT' : 'POST';
    const res = await fetchWithAuth(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      dialogAlert(err?.error || 'Não foi possível salvar a tarefa.', 'Erro');
      throw new Error(err?.error || 'Erro ao salvar tarefa');
    }
    await fetchPersonalTasks();
  };

  const handleReschedulePersonalTask = async (task: PersonalTask, newDate: string) => {
    const res = await fetchWithAuth(`/api/personal/tasks/${task.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...task, due_date: newDate }),
    });
    if (res.ok) {
      await fetchPersonalTasks();
    }
  };

  const handleSaveHabit = async (habit: Partial<PersonalHabit>) => {
    const isEdit = Boolean(habit.id);
    const url = isEdit ? `/api/personal/habits/${habit.id}` : '/api/personal/habits';
    const method = isEdit ? 'PUT' : 'POST';
    const res = await fetchWithAuth(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(habit),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      dialogAlert(err?.error || 'Não foi possível salvar o hábito.', 'Erro');
      throw new Error(err?.error || 'Erro ao salvar hábito');
    }
    await fetchPersonalHabits();
  };

  const handleDeleteHabit = async (id: string) => {
    const res = await fetchWithAuth(`/api/personal/habits/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await Promise.all([fetchPersonalHabits(), fetchPersonalHabitLogs()]);
    }
  };

  const handleToggleHabitLog = async (
    habitId: string | number,
    dateStr: string,
    completed?: boolean,
    explicitCount?: number
  ) => {
    const cleanDate = String(dateStr).split('T')[0];
    const hId = String(habitId);
    const habitObj = personalHabits.find((h) => String(h.id) === hId);
    const targetTimes = Math.max(1, Number(habitObj?.times_per_day || 1));

    const existing = personalHabitLogs.find(
      (l) => String(l.habit_id) === hId && String(l.date).split('T')[0] === cleanDate
    );
    const currentCount =
      typeof existing?.count === 'number'
        ? existing.count
        : existing?.completed
        ? targetTimes
        : 0;

    let nextCount: number;
    let nextCompleted: boolean;
    if (typeof explicitCount === 'number') {
      nextCount = Math.max(0, Math.floor(explicitCount));
      nextCompleted = nextCount >= targetTimes;
    } else if (completed !== undefined) {
      nextCompleted = completed;
      nextCount = completed ? targetTimes : 0;
    } else {
      // Single-tap smart progression: increment 0 -> 1 -> ... -> targetTimes, then reset to 0 on next tap
      if (targetTimes > 1) {
        nextCount = currentCount >= targetTimes ? 0 : currentCount + 1;
        nextCompleted = nextCount >= targetTimes;
      } else {
        nextCompleted = !(existing?.completed);
        nextCount = nextCompleted ? 1 : 0;
      }
    }

    setPersonalHabitLogs((prev) => {
      const idx = prev.findIndex(
        (l) => String(l.habit_id) === hId && String(l.date).split('T')[0] === cleanDate
      );
      const updatedEntry: PersonalHabitLog = {
        ...(existing || {}),
        habit_id: hId,
        date: cleanDate,
        completed: nextCompleted,
        count: nextCount,
        completed_at: nextCompleted ? new Date().toISOString() : null,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = updatedEntry;
        return copy;
      }
      return [updatedEntry, ...prev];
    });

    try {
      const res = await fetchWithAuth('/api/personal/habit-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          habit_id: hId,
          date: cleanDate,
          completed: nextCompleted,
          count: nextCount,
        }),
      });
      if (!res.ok) {
        await fetchPersonalHabitLogs();
      }
    } catch {
      await fetchPersonalHabitLogs();
    }
  };

  const handleSaveCheckin = async (payload: {
    date: string;
    mood: DailyMood;
    energy: number;
    note?: string;
  }) => {
    const cleanDate = String(payload.date).split('T')[0];
    const res = await fetchWithAuth('/api/personal/checkins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, date: cleanDate }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const msg = err?.error || err?.message || 'Não foi possível salvar o registro do dia.';
      throw new Error(msg);
    }
    const saved = await res.json().catch(() => null);
    if (saved && saved.date) {
      setPersonalCheckins((prev) => {
        const filtered = prev.filter((c) => String(c.date).split('T')[0] !== cleanDate);
        return [saved, ...filtered];
      });
    } else {
      await fetchPersonalCheckins();
    }
  };

  const handleDeleteCheckin = async (date: string) => {
    const cleanDate = String(date).split('T')[0];
    const res = await fetchWithAuth(`/api/personal/checkins/${encodeURIComponent(cleanDate)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || 'Não foi possível excluir o registro.');
    }
    setPersonalCheckins((prev) =>
      prev.filter((c) => String(c.date).split('T')[0] !== cleanDate)
    );
  };

  const handleSaveFinCategory = async () => {
    try {
      if (editingFinCategory) {
        await fetchWithAuth(`/api/finance/categories/${editingFinCategory.id}`, {
          method: 'PUT',
          body: JSON.stringify(finCategoryForm)
        });
      } else {
        await fetchWithAuth('/api/finance/categories', {
          method: 'POST',
          body: JSON.stringify(finCategoryForm)
        });
      }
      setFinCategoryForm({ name: '', type: 'despesa' });
      setEditingFinCategory(null);
      fetchFinancialData();
      dialogAlert('Categoria salva com sucesso!', 'Sucesso');
    } catch (e) {
      console.error("Error saving category:", e);
    }
  };

  const handleDeleteFinCategory = async (id: number) => {
    if (!(await dialogConfirm('Tem certeza?'))) return;
    await fetchWithAuth(`/api/finance/categories/${id}`, { method: 'DELETE' });
    fetchFinancialData();
  };

  const handleSaveFinAccount = async () => {
    try {
      const isCredit = finAccountForm.type === 'credito';
      const parsedLimit = isCredit ? Number(finAccountForm.credit_limit || finAccountForm.initial_balance || 0) : 0;
      const isDueOnPurchase = isCredit && (Boolean(finAccountForm.due_on_purchase) || (!finAccountForm.closing_day && !finAccountForm.due_day));
      const payload = {
        ...finAccountForm,
        initial_balance: isCredit ? parsedLimit : Number(finAccountForm.initial_balance || 0),
        credit_limit: isCredit ? parsedLimit : null,
        closing_day: isCredit && !isDueOnPurchase && finAccountForm.closing_day ? Math.max(1, Math.min(31, Number(finAccountForm.closing_day))) : null,
        due_day: isCredit && !isDueOnPurchase && finAccountForm.due_day ? Math.max(1, Math.min(31, Number(finAccountForm.due_day))) : null,
        due_on_purchase: isCredit ? isDueOnPurchase : false,
      };

      let res: Response;
      if (editingFinAccount) {
        res = await fetchWithAuth(`/api/finance/accounts/${editingFinAccount.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetchWithAuth('/api/finance/accounts', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
      const data = await res.json().catch(() => ({}));
      setFinAccountForm({ name: '', initial_balance: '', credit_limit: '', type: 'corrente', closing_day: '', due_day: '', due_on_purchase: false });
      setEditingFinAccount(null);
      fetchFinancialData();
      if (data?.recalculated_due_dates > 0) {
        dialogAlert(`Conta atualizada com sucesso! ${data.recalculated_due_dates} parcela(s) pendente(s) tiveram o vencimento recalculado automaticamente.`, 'Sucesso');
      } else {
        dialogAlert('Conta salva com sucesso!', 'Sucesso');
      }
    } catch (e) {
      console.error("Error saving account:", e);
    }
  };

  const handleDeleteFinAccount = async (id: number) => {
    if (!(await dialogConfirm('Tem certeza?'))) return;
    await fetchWithAuth(`/api/finance/accounts/${id}`, { method: 'DELETE' });
    fetchFinancialData();
  };

  const openEditFinTransaction = (t: FinancialTransaction) => {
    const group = resolvePurchaseGroup(t, finTransactions);
    const safeGross = Number.isFinite(group.grossAmount) ? group.grossAmount : round2(Number(t.amount || 0));
    const safeDiscount = Number.isFinite(group.discountAmount) ? group.discountAmount : 0;
    const netTotal = round2(Math.max(0, safeGross - safeDiscount));
    const hydratedParts: FormPaymentPart[] =
      group.paymentParts.length > 0
        ? group.paymentParts.map((p, idx) => {
            const pAcc = finAccounts.find((a) => a.id === Number(p.account_id));
            const rawMethod =
              p.payment_method && p.payment_method !== 'outro'
                ? (p.payment_method as PaymentMethodType)
                : inferDefaultPaymentMethod(pAcc);
            return {
              part_id: p.part_id || `part_${idx + 1}`,
              payment_method: rawMethod,
              account_id: p.account_id != null ? String(p.account_id) : '',
              amount: Number(p.amount || 0).toFixed(2),
              amountTouched: true,
              installments: String(Math.max(1, Number(p.installments || 1))),
              status: p.status === 'pago' ? 'pago' : 'pendente',
            };
          })
        : [
            {
              part_id: 'part_1',
              payment_method: inferDefaultPaymentMethod(finAccounts.find((a) => a.id === Number(group.anchor.account_id))),
              account_id: group.anchor.account_id?.toString() || '',
              amount: netTotal.toFixed(2),
              amountTouched: true,
              installments: String(group.totalInstallments || 1),
              status: group.anchor.status === 'pago' ? 'pago' : 'pendente',
            },
          ];

    const respMode = group.responsibleMode || 'value';
    const hydratedSplits = parseSplitsSafe(group.splits).map((sp) => ({
      ...sp,
      allocation_mode: respMode,
      percentage:
        sp.percentage != null
          ? Number(sp.percentage)
          : netTotal > 0
          ? Number(((Number(sp.amount || 0) / netTotal) * 100).toFixed(2))
          : 0,
    }));

    setEditingFinTransaction(t);
    setEditingPurchaseGroup(group.isInstallmentPurchase || group.isCompositePurchase ? group : null);
    setInlineNewRespPrompt(null);
    setFinTransactionForm({
      description: group.anchor.description || t.description || '',
      amount: safeGross.toFixed(2),
      discount: safeDiscount > 0 ? safeDiscount.toFixed(2) : '',
      type: group.anchor.type || t.type,
      category_id: group.anchor.category_id?.toString() || '',
      account_id: hydratedParts[0]?.account_id || group.anchor.account_id?.toString() || '',
      to_account_id: '',
      is_transfer: false,
      date: group.purchaseDate || normalizeDateStr(group.anchor.date || t.date),
      due_date: '',
      status: group.anchor.status || t.status,
      is_installment: group.isInstallmentPurchase,
      total_installments: group.totalInstallments.toString(),
      responsibleMode: respMode,
      splits: hydratedSplits,
      payment_parts: hydratedParts,
      allocations: (group.allocations || []).map((a) => ({ ...a })),
      allocationsTouched: (group.allocations || []).length > 0,
    });
    setActiveTab('fin_transactions');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSingleInstallmentStatus = async (inst: FinancialTransaction) => {
    try {
      const nextStatus: 'pago' | 'pendente' = inst.status === 'pago' ? 'pendente' : 'pago';
      const nextSplits = (inst.splits || []).map((s) => ({ ...s, status: nextStatus }));
      const nextTxs = finTransactions.map((tr) =>
        tr.id === inst.id ? { ...tr, status: nextStatus, splits: nextSplits } : tr
      );
      setFinTransactions(nextTxs);
      if (editingPurchaseGroup) {
        const refreshed = resolvePurchaseGroup(
          { ...inst, status: nextStatus, splits: nextSplits },
          nextTxs
        );
        setEditingPurchaseGroup(refreshed.isInstallmentPurchase || refreshed.isCompositePurchase ? refreshed : null);
      }

      const res = await fetchWithAuth(`/api/finance/transactions/${inst.id}?scope=single`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus, splits: nextSplits }),
      });
      if (res.ok) {
        await fetchFinancialData();
      }
    } catch (err) {
      console.error('Error toggling installment status:', err);
    }
  };

  const handleSaveFinTransaction = async () => {
    try {
      const grossAmount = round2(Number(finTransactionForm.amount) || 0);
      if (grossAmount <= 0) {
        dialogAlert('Por favor, informe um valor válido maior que zero.', 'Atenção');
        return;
      }

      // Transfer flow (new transaction only)
      if (!editingFinTransaction && finTransactionForm.is_transfer) {
        if (!finTransactionForm.account_id || !finTransactionForm.to_account_id) {
          dialogAlert('Selecione a conta de origem e a conta de destino.', 'Atenção');
          return;
        }
        if (finTransactionForm.account_id === finTransactionForm.to_account_id) {
          dialogAlert('As contas de origem e destino devem ser diferentes.', 'Atenção');
          return;
        }
        const res = await fetchWithAuth('/api/finance/transfers', {
          method: 'POST',
          body: JSON.stringify({
            from_account_id: finTransactionForm.account_id,
            to_account_id: finTransactionForm.to_account_id,
            amount: grossAmount,
            date: finTransactionForm.date,
            description: finTransactionForm.description,
            status: finTransactionForm.status,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: res.statusText }));
          dialogAlert(`Erro ao registrar transferência: ${err.error || err.message || JSON.stringify(err)}`);
          return;
        }
        setFinTransactionForm(createEmptyFinTxForm());
        setEditingFinTransaction(null);
        setEditingPurchaseGroup(null);
        fetchFinancialData();
        dialogAlert('Transferência registrada com sucesso!', 'Sucesso');
        return;
      }

      if (!finTransactionForm.description.trim()) {
        dialogAlert('Por favor, informe a descrição do lançamento.', 'Atenção');
        return;
      }

      const discountAmount = round2(Number(finTransactionForm.discount) || 0);
      if (discountAmount < 0 || discountAmount >= grossAmount) {
        dialogAlert('O valor do desconto deve ser não-negativo e menor que o valor bruto da compra.', 'Atenção');
        return;
      }

      const netAmount = round2(grossAmount - discountAmount);

      if (!finTransactionForm.category_id) {
        dialogAlert('Por favor, selecione uma categoria.', 'Atenção');
        return;
      }

      const isExpenseSplitFlow = finTransactionForm.type === 'despesa' || Boolean(editingPurchaseGroup?.isCompositePurchase);

      // Prepare responsibles (recalculate exact cents in percent mode)
      let cleanSplits = parseSplitsSafe(finTransactionForm.splits).map((s) => ({
        ...s,
        allocation_mode: finTransactionForm.responsibleMode,
      }));
      if (finTransactionForm.responsibleMode === 'percent' && cleanSplits.length > 0) {
        const pctValues = finTransactionForm.splits
          .filter((s) => String(s.name || '').trim().length > 0)
          .map((s) => Number(s.percentage ?? 0));
        const pctSum = round2(pctValues.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0));
        if (pctValues.some((p) => !Number.isFinite(p) || p < 0 || p > 100)) {
          dialogAlert('Percentual inválido nos responsáveis (deve estar entre 0% e 100%).', 'Divisão da compra inválida');
          return;
        }
        if (Math.abs(pctSum - 100) > 0.05) {
          dialogAlert(
            `A soma dos percentuais dos responsáveis (${pctSum.toFixed(2)}%) deve ser igual a 100%.`,
            'Divisão da compra inválida'
          );
          return;
        }
        const exactAmounts = distributeByPercentagesCents(netAmount, pctValues);
        cleanSplits = cleanSplits.map((s, idx) => ({
          ...s,
          percentage: pctValues[idx],
          amount: exactAmounts[idx],
          allocation_mode: 'percent' as const,
        }));
      }

      // Check incomplete responsible rows (amount > 0 without selected name)
      const hasUnnamedResp = finTransactionForm.splits.some((s) => !String(s.name || '').trim());
      if (hasUnnamedResp) {
        dialogAlert('Selecione o nome de todos os responsáveis adicionados ou remova linhas vazias.', 'Divisão da compra inválida');
        return;
      }

      if (isExpenseSplitFlow) {
        const normalizedParts = finTransactionForm.payment_parts.map((p, idx) => {
          const autoSingleAmt =
            finTransactionForm.payment_parts.length === 1 && !p.amountTouched ? netAmount : round2(Number(p.amount) || 0);
          const pAcc = finAccounts.find((a) => String(a.id) === String(p.account_id));
          const isCardPart = p.payment_method === 'credito' || pAcc?.type === 'credito';
          const instCount = isCardPart ? Math.max(1, Math.floor(Number(p.installments) || 1)) : 1;
          return {
            part_id: p.part_id || `part_${idx + 1}`,
            payment_method: p.payment_method,
            account_id: p.account_id ? Number(p.account_id) : null,
            amount: autoSingleAmt,
            installments: instCount,
            status: (isCardPart || instCount > 1 ? 'pendente' : p.status) as 'pago' | 'pendente',
          };
        });

        let normalizedAllocations: FinancialPurchaseAllocation[] = [];
        if (cleanSplits.length > 0) {
          if (normalizedParts.length === 1) {
            const onlyP = normalizedParts[0];
            normalizedAllocations = cleanSplits.map((r) => ({
              responsible_name: r.name,
              part_id: onlyP.part_id,
              payment_method: onlyP.payment_method,
              account_id: onlyP.account_id,
              amount: round2(Number(r.amount || 0)),
            }));
          } else if (finTransactionForm.allocationsTouched && finTransactionForm.allocations.length > 0) {
            normalizedAllocations = [];
            for (const r of cleanSplits) {
              for (const p of normalizedParts) {
                const existingCell = finTransactionForm.allocations.find(
                  (a) =>
                    a.responsible_name.trim().toLowerCase() === r.name.trim().toLowerCase() &&
                    a.part_id === p.part_id
                );
                normalizedAllocations.push({
                  responsible_name: r.name,
                  part_id: p.part_id,
                  payment_method: p.payment_method,
                  account_id: p.account_id,
                  amount: round2(Number(existingCell?.amount || 0)),
                });
              }
            }
          } else {
            normalizedAllocations = distributeAllocationsMatrixCents(cleanSplits, normalizedParts);
          }
        }

        const validation = validatePurchaseDivisions({
          netAmount,
          responsibles: cleanSplits,
          paymentParts: normalizedParts,
          allocations: cleanSplits.length > 0 ? normalizedAllocations : undefined,
          requirePayments: true,
          requireAllocations: cleanSplits.length > 0,
        });

        if (!validation.valid) {
          dialogAlert(validation.error || 'Verifique os valores da divisão da compra.', 'Divisão da compra inválida');
          return;
        }

        // Confirm if editing reduces paid installments on single-card or composite purchase
        if (editingFinTransaction && editingPurchaseGroup) {
          for (const prevPart of editingPurchaseGroup.paymentParts) {
            const newPart = normalizedParts.find((np) => np.part_id === prevPart.part_id) ||
              normalizedParts.find((np) => Number(np.account_id) === Number(prevPart.account_id));
            if (newPart && newPart.installments < prevPart.children.length) {
              const removedPaid = prevPart.children.slice(newPart.installments).some((c) => c.status === 'pago');
              if (removedPaid) {
                const okReduce = await dialogConfirm(
                  `Ao reduzir parcelas já pagas em uma das formas de pagamento, essas parcelas serão removidas. Deseja continuar?`
                );
                if (!okReduce) return;
              }
            }
          }
        }

        const isSinglePart = normalizedParts.length === 1;
        const onlyPart = normalizedParts[0];
        const payload: any = {
          description: finTransactionForm.description.trim(),
          amount: netAmount,
          gross_amount: grossAmount,
          discount_amount: discountAmount,
          type: finTransactionForm.type,
          category_id: finTransactionForm.category_id,
          account_id: onlyPart.account_id,
          date: normalizeDateStr(finTransactionForm.date),
          is_installment: isSinglePart && onlyPart.installments > 1,
          total_installments: isSinglePart ? onlyPart.installments : 1,
          status: onlyPart.status,
          payment_method: isSinglePart ? onlyPart.payment_method : 'multi',
          responsible_mode: finTransactionForm.responsibleMode,
          splits: cleanSplits,
          payment_parts: normalizedParts,
          allocations: normalizedAllocations,
        };

        let res: Response;
        if (editingFinTransaction) {
          const targetTxId = editingPurchaseGroup?.parentId || editingFinTransaction.id;
          payload.apply_mode = 'total';
          res = await fetchWithAuth(`/api/finance/transactions/${targetTxId}?scope=all`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
        } else {
          res = await fetchWithAuth('/api/finance/transactions', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
        }

        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: res.statusText }));
          dialogAlert(`Erro ao salvar lançamento: ${err.error || err.message || JSON.stringify(err)}`);
          return;
        }

        setFinTransactionForm(createEmptyFinTxForm());
        setEditingFinTransaction(null);
        setEditingPurchaseGroup(null);
        setInlineNewRespPrompt(null);
        fetchFinancialData();
        dialogAlert('Lançamento salvo com sucesso!', 'Sucesso');
        return;
      }

      // Income ('receita') flow
      if (!finTransactionForm.account_id) {
        dialogAlert('Por favor, selecione uma conta.', 'Atenção');
        return;
      }

      if (cleanSplits.length > 0) {
        const validation = validatePurchaseDivisions({
          netAmount,
          responsibles: cleanSplits,
          requirePayments: false,
        });
        if (!validation.valid) {
          dialogAlert(validation.error || 'Soma dos responsáveis inválida.', 'Divisão inválida');
          return;
        }
      }

      const instCount = finTransactionForm.is_installment
        ? Math.max(2, Math.floor(Number(finTransactionForm.total_installments) || 2))
        : 1;

      const payload: any = {
        description: finTransactionForm.description.trim(),
        amount: netAmount,
        gross_amount: grossAmount,
        discount_amount: discountAmount,
        type: finTransactionForm.type,
        category_id: finTransactionForm.category_id,
        account_id: finTransactionForm.account_id,
        date: normalizeDateStr(finTransactionForm.date),
        is_installment: finTransactionForm.is_installment && instCount > 1,
        total_installments: instCount,
        splits: cleanSplits,
      };

      let scope = 'single';
      let res: Response;

      if (editingFinTransaction) {
        const wasInstallment = Boolean(
          editingFinTransaction.is_installment && Number(editingFinTransaction.total_installments || 1) > 1
        );

        if (wasInstallment || payload.is_installment) {
          if (wasInstallment && editingPurchaseGroup && instCount < editingPurchaseGroup.siblings.length) {
            const removedPaid = editingPurchaseGroup.siblings.slice(instCount).some((s) => s.status === 'pago');
            if (removedPaid) {
              const okReduce = await dialogConfirm(
                `Ao reduzir para ${instCount} parcela(s), parcelas excedentes que já estão marcadas como PAGAS serão removidas. Deseja continuar?`
              );
              if (!okReduce) return;
            }
          }
          scope = 'all';
          payload.apply_mode = 'total';
        } else {
          payload.status = finTransactionForm.status;
        }

        const targetTxId =
          wasInstallment && editingPurchaseGroup?.parentId
            ? editingPurchaseGroup.parentId
            : editingFinTransaction.id;

        res = await fetchWithAuth(`/api/finance/transactions/${targetTxId}?scope=${scope}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        payload.status = payload.is_installment ? 'pendente' : finTransactionForm.status;
        res = await fetchWithAuth('/api/finance/transactions', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar lançamento: ${err.message || err.error || JSON.stringify(err)}`);
        return;
      }

      setFinTransactionForm(createEmptyFinTxForm());
      setEditingFinTransaction(null);
      setEditingPurchaseGroup(null);
      setInlineNewRespPrompt(null);
      fetchFinancialData();
      dialogAlert('Lançamento salvo com sucesso!', 'Sucesso');
    } catch (e) {
      console.error("Error saving transaction:", e);
      dialogAlert("Erro de conexão ao salvar lançamento.");
    }
  };

  const handleConfirmPayInvoice = async () => {
    if (!payInvoiceModal) return;
    if (!payInvoiceModal.payingAccountId) {
      dialogAlert('Selecione a conta corrente ou carteira de onde sairá o pagamento.', 'Atenção');
      return;
    }
    try {
      const res = await fetchWithAuth('/api/finance/pay-invoice', {
        method: 'POST',
        body: JSON.stringify({
          card_account_id: payInvoiceModal.cardId,
          paying_account_id: payInvoiceModal.payingAccountId,
          month: finFilter.month,
          year: finFilter.year,
          payment_date: payInvoiceModal.paymentDate,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        dialogAlert(data.error || 'Não foi possível quitar a fatura.', 'Erro');
        return;
      }
      setPayInvoiceModal(null);
      await fetchFinancialData();
      dialogAlert(
        `Fatura quitada com sucesso! ${data.paid_items_count} item(ns) baixado(s), total de R$ ${Number(data.total_paid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
        'Fatura Paga'
      );
    } catch (err) {
      console.error('Error paying invoice:', err);
      dialogAlert('Erro de conexão ao pagar fatura.', 'Erro');
    }
  };

  const handleSaveClientInstallment = async () => {
    if (!editingClientInstallment) return;
    try {
      await fetchWithAuth(`/api/client-installments/${editingClientInstallment.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          amount: Number(clientInstallmentForm.amount),
          due_date: clientInstallmentForm.due_date,
          status: clientInstallmentForm.status,
          payment_date: clientInstallmentForm.status === 'pago' ? new Date().toISOString().split('T')[0] : null
        })
      });
      setEditingClientInstallment(null);
      fetchClientInstallments();
      dialogAlert('Parcela salva com sucesso!', 'Sucesso');
    } catch (e) {
      console.error("Error saving installment:", e);
    }
  };

  const handleDeleteClientInstallment = async (id: number) => {
    if (!(await dialogConfirm('Tem certeza que deseja apagar esta parcela?'))) return;
    try {
      await fetchWithAuth(`/api/client-installments/${id}`, { method: 'DELETE' });
      fetchClientInstallments();
    } catch (e) {
      console.error("Error deleting installment:", e);
    }
  };

  const handleDeleteFinTransaction = async (txOrId: any) => {
    try {
      const transaction = typeof txOrId === 'object' ? txOrId : finTransactions.find(t => t.id === txOrId);
      if (!transaction) return;

      const group = resolvePurchaseGroup(transaction, finTransactions);
      if (group.isCompositePurchase) {
        if (!(await dialogConfirm(
          `Esta compra dividida ("${group.anchor.description}") possui ${group.paymentParts.length} formas de pagamento. Ao excluir, o lançamento principal, todos os pagamentos, parcelas e responsáveis vinculados serão removidos. Deseja continuar?`
        ))) return;

        const res = await fetchWithAuth(`/api/finance/transactions/${group.parentId}?scope=all`, { method: 'DELETE' });
        if (res.ok) {
          fetchFinancialData();
          dialogAlert('Compra dividida excluída com sucesso!', 'Sucesso');
        } else {
          const err = await res.json().catch(() => ({}));
          dialogAlert(`Erro ao excluir: ${err.message || err.error || 'Falha na exclusão'}`);
        }
        return;
      }

      const isInst = transaction.is_installment && (Number(transaction.total_installments || 1) > 1);
      let scope = 'all';

      if (isInst) {
        const choice = await askOptions({
          title: 'Excluir Compra Parcelada',
          message: `Esta é a parcela ${transaction.installment_number || 1}/${transaction.total_installments || 1} de "${transaction.description}". Como deseja excluir?`,
          options: [
            { label: 'Excluir apenas esta parcela', value: 'single' },
            { label: 'Excluir todas as parcelas da compra', value: 'all' },
            { label: 'Excluir desta parcela em diante', value: 'future' }
          ]
        });
        if (!choice) return;
        scope = choice;
      } else {
        if (!(await dialogConfirm(`Deseja realmente excluir o lançamento "${transaction.description}"?`))) return;
      }

      const res = await fetchWithAuth(`/api/finance/transactions/${transaction.id}?scope=${scope}`, { method: 'DELETE' });
      if (res.ok) {
        fetchFinancialData();
        dialogAlert('Lançamento excluído com sucesso!', 'Sucesso');
      } else {
        const err = await res.json().catch(() => ({}));
        dialogAlert(`Erro ao excluir: ${err.message || err.error || 'Falha na exclusão'}`);
      }
    } catch (err) {
      console.error("Error in handleDeleteFinTransaction:", err);
    }
  };

  const handleToggleSplitStatus = async (transaction: FinancialTransaction, splitIndex: number) => {
    try {
      const parsed = parseSplitsSafe(transaction.splits);
      if (!parsed[splitIndex]) return;

      const newSplits = parsed.map((sp, idx) =>
        idx === splitIndex
          ? { ...sp, status: (sp.status === 'pago' ? 'pendente' : 'pago') as 'pago' | 'pendente' }
          : sp
      );

      const isComposite = isCompositeParentTransaction(transaction);
      const splitsSum = round2(newSplits.reduce((s, sp) => s + Number(sp.amount || 0), 0));
      const allSplitsPaid = newSplits.length > 0 && newSplits.every((s) => s.status === 'pago');
      const newStatus: 'pago' | 'pendente' = isComposite
        ? transaction.status
        : allSplitsPaid && splitsSum >= Number(transaction.amount || 0) - 0.05
        ? 'pago'
        : 'pendente';

      setFinTransactions((prev) =>
        prev.map((tr) =>
          tr.id === transaction.id
            ? { ...tr, splits: isComposite ? tr.splits : newSplits, status: newStatus }
            : tr
        )
      );

      const res = await fetchWithAuth(`/api/finance/transactions/${transaction.id}?scope=single`, {
        method: 'PUT',
        body: JSON.stringify({
          splits: newSplits,
          status: newStatus,
          ...(isComposite ? { preserve_payment_status: true } : {}),
        })
      });

      if (res.ok) {
        await fetchFinancialData();
      } else {
        await fetchFinancialData();
      }
    } catch (error) {
      console.error("Error toggling split status:", error);
      await fetchFinancialData();
    }
  };

  useEffect(() => {
    if (activeModule === 'financial') {
      fetchFinancialData();
    }
  }, [activeModule]);

  useEffect(() => {
    fetchPeriods();
    fetchSubjects();
    fetchDashboard();
    fetchUsers();
    fetchChacaraBills();
    fetchFinancialData();
    fetchClientInstallments();
  }, []);

  useEffect(() => {
    if (selectedSubjectId) {
      const loadData = async () => {
        const [attRes, actRes, webRes] = await Promise.all([
          fetchWithAuth(`/api/attendance/${selectedSubjectId}`),
          fetchWithAuth(`/api/activities/${selectedSubjectId}`),
          fetchWithAuth(`/api/web_contents/${selectedSubjectId}`)
        ]);
        
        let attData: any = {}, actData: any = {}, webData: any = [];
        if (attRes.ok) attData = await attRes.json();
        if (actRes.ok) actData = await actRes.json();
        if (webRes.ok) webData = await webRes.json();
        
        setAttendanceForm(attData);
        setActivitiesForm(actData);
        setWebContentForm(webData);

        // Initialize editing state: if data exists, it's "saved" (not editing)
        const newEditingState: Record<string, boolean> = {};
        
        // Attendance
        [1, 2, 3, 4].forEach(num => {
          const hasData = attData[`data_aula_${num}`] || attData[`aula_${num}`];
          newEditingState[`attendance_${num}`] = !hasData;
        });

        // Activities
        [1, 2].forEach(num => {
          const hasData = actData[`atividade_${num}_prazo`] || actData[`atividade_${num}_nota`] > 0 || actData[`atividade_${num}_status`] !== 'Não iniciada';
          newEditingState[`activity_${num}`] = !hasData;
        });
        const hasExamData = actData.prova_data || actData.prova_nota > 0;
        newEditingState[`activity_prova`] = !hasExamData;

        // Web Content
        [1, 2, 3, 4].forEach(num => {
          const hasData = webData[`data_${num}`] || webData[`conteudo_${num}_assistido`];
          newEditingState[`web_${num}`] = !hasData;
        });

        setIsEditing(newEditingState);
      };
      loadData();
    }
  }, [selectedSubjectId]);

  const handleSaveSubject = async () => {
    if (!subjectForm.period_id) {
      dialogAlert('Por favor, selecione um período.');
      return;
    }

    // Check for duplicates: Mês/Ano + Nome da Matéria + Período
    const isDuplicate = subjects.some(s => 
      s.month_year.trim().toLowerCase() === subjectForm.month_year.trim().toLowerCase() &&
      s.subject_name.trim().toLowerCase() === subjectForm.subject_name.trim().toLowerCase() &&
      (s.period_id?.toString() || '') === (subjectForm.period_id?.toString() || '') &&
      (!editingSubject || s.id !== editingSubject.id)
    );

    if (isDuplicate) {
      dialogAlert("Já existe uma matéria cadastrada para este mês e período.");
      return;
    }


    setLoading(true);
    const method = editingSubject ? 'PUT' : 'POST';
    const url = editingSubject ? `/api/subjects/${editingSubject.id}` : '/api/subjects';
    
    try {
      const res = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(subjectForm)
      });
      
      if (res.ok) {
        setSubjectForm({ 
          month_year: '', 
          subject_name: '', 
          professor: '', 
          workload: '', 
          period_id: ''
        });
        setEditingSubject(null);
        fetchSubjects();
        fetchDashboard();
        dialogAlert('Matéria salva com sucesso!', 'Sucesso');
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar matéria: ${err.error || err.message || 'Erro desconhecido'}`);
      }
    } catch (e) {
      dialogAlert("Erro de conexão ao salvar matéria.");
    } finally {
      setLoading(false);
    }
  };

  const handleSavePeriod = async () => {
    if (!periodForm.name) return;
    
    setLoading(true);
    const method = editingPeriod ? 'PUT' : 'POST';
    const url = editingPeriod ? `/api/periods/${editingPeriod.id}` : '/api/periods';
    
    try {
      const res = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(periodForm)
      });
      
      if (res.ok) {
        setPeriodForm({ name: '' });
        setEditingPeriod(null);
        fetchPeriods();
        dialogAlert('Período salvo com sucesso!', 'Sucesso');
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar período: ${err.error || err.message || 'Erro desconhecido'}`);
      }
    } catch (e) {
      dialogAlert("Erro de conexão ao salvar período.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePeriod = async (id: number) => {
    if (await dialogConfirm('Deseja realmente excluir este período? Isso pode afetar matérias vinculadas.')) {
      try {
        const res = await fetchWithAuth(`/api/periods/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: res.statusText }));
          dialogAlert(`Erro ao excluir: ${err.message || 'Erro desconhecido'}`);
        } else {
          fetchPeriods();
          fetchSubjects();
          fetchDashboard();
        }
      } catch (e) {
        dialogAlert("Erro de conexão ao excluir.");
      }
    }
  };

  const handleDeleteSubject = async (id: number) => {
    const hasData = dashboardData.find(d => d.id === id && (d.aula1_present || d.act1_grade || d.c1_watched));
    const msg = hasData 
      ? 'Esta matéria já possui lançamentos. Deseja realmente excluir?' 
      : 'Deseja realmente excluir este mês/matéria?';
    
    if (await dialogConfirm(msg)) {
      try {
        const res = await fetchWithAuth(`/api/subjects/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: res.statusText }));
          dialogAlert(`Erro ao excluir: ${err.message || 'Erro desconhecido'}`);
        } else {
          fetchSubjects();
          fetchDashboard();
        }
      } catch (e) {
        dialogAlert("Erro de conexão ao excluir.");
      }
    }
  };

  const handleAutoSave = useCallback(async (type: 'attendance' | 'activities' | 'web_contents', data: any) => {
    if (!selectedSubjectId) return;
    
    // Convert empty strings to null for API payload to avoid date errors
    const payload = Object.entries(data).reduce((acc: any, [key, value]) => {
      acc[key] = value === '' ? null : value;
      return acc;
    }, {});

    try {
      const res = await fetchWithAuth(`/api/${type}/${selectedSubjectId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        console.error("Error auto-saving:", err);
        dialogAlert(`Erro ao salvar: ${err.message || 'Erro desconhecido'}`);
      } else {
        fetchDashboard();
      }
    } catch (e) {
      console.error("Network error auto-saving:", e);
      dialogAlert("Erro de conexão ao salvar.");
    }
  }, [selectedSubjectId]);

  const exportAcademicPDF = async () => {
    const orientation = await askOptions({
      title: 'Formato do PDF',
      message: 'Como você deseja gerar este arquivo PDF?',
      options: [
        { label: 'Vertical (Retrato)', value: 'p' },
        { label: 'Horizontal (Paisagem)', value: 'l' }
      ]
    });
    if (!orientation) return;
    
    const tableData = dashboardData.map(item => {
      const presenceTotal = item.aula1_present + item.aula2_present + item.aula3_present + item.aula4_present;
      const presencePct = (presenceTotal / 4) * 100;
      const webTotal = item.c1_watched + item.c2_watched + item.c3_watched + item.c4_watched;
      const webPct = (webTotal / 4) * 100;
      const finalScore = calculateFinalScore(item);
      const maxPossible = 12000;
      
      let status = "Em dia";
      if (presencePct < 75 || finalScore < (maxPossible * 0.6)) status = "Em risco";
      else if (item.act1_status !== 'Concluída' || item.act2_status !== 'Concluída' || webPct < 100) status = "Com pendências";

      return [item.month_year, item.subject_name, `${presencePct}%`, `${webPct}%`, `${finalScore} / ${maxPossible}`, status];
    });

    await PdfService.exportTableToPDF(
      'Relatório Acadêmico Mensal',
      'Desempenho Geral',
      ['Mês', 'Matéria', 'Presença', 'Web', 'Nota Final', 'Status'],
      tableData as string[][],
      null,
      orientation as 'p'|'l',
      'relatorio_academico'
    );
  };

  const handleGlobalExport = () => {
    if (activeModule === 'academic' && activeTab === 'dashboard') {
      exportAcademicPDF();
    } else if (activeModule === 'work' && activeTab === 'work_clients') {
      exportClientReport();
    } else if (activeModule === 'chacara' && activeTab === 'chacara_history') {
      window.dispatchEvent(new CustomEvent('export-chacara-history'));
    } else if (activeModule === 'chacara' && activeTab === 'chacara_dashboard') {
      window.dispatchEvent(new CustomEvent('export-chacara-dashboard'));
    } else if (activeModule === 'chacara' && activeTab === 'chacara_accountability') {
      window.dispatchEvent(new CustomEvent('export-chacara-accountability'));
    } else if (activeModule === 'financial' && activeTab === 'fin_dashboard') {
      exportFinancialDashboardPDF();
    } else if (activeModule === 'financial' && activeTab === 'fin_credit') {
      const btn = document.getElementById('btn-export-fin-credit');
      if (btn) btn.click();
      else dialogAlert('Não há relatório em PDF disponível para exportar nesta aba.');
    } else {
      dialogAlert('Não há relatório em PDF disponível para exportar nesta aba.');
    }
  };

  const exportExcel = () => {
    const data = dashboardData.map(item => {
      const presenceTotal = item.aula1_present + item.aula2_present + item.aula3_present + item.aula4_present;
      const avgGrade = (item.act1_grade + item.act2_grade + item.exam_grade) / 3;
      return {
        'Mês': item.month_year,
        'Matéria': item.subject_name,
        'Presença %': (presenceTotal / 4) * 100,
        'Média': avgGrade.toFixed(1)
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Resumo");
    XLSX.writeFile(wb, "relatorio_academico.xlsx");
  };

  const exportClientReport = async () => {
    const orientation = await askOptions({
      title: 'Formato do PDF',
      message: 'Como você deseja gerar este arquivo PDF?',
      options: [
        { label: 'Vertical (Retrato)', value: 'p' },
        { label: 'Horizontal (Paisagem)', value: 'l' }
      ]
    });
    if (!orientation) return;
    const monthYear = new Date(finFilter.year, finFilter.month).toLocaleString('pt-BR', { month: 'long', year: 'numeric' });

    const tableData = clientInstallments.map(item => {
      return [
        item.client_sales?.clients?.name || 'N/A',
        item.client_sales?.description || 'N/A',
        `${String(item.installment_number).padStart(2, '0')}/${String(item.client_sales?.installment_count || 1).padStart(2, '0')}`,
        formatDateString(item.due_date),
        `R$ ${Number(item.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        item.status === 'pago' ? 'Pago' : 'Pendente'
      ];
    });

    await PdfService.exportTableToPDF(
      `Relatório de Clientes - ${monthYear}`,
      `Listagem de parcelas do mês`,
      ['Cliente', 'Descrição', 'Parcela', 'Vencimento', 'Valor', 'Status'],
      tableData as string[][],
      null,
      orientation as 'p'|'l',
      `relatorio_clientes_${finFilter.year}_${finFilter.month + 1}`
    );
  };

  const exportFinancialDashboardPDF = async () => {
    const orientation = await askOptions({
      title: 'Formato do PDF',
      message: 'Como você deseja gerar este arquivo PDF?',
      options: [
        { label: 'Vertical (Retrato)', value: 'p' },
        { label: 'Horizontal (Paisagem)', value: 'l' }
      ]
    });
    if (!orientation) return;
    const dashData = activeFinDashboard;
    const monthName = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][finFilter.month];
    const title = `Relatório Financeiro - ${monthName} ${finFilter.year}`;
    
    let html = `
      <h1 style="font-size: 24px; font-weight: 800; margin-bottom: 24px;">${title}</h1>
      
      <h2 style="font-size: 18px; font-weight: 700; margin-bottom: 16px;">Resumo do Mês</h2>
      <table style="width: 100%; max-width: 440px; border-collapse: collapse; margin-bottom: 32px; font-size: 14px;">
        <tr>
          <td style="padding: 8px 0; font-weight: 700; border-bottom: 1px solid #e5e7eb;">Receitas</td>
          <td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${(dashData.month_income || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: 700; border-bottom: 1px solid #e5e7eb;">Despesas</td>
          <td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${(dashData.month_expense || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: 700; border-bottom: 1px solid #e5e7eb;">Saldo em Conta (Realizado)</td>
          <td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${(dashData.cash_balance || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: 700;">Saldo Final Previsto</td>
          <td style="padding: 8px 0; text-align: right;">R$ ${(dashData.total_balance || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        </tr>
      </table>
    `;

    if (dashData.accounts_summary && dashData.accounts_summary.length > 0) {
      html += `
        <h2 style="font-size: 18px; font-weight: 700; margin-bottom: 16px;">Saldos das Contas e Faturas</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 12px;">
          <thead>
            <tr style="background-color: #4f46e5; color: white;">
              <th style="padding: 10px; text-align: left;">Conta / Cartão</th>
              <th style="padding: 10px; text-align: left;">Tipo</th>
              <th style="padding: 10px; text-align: right;">Saldo / Fatura</th>
            </tr>
          </thead>
          <tbody>
            ${dashData.accounts_summary.map((acc: any, i: number) => `
              <tr style="background-color: ${i % 2 === 0 ? '#f9fafb' : '#ffffff'};">
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${acc.name}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${acc.type.toUpperCase()}</td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb;">${
                  acc.type === 'credito'
                    ? `Fatura: R$ ${Number(acc.invoice_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                    : `R$ ${Number(acc.balance).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                }</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    if (dashData.responsibility_details && dashData.responsibility_details.length > 0) {
      html += `
        <h2 style="font-size: 18px; font-weight: 700; margin-bottom: 16px;">Responsabilidade no Mês (Total e por Forma / Cartão)</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 12px;">
          <thead>
            <tr style="background-color: #4f46e5; color: white;">
              <th style="padding: 10px; text-align: left;">Responsável</th>
              <th style="padding: 10px; text-align: left;">Por Conta / Cartão</th>
              <th style="padding: 10px; text-align: right;">Pago</th>
              <th style="padding: 10px; text-align: right;">Pendente</th>
              <th style="padding: 10px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${dashData.responsibility_details.map((item: any, i: number) => {
              const accBreakdown = item.by_account
                ? Object.values(item.by_account)
                    .map((ba: any) => `${ba.account_name}: R$ ${Number(ba.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`)
                    .join(' • ')
                : '-';
              return `
                <tr style="background-color: ${i % 2 === 0 ? '#f9fafb' : '#ffffff'};">
                  <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: 600;">${item.name}</td>
                  <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${accBreakdown || '-'}</td>
                  <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${Number(item.paid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${Number(item.pending || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb; font-weight: 700;">R$ ${Number(item.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    if (dashData.payment_method_summary && dashData.payment_method_summary.length > 0) {
      html += `
        <h2 style="font-size: 18px; font-weight: 700; margin-bottom: 16px;">Despesas por Forma de Pagamento</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 12px;">
          <thead>
            <tr style="background-color: #0071e3; color: white;">
              <th style="padding: 10px; text-align: left;">Forma de Pagamento</th>
              <th style="padding: 10px; text-align: right;">Pago</th>
              <th style="padding: 10px; text-align: right;">Pendente</th>
              <th style="padding: 10px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${dashData.payment_method_summary.map((pm: any, i: number) => `
              <tr style="background-color: ${i % 2 === 0 ? '#f9fafb' : '#ffffff'};">
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: 600;">${pm.label}</td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${Number(pm.paid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${Number(pm.pending || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb; font-weight: 700;">R$ ${Number(pm.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    if (dashData.card_responsibility_matrix && dashData.card_responsibility_matrix.length > 0) {
      html += `
        <h2 style="font-size: 18px; font-weight: 700; margin-bottom: 16px;">Faturas de Cartão por Responsável</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 12px;">
          <thead>
            <tr style="background-color: #4f46e5; color: white;">
              <th style="padding: 10px; text-align: left;">Cartão</th>
              <th style="padding: 10px; text-align: left;">Responsáveis na Fatura</th>
              <th style="padding: 10px; text-align: right;">Pendente</th>
              <th style="padding: 10px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${dashData.card_responsibility_matrix.map((cm: any, i: number) => {
              const respText = cm.by_responsible && Object.keys(cm.by_responsible).length > 0
                ? Object.entries(cm.by_responsible)
                    .map(([n, val]: [string, any]) => `${n}: R$ ${Number(val.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`)
                    .join(' • ')
                : 'Sem divisão';
              return `
                <tr style="background-color: ${i % 2 === 0 ? '#f9fafb' : '#ffffff'};">
                  <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: 600;">${cm.account_name}</td>
                  <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${respText}</td>
                  <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${Number(cm.pending || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb; font-weight: 700;">R$ ${Number(cm.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    const chartContainer = document.getElementById('expenses-pie-chart-container');
    if (chartContainer) {
      try {
        const imgData = await toPng(chartContainer, { pixelRatio: 2, backgroundColor: '#ffffff', skipFonts: true });
        html += `<img src="${imgData}" style="width: 100%; max-width: 600px; height: auto; margin-bottom: 32px;" />`;
      } catch (error) {
        console.error('Error capturing chart:', error);
      }
    }

    if (finTransactions.length > 0) {
      const expenses = finTransactions.filter((t) => {
        if (t.type !== 'despesa') return false;
        const catName = finCategories.find((c) => String(c.id) === String(t.category_id))?.name || '';
        if (isInvoicePaymentTransaction(t, catName) || isTransferTransaction(t, catName)) return false;
        const account = finAccounts.find((a) => String(a.id) === String(t.account_id));
        return doesTransactionBelongToCompetence(t, account, finFilter.year, finFilter.month);
      });

      if (expenses.length > 0) {
        const expensesData = expenses.sort((a, b) =>
          (a.due_date || a.date).localeCompare(b.due_date || b.date)
        );

        html += `
          <h2 style="font-size: 18px; font-weight: 700; margin-bottom: 16px;">Detalhamento de Despesas</h2>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 11px;">
            <thead>
              <tr style="background-color: #dc2626; color: white;">
                <th style="padding: 10px; text-align: left;">Vencimento</th>
                <th style="padding: 10px; text-align: left;">Descrição</th>
                <th style="padding: 10px; text-align: left;">Categoria</th>
                <th style="padding: 10px; text-align: right;">Valor</th>
              </tr>
            </thead>
            <tbody>
              ${expensesData.map((t, i: number) => `
                <tr style="background-color: ${i % 2 === 0 ? '#f9fafb' : '#ffffff'};">
                  <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${formatDateString(t.due_date || t.date)}</td>
                  <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${t.description}${t.is_installment ? ` (${t.installment_number}/${t.total_installments})` : ''}</td>
                  <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${finCategories.find(c => String(c.id) === String(t.category_id))?.name || 'Sem Categoria'}</td>
                  <td style="padding: 10px; text-align: right; border-bottom: 1px solid #e5e7eb;">R$ ${Number(t.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }
    }

    await PdfService.exportHTMLToPDF(html, orientation as 'p'|'l', `dashboard_financeiro_${monthName}_${finFilter.year}`);
  };

  const formatDateString = (dateStr?: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('T')[0].split('-');
    return `${day}/${month}/${year}`;
  };

  const resolvedUserName =
    (session?.user?.user_metadata?.full_name as string) ||
    (session?.user?.user_metadata?.name as string) ||
    'Lara';

  const handleSelectModule = (mod: AppModule, tab?: string) => {
    setActiveModule(mod);
    if (tab) {
      setActiveTab(tab);
    } else if (mod === 'academic') setActiveTab('dashboard');
    else if (mod === 'financial') setActiveTab('fin_dashboard');
    else if (mod === 'chacara') setActiveTab('chacara_dashboard');
    else if (mod === 'personal') setActiveTab('personal_tasks');
    else if (mod === 'work') setActiveTab('work_clients');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className={cn(
        "min-h-screen font-sans transition-colors duration-200",
        activeModule === 'home' ? "bg-[#09090b] text-zinc-100" : "bg-[#f5f5f7] dark:bg-[#0b0b0c] text-[#1d1d1f] dark:text-[#f5f5f7]"
      )}
    >
      {/* Internal Modules Header & Sticky Sub-Navigation */}
      {activeModule !== 'home' && (
        <>
          <header className="h-[53px] sm:h-[57px] bg-white/85 dark:bg-[#1c1c1e]/85 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08] sticky top-0 z-30 print:hidden">
            <div className="max-w-7xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => handleSelectModule('home')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.08] hover:bg-[#e8e8ed] dark:hover:bg-white/[0.14] text-[#1d1d1f] dark:text-[#f5f5f7] text-xs font-medium transition-colors shrink-0 cursor-pointer"
                  title="Voltar para a Página Inicial"
                  aria-label="Voltar para a Página Inicial"
                >
                  <Home size={14} />
                  <span className="hidden sm:inline">Início</span>
                </button>

                <div className="h-4 w-px bg-black/[0.08] dark:bg-white/[0.1] shrink-0" aria-hidden="true" />

                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#1d1d1f] dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shrink-0">
                    {activeModule === 'academic' ? <GraduationCap size={14} /> :
                     activeModule === 'financial' ? <Wallet size={14} /> :
                     activeModule === 'chacara' ? <Trees size={14} /> :
                     activeModule === 'personal' ? <User size={14} /> :
                     <Briefcase size={14} />}
                  </div>
                  <h1 className="font-semibold text-sm sm:text-[15px] leading-none text-[#1d1d1f] dark:text-[#f5f5f7] tracking-tight truncate">
                    {activeModule === 'academic' ? 'Módulo Acadêmico' :
                     activeModule === 'financial' ? 'Módulo Financeiro' :
                     activeModule === 'chacara' ? 'Gestão da Chácara' :
                     activeModule === 'personal' ? 'Produtividade Pessoal' : 'Trabalho & Clientes'}
                  </h1>
                </div>
              </div>

              <div className="flex gap-1.5 items-center shrink-0">
                <button
                  type="button"
                  onClick={handleGlobalExport}
                  className="p-2 text-[#515154] dark:text-zinc-400 hover:text-[#1d1d1f] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] rounded-xl transition-colors cursor-pointer"
                  title="Exportar Relatório PDF"
                  aria-label="Exportar Relatório PDF"
                >
                  <Download size={17} />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="p-2 text-[#86868b] dark:text-zinc-400 hover:text-[#ff3b30] hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-xl transition-colors cursor-pointer"
                  title="Encerrar Sessão (Sair)"
                  aria-label="Encerrar Sessão"
                >
                  <LogOut size={17} />
                </button>
              </div>
            </div>
          </header>

          <ModuleBottomNav
            module={activeModule}
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}

      <main
        className={cn(
          activeModule === 'home'
            ? "w-full"
            : "max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 pb-24 md:pb-20"
        )}
      >
        <AnimatePresence mode="wait">
          {activeModule === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <HomePage
                onNavigate={(mod, tab, filterParams) => {
                  handleSelectModule(mod, tab);
                  if (filterParams) {
                    setFinExtractFilter(prev => ({ ...prev, ...filterParams }));
                  }
                }}
                personalTasks={personalTasks}
                onTogglePersonalTask={handleTogglePersonalTask}
                onQuickAddTask={handleQuickCreateTask}
                habits={personalHabits}
                habitLogs={personalHabitLogs}
                onToggleHabitLog={handleToggleHabitLog}
                checkins={personalCheckins}
                onSaveCheckin={handleSaveCheckin}
                onDeleteCheckin={handleDeleteCheckin}
                quickNotes={quickNotes}
                onAddQuickNote={handleAddQuickNote}
                onDeleteQuickNote={handleDeleteQuickNote}
                finTransactions={finTransactions}
                chacaraBills={chacaraBills}
                academicDashboard={dashboardData}
                clientInstallments={clientInstallments}
                escalas={escalas}
                userName={resolvedUserName}
                coverModalOpen={coverCustomizerOpen}
                setCoverModalOpen={setCoverCustomizerOpen}
              />
            </motion.div>
          )}

          {activeModule === 'academic' && (
            <>
              {activeTab === 'subjects' && (
            <motion.div key="subjects" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Card title="Cadastrar Mês / Matéria" icon={Plus}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Select
                      label="Período *"
                      value={subjectForm.period_id}
                      onChange={(e: any) => setSubjectForm({ ...subjectForm, period_id: e.target.value })}
                      options={periods.map(p => ({ id: p.id, name: p.name }))}
                    />
                  </div>
                  <Input 
                    label="Mês/Ano" 
                    placeholder="Ex: Fevereiro/2026" 
                    value={subjectForm.month_year} 
                    onChange={(e: any) => setSubjectForm({ ...subjectForm, month_year: e.target.value })} 
                  />
                  <Input 
                    label="Nome da Matéria" 
                    placeholder="Ex: Contabilidade" 
                    value={subjectForm.subject_name} 
                    onChange={(e: any) => setSubjectForm({ ...subjectForm, subject_name: e.target.value })} 
                  />
                  <Input 
                    label="Professor" 
                    placeholder="Opcional" 
                    value={subjectForm.professor} 
                    onChange={(e: any) => setSubjectForm({ ...subjectForm, professor: e.target.value })} 
                  />
                  <Input 
                    label="Carga Horária (h)" 
                    type="number" 
                    value={subjectForm.workload} 
                    onChange={(e: any) => setSubjectForm({ ...subjectForm, workload: e.target.value })} 
                  />
                </div>
                <button 
                  onClick={handleSaveSubject}
                  disabled={loading || !subjectForm.month_year || !subjectForm.subject_name || !subjectForm.period_id}
                  className="w-full mt-4 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  {editingSubject ? 'Atualizar' : 'Cadastrar'}
                </button>
              </Card>

              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-widest px-2">Matérias Cadastradas</h3>
                {subjects.map(s => (
                  <div key={s.id} className="bg-white dark:bg-[#1c1c1e] p-4 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm flex items-center justify-between group">
                    <div>
                      <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">{s.month_year} • {periods.find(p => p.id === s.period_id)?.name}</p>
                      <h4 className="font-bold text-gray-800 dark:text-zinc-100">{s.subject_name}</h4>
                      {s.professor && <p className="text-sm text-gray-500 dark:text-zinc-400">Prof. {s.professor}</p>}
                    </div>
                    <div className="flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => { setEditingSubject(s); setSubjectForm({ month_year: s.month_year, subject_name: s.subject_name, professor: s.professor || '', workload: s.workload?.toString() || '', period_id: s.period_id?.toString() || '' }); }}
                        className="p-2 text-gray-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-all"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button 
                        onClick={() => handleDeleteSubject(s.id)}
                        className="p-2 text-gray-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'periods' && (
            <motion.div key="periods" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Card title="Cadastrar Período" icon={Layers}>
                <Input 
                  label="Nome do Período" 
                  placeholder="Ex: 1º Período, 2026/1" 
                  value={periodForm.name} 
                  onChange={(e: any) => setPeriodForm({ name: e.target.value })} 
                />
                <button 
                  onClick={handleSavePeriod}
                  disabled={loading || !periodForm.name}
                  className="w-full mt-2 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  {editingPeriod ? 'Atualizar' : 'Cadastrar'}
                </button>
              </Card>

              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-widest px-2">Períodos Cadastrados</h3>
                {periods.map(p => (
                  <div key={p.id} className="bg-white dark:bg-[#1c1c1e] p-4 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm flex items-center justify-between group">
                    <h4 className="font-bold text-gray-800 dark:text-zinc-100">{p.name}</h4>
                    <div className="flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => { setEditingPeriod(p); setPeriodForm({ name: p.name }); }}
                        className="p-2 text-gray-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-all"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button 
                        onClick={() => handleDeletePeriod(p.id)}
                        className="p-2 text-gray-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'attendance' && (
            <motion.div key="attendance" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Select 
                label="Selecionar Mês/Matéria" 
                options={subjects} 
                value={selectedSubjectId} 
                onChange={(e: any) => setSelectedSubjectId(e.target.value)} 
              />
              
              {selectedSubjectId && (
                <div className="space-y-6">
                  {[1, 2, 3, 4].map(num => {
                    const key = `attendance_${num}`;
                    const editing = isEditing[key];
                    const saved = !editing;

                    return (
                      <Card key={num} title={`Aula ${num}`}>
                        <div className={cn(
                          "transition-all duration-300",
                          saved ? "opacity-60 pointer-events-none" : "opacity-100"
                        )}>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                            <Input 
                              label="Data" 
                              type="date" 
                              noMargin
                              value={(attendanceForm as any)[`data_aula_${num}`] || ''} 
                              onChange={(e: any) => {
                                const newData = { ...attendanceForm, [`data_aula_${num}`]: e.target.value };
                                setAttendanceForm(newData);
                              }}
                            />
                            <div>
                              <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-2 ml-1">Status</label>
                              <div className="flex bg-gray-100 dark:bg-white/[0.06] p-1 rounded-xl">
                                <button 
                                  onClick={() => {
                                    const newData = { ...attendanceForm, [`aula_${num}`]: true };
                                    setAttendanceForm(newData);
                                  }}
                                  className={cn(
                                    "flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
                                    (attendanceForm as any)[`aula_${num}`] === true ? "bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-sm" : "text-gray-500 dark:text-zinc-400"
                                  )}
                                >
                                  Presente
                                </button>
                                <button 
                                  onClick={() => {
                                    const newData = { ...attendanceForm, [`aula_${num}`]: false };
                                    setAttendanceForm(newData);
                                  }}
                                  className={cn(
                                    "flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
                                    (attendanceForm as any)[`aula_${num}`] === false ? "bg-white dark:bg-zinc-800 text-red-600 dark:text-red-400 shadow-sm" : "text-gray-500 dark:text-zinc-400"
                                  )}
                                >
                                  Faltou
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row justify-end gap-2 mt-2 pt-4 border-t border-gray-50 dark:border-white/[0.06]">
                          {!saved ? (
                            <>
                              <button 
                                onClick={() => {
                                  const newData = { ...attendanceForm, [`data_aula_${num}`]: '', [`aula_${num}`]: false };
                                  setAttendanceForm(newData);
                                  handleAutoSave('attendance', newData);
                                }}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                              >
                                <Trash2 size={14} /> Excluir
                              </button>
                              <button 
                                onClick={() => {
                                  handleAutoSave('attendance', attendanceForm);
                                  toggleEdit(key);
                                }}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-4 py-2 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all"
                              >
                                <Save size={14} /> Salvar
                              </button>
                            </>
                          ) : (
                            <>
                              <button 
                                disabled
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 rounded-lg cursor-not-allowed opacity-50"
                              >
                                <Save size={14} /> Salvo
                              </button>
                              <button 
                                onClick={() => toggleEdit(key)}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200 dark:shadow-none"
                              >
                                <Edit3 size={14} /> Editar
                              </button>
                            </>
                          )}
                        </div>
                      </Card>
                    );
                  })}

                  {/* Stats */}
                  <div className="bg-indigo-600 rounded-2xl p-6 text-white shadow-lg shadow-indigo-200 dark:shadow-none">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold">Resumo de Presença</h3>
                      <CheckCircle2 size={24} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-indigo-100 text-xs uppercase font-bold tracking-wider">Total</p>
                        <p className="text-3xl font-bold">
                          {(attendanceForm.aula_1 ? 1 : 0) + (attendanceForm.aula_2 ? 1 : 0) + (attendanceForm.aula_3 ? 1 : 0) + (attendanceForm.aula_4 ? 1 : 0)} / 4
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-indigo-100 text-xs uppercase font-bold tracking-wider">Status</p>
                        <p className="text-lg font-bold">
                          {((((attendanceForm.aula_1 ? 1 : 0) + (attendanceForm.aula_2 ? 1 : 0) + (attendanceForm.aula_3 ? 1 : 0) + (attendanceForm.aula_4 ? 1 : 0)) / 4) * 100) >= 75 ? 'Aprovado' : 'Reprovado'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'activities' && (
            <motion.div key="activities" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Select 
                label="Selecionar Mês/Matéria" 
                options={subjects} 
                value={selectedSubjectId} 
                onChange={(e: any) => setSelectedSubjectId(e.target.value)} 
              />

              {selectedSubjectId && (
                <div className="space-y-6">
                  {[1, 2].map(num => {
                    const key = `activity_${num}`;
                    const editing = isEditing[key];
                    const saved = !editing;

                    return (
                      <Card key={num} title={`Atividade Virtual ${num}`}>
                        <div className={cn(
                          "transition-all duration-300",
                          saved ? "opacity-60 pointer-events-none" : "opacity-100"
                        )}>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <Input 
                              label="Data" 
                              type="date" 
                              readOnly
                              className="w-full px-4 py-2 bg-gray-100 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none cursor-not-allowed"
                              value={(activitiesForm as any)[`atividade_${num}_prazo`] || ''}
                            />
                            <div className="mb-4">
                              <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Status</label>
                              <select 
                                className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-gray-900 dark:text-zinc-100"
                                value={(activitiesForm as any)[`atividade_${num}_status`] || 'Não iniciada'}
                                onChange={(e: any) => {
                                  const newData = { ...activitiesForm, [`atividade_${num}_status`]: e.target.value };
                                  setActivitiesForm(newData);
                                }}
                              >
                                <option>Não iniciada</option>
                                <option>Em andamento</option>
                                <option>Concluída</option>
                              </select>
                            </div>
                            <Input 
                              label="Nota (Máx 2500)" 
                              type="number" 
                              max={2500}
                              value={(activitiesForm as any)[`atividade_${num}_nota`] || 0}
                              onChange={(e: any) => {
                                const val = Math.min(parseFloat(e.target.value) || 0, 2500);
                                const newData = { ...activitiesForm, [`atividade_${num}_nota`]: val };
                                setActivitiesForm(newData);
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 mt-2 pt-4 border-t border-gray-50 dark:border-white/[0.06]">
                          {!saved ? (
                            <>
                              <button 
                                onClick={() => {
                                  const newData = { ...activitiesForm, [`atividade_${num}_prazo`]: '', [`atividade_${num}_status`]: 'Não iniciada', [`atividade_${num}_nota`]: 0 };
                                  setActivitiesForm(newData);
                                  handleAutoSave('activities', newData);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                              >
                                <Trash2 size={14} /> Excluir
                              </button>
                              <button 
                                onClick={() => {
                                  handleAutoSave('activities', activitiesForm);
                                  toggleEdit(key);
                                }}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all"
                              >
                                <Save size={14} /> Salvar
                              </button>
                            </>
                          ) : (
                            <>
                              <button 
                                disabled
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 rounded-lg cursor-not-allowed opacity-50"
                              >
                                <Save size={14} /> Salvo
                              </button>
                              <button 
                                onClick={() => toggleEdit(key)}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200 dark:shadow-none"
                              >
                                <Edit3 size={14} /> Editar
                              </button>
                            </>
                          )}
                        </div>
                      </Card>
                    );
                  })}

                  <Card title="Prova Mensal" icon={FileText}>
                    <div className={cn(
                      "transition-all duration-300",
                      !isEditing['activity_prova'] && (activitiesForm.prova_data || activitiesForm.prova_nota > 0) ? "opacity-60 pointer-events-none" : "opacity-100"
                    )}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input 
                          label="Data da Prova" 
                          type="date" 
                          readOnly
                          className="w-full px-4 py-2 bg-gray-100 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none cursor-not-allowed"
                          value={activitiesForm.prova_data || ''}
                        />
                        <Input 
                          label="Nota da Prova (Máx 5000)" 
                          type="number" 
                          max={5000}
                          value={activitiesForm.prova_nota || 0}
                          onChange={(e: any) => {
                            const val = Math.min(parseFloat(e.target.value) || 0, 5000);
                            const newData = { ...activitiesForm, prova_nota: val };
                            setActivitiesForm(newData);
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 mt-2 pt-4 border-t border-gray-50 dark:border-white/[0.06]">
                      {isEditing['activity_prova'] || !(activitiesForm.prova_data || activitiesForm.prova_nota > 0) ? (
                        <>
                          <button 
                            onClick={() => {
                              const newData = { ...activitiesForm, prova_data: '', prova_nota: 0 };
                              setActivitiesForm(newData);
                              handleAutoSave('activities', newData);
                            }}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                          >
                            <Trash2 size={14} /> Excluir
                          </button>
                          <button 
                            onClick={() => {
                              handleAutoSave('activities', activitiesForm);
                              toggleEdit('activity_prova');
                            }}
                            className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all"
                          >
                            <Save size={14} /> Salvar
                          </button>
                        </>
                      ) : (
                        <>
                          <button 
                            disabled
                            className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 rounded-lg cursor-not-allowed opacity-50"
                          >
                            <Save size={14} /> Salvo
                          </button>
                          <button 
                            onClick={() => toggleEdit('activity_prova')}
                            className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200 dark:shadow-none"
                          >
                            <Edit3 size={14} /> Editar
                          </button>
                        </>
                      )}
                    </div>
                  </Card>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'web' && (
            <motion.div key="web" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Select 
                label="Selecionar Mês/Matéria" 
                options={subjects} 
                value={selectedSubjectId} 
                onChange={(e: any) => setSelectedSubjectId(e.target.value)} 
              />

              {selectedSubjectId && (
                <div className="space-y-4">
                  {[1, 2, 3, 4].map(num => {
                    const key = `web_${num}`;
                    const editing = isEditing[key];
                    const saved = !editing;

                    return (
                      <div key={num} className="bg-white dark:bg-[#1c1c1e] p-6 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm flex flex-col gap-4">
                        <div className={cn(
                          "transition-all duration-300",
                          saved ? "opacity-60 pointer-events-none" : "opacity-100"
                        )}>
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="flex items-center gap-4 flex-1">
                              <div className={cn(
                                "w-12 h-12 rounded-2xl flex items-center justify-center transition-all shrink-0 shadow-sm",
                                (webContentForm as any)[`conteudo_${num}_assistido`] ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-gray-50 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500"
                              )}>
                                <MonitorPlay size={24} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="font-bold text-gray-800 dark:text-zinc-100 truncate text-sm sm:text-base">Conteúdo Web {num}</h4>
                                <div className="mt-1 flex items-center gap-2 bg-gray-50/80 dark:bg-zinc-900 px-3 py-1.5 rounded-xl border border-gray-100 dark:border-white/[0.08] w-fit">
                                  <Calendar size={14} className="text-gray-400 dark:text-zinc-500 shrink-0" />
                                  <input 
                                    type="date" 
                                    className="text-[10px] sm:text-xs bg-transparent border-none p-0 focus:ring-0 font-bold text-gray-600 dark:text-zinc-300 cursor-pointer min-w-0" 
                                    value={(webContentForm as any)[`data_${num}`] || ''}
                                    onChange={(e: any) => {
                                      const newData = { ...webContentForm, [`data_${num}`]: e.target.value };
                                      setWebContentForm(newData);
                                    }}
                                  />
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-3 mt-2 sm:mt-0 pt-3 sm:pt-0 border-t sm:border-0 border-gray-50 dark:border-white/[0.06]">
                              <span className="sm:hidden text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest">
                                {(webContentForm as any)[`conteudo_${num}_assistido`] ? 'Finalizado' : 'Marcar Visto'}
                              </span>
                              <button 
                                onClick={() => {
                                  const newData = { ...webContentForm, [`conteudo_${num}_assistido`]: !(webContentForm as any)[`conteudo_${num}_assistido`] };
                                  setWebContentForm(newData);
                                }}
                                className={cn(
                                  "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all shrink-0 active:scale-95",
                                  (webContentForm as any)[`conteudo_${num}_assistido`] 
                                    ? "bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-100 dark:shadow-none" 
                                    : "border-gray-200 dark:border-white/[0.15] text-gray-300 dark:text-zinc-600 hover:border-emerald-200 dark:hover:border-emerald-500/40 hover:text-emerald-400"
                                )}
                              >
                                <Check size={20} strokeWidth={3} />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-gray-50 dark:border-white/[0.06]">
                          {!saved ? (
                            <>
                              <button 
                                onClick={() => {
                                  const newData = { ...webContentForm, [`data_${num}`]: '', [`conteudo_${num}_assistido`]: false };
                                  setWebContentForm(newData);
                                  handleAutoSave('web_contents', newData);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                              >
                                <Trash2 size={14} /> Excluir
                              </button>
                              <button 
                                onClick={() => {
                                  handleAutoSave('web_contents', webContentForm);
                                  toggleEdit(key);
                                }}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all"
                              >
                                <Save size={14} /> Salvar
                              </button>
                            </>
                          ) : (
                            <>
                              <button 
                                disabled
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 rounded-lg cursor-not-allowed opacity-50"
                              >
                                <Save size={14} /> Salvo
                              </button>
                              <button 
                                onClick={() => toggleEdit(key)}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200 dark:shadow-none"
                              >
                                <Edit3 size={14} /> Editar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'dashboard' && (
            <motion.div key="dashboard" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <div className="bg-white dark:bg-[#1c1c1e] p-4 sm:p-5 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-gray-800 dark:text-zinc-100">Resumo Geral</h2>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">Acompanhamento de frequência, atividades e desempenho por período</p>
                </div>
                <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                  <select 
                    className="w-full sm:w-auto px-3.5 py-2 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-gray-800 dark:text-zinc-200 focus:ring-2 focus:ring-indigo-500/20"
                    value={selectedPeriodFilter}
                    onChange={(e) => {
                      setSelectedPeriodFilter(e.target.value);
                      setSelectedSubjectDashboardFilter('all');
                    }}
                  >
                    <option value="all">Todos os Períodos</option>
                    {periods.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>

                  <select 
                    className="w-full sm:w-auto px-3.5 py-2 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-gray-800 dark:text-zinc-200 focus:ring-2 focus:ring-indigo-500/20"
                    value={selectedSubjectDashboardFilter}
                    onChange={(e) => setSelectedSubjectDashboardFilter(e.target.value)}
                  >
                    <option value="all">Todas as Matérias</option>
                    {subjects
                      .filter(s => selectedPeriodFilter === 'all' || s.period_id.toString() === selectedPeriodFilter)
                      .map(s => <option key={s.id} value={s.id}>{s.subject_name}</option>)
                    }
                  </select>

                  <button onClick={exportExcel} className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs sm:text-sm font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors whitespace-nowrap">
                    <Download size={16} /> Excel
                  </button>
                </div>
              </div>

              {/* Countdown Block for Filtered Subject */}
              {selectedSubjectDashboardFilter !== 'all' && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4"
                >
                  {(() => {
                    const item = dashboardData.find(d => d.id.toString() === selectedSubjectDashboardFilter);
                    if (!item) return null;

                    const getCountdown = (dateStr?: string, status?: string) => {
                      if (status === 'Concluída') return { text: "Concluída", color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15" };
                      if (!dateStr) return { text: "Não definido", color: "text-gray-400 dark:text-zinc-400 bg-gray-50 dark:bg-white/[0.06]" };
                      
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      
                      // Parse YYYY-MM-DD manually to ensure local time midnight
                      const [year, month, day] = dateStr.split('T')[0].split('-').map(Number);
                      const deadline = new Date(year, month - 1, day);
                      deadline.setHours(0, 0, 0, 0);
                      
                      const diffTime = deadline.getTime() - today.getTime();
                      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                      if (diffDays < 0) return { text: "Prazo expirado", color: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/15" };
                      if (diffDays === 0) return { text: "Vence hoje", color: "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-500/15" };
                      return { text: `Faltam ${diffDays} dias`, color: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15" };
                    };

                    return (
                      <>
                        {[
                          { label: 'Atividade Virtual 1', date: item.act1_deadline, start: item.act1_start, grade: item.act1_grade, status: item.act1_status },
                          { label: 'Atividade Virtual 2', date: item.act2_deadline, start: item.act2_start, grade: item.act2_grade, status: item.act2_status },
                          { label: 'Data da Prova', date: item.exam_date, start: item.exam_start, grade: item.exam_grade, status: undefined }
                        ].map((d, i) => {
                          const countdown = getCountdown(d.date, d.status);
                          return (
                            <div key={i} className="bg-white dark:bg-[#1c1c1e] p-4 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm flex flex-col items-center justify-center text-center">
                              <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1.5">{d.label}</p>
                              <div className="flex flex-col gap-1 md:gap-2 items-center tabular-nums">
                                <span className={cn("px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap", countdown.color)}>
                                  {countdown.text}
                                </span>
                                {d.grade !== null && d.grade !== undefined && (
                                  <span className="px-2.5 py-1 rounded-full text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15 whitespace-nowrap">
                                    Nota: {d.grade}
                                  </span>
                                )}
                              </div>
                              <div className="mt-2.5 space-y-0.5 tabular-nums">
                                {d.start && (
                                  <p className="text-[11px] md:text-xs text-gray-500 dark:text-zinc-400">
                                    <span className="font-semibold">Início:</span> {formatDateString(d.start)}
                                  </p>
                                )}
                                {d.date && (
                                  <p className="text-[11px] md:text-xs text-gray-500 dark:text-zinc-400">
                                    <span className="font-semibold">Fim:</span> {formatDateString(d.date)}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    );
                  })()}
                </motion.div>
              )}

              <div className="space-y-6">
                {dashboardData
                  .filter(item => (selectedPeriodFilter === 'all' || item.period_id.toString() === selectedPeriodFilter) && (selectedSubjectDashboardFilter === 'all' || item.id.toString() === selectedSubjectDashboardFilter))
                  .sort((a, b) => {
                    const { m: ma, y: ya } = parseMonthYear(a.month_year);
                    const { m: mb, y: yb } = parseMonthYear(b.month_year);
                    if (ya !== yb) return yb - ya;
                    return mb - ma;
                  })
                  .map((item, index) => {
                  const presenceTotal = item.aula1_present + item.aula2_present + item.aula3_present + item.aula4_present;
                  const presencePct = (presenceTotal / 4) * 100;
                  const webTotal = item.c1_watched + item.c2_watched + item.c3_watched + item.c4_watched;
                  const webPct = (webTotal / 4) * 100;
                  
                  const av1Concluded = item.act1_status === 'Concluída';
                  const av2Concluded = item.act2_status === 'Concluída';
                  const avPct = (( (av1Concluded ? 1 : 0) + (av2Concluded ? 1 : 0) ) / 2) * 100;

                  const finalScore = calculateFinalScore(item);
                  const maxPossible = 12000;
                  
                  let status = "Em dia";
                  let statusColor = "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15";
                  
                  if (presencePct < 75 || finalScore < (maxPossible * 0.6)) {
                    status = "Em risco";
                    statusColor = "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/15";
                  } else if (!av1Concluded || !av2Concluded || webPct < 100) {
                    status = "Com pendências";
                    statusColor = "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15";
                  }

                  return (
                    <div 
                      key={item.id} 
                      className={cn(
                        "bg-white dark:bg-[#1c1c1e] rounded-2xl border transition-all duration-300",
                        index === 0 
                          ? "border-l-4 border-l-indigo-600 border-y-gray-200 dark:border-y-white/[0.08] border-r-gray-200 dark:border-r-white/[0.08] shadow-xl bg-indigo-50/20 dark:bg-indigo-500/[0.06] relative z-10" 
                          : "border-gray-100 dark:border-white/[0.08] shadow-sm overflow-hidden"
                      )}
                    >
                      <div className="p-4 md:p-6">
                        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
                          <div>
                            <p className="text-[10px] md:text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-1">
                              {item.month_year} • {periods.find(p => p.id === item.period_id)?.name}
                            </p>
                            <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-zinc-100 leading-tight">{item.subject_name}</h3>
                          </div>
                          <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2 w-full sm:w-auto justify-between sm:justify-start">
                            <span className={cn("px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider", statusColor)}>
                              {status}
                            </span>
                            {/* Deadline Alerts */}
                            <div className="flex flex-col gap-1 items-end">
                              {[
                                { label: 'Ativ. 1', date: item.act1_deadline, grade: item.act1_grade, status: item.act1_status },
                                { label: 'Ativ. 2', date: item.act2_deadline, grade: item.act2_grade, status: item.act2_status },
                                { label: 'Prova', date: item.exam_date, grade: item.exam_grade, status: null }
                              ].map((d, idx) => {
                                if (!d.date || (d.grade !== null && d.grade !== undefined) || d.status === 'Concluída') return null;
                                const today = new Date();
                                today.setHours(0,0,0,0);
                                
                                // Parse YYYY-MM-DD manually to ensure local time midnight
                                const [year, month, day] = d.date.split('T')[0].split('-').map(Number);
                                const deadline = new Date(year, month - 1, day);
                                deadline.setHours(0,0,0,0);
                                
                                const diffDays = Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                                
                                let alertText = '';
                                let alertColor = '';
                                
                                if (diffDays < 0) {
                                  alertText = 'Expirado';
                                  alertColor = 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/15';
                                } else if (diffDays === 0) {
                                  alertText = 'Hoje';
                                  alertColor = 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-500/15';
                                } else if (diffDays <= 7) {
                                  alertText = `${diffDays}d`;
                                  alertColor = 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15';
                                } else {
                                  alertText = `${diffDays}d`;
                                  alertColor = 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15';
                                }

                                if (!alertText) return null;

                                return (
                                  <span key={idx} className={cn("px-2 py-0.5 rounded text-[11px] font-bold uppercase whitespace-nowrap", alertColor)}>
                                    {d.label}: {alertText}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 tabular-nums">
                          <div className="text-center p-3 bg-gray-50/50 dark:bg-white/[0.04] rounded-xl">
                            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Presença</p>
                            <p className={cn("text-lg md:text-xl font-bold tracking-tight", presencePct < 75 ? "text-red-500" : "text-gray-800 dark:text-zinc-100")}>{presencePct}%</p>
                          </div>
                          <div className="text-center p-3 bg-gray-50/50 dark:bg-white/[0.04] rounded-xl">
                            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Nota Final</p>
                            <p className={cn("text-lg md:text-xl font-bold tracking-tight", finalScore < (maxPossible * 0.6) ? "text-red-500" : "text-gray-800 dark:text-zinc-100")}>
                              {finalScore.toLocaleString()} <span className="text-xs font-semibold text-gray-400 dark:text-zinc-500">/ {maxPossible.toLocaleString()}</span>
                            </p>
                          </div>
                          <div className="text-center p-3 bg-gray-50/50 dark:bg-white/[0.04] rounded-xl">
                            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Web</p>
                            <p className="text-lg md:text-xl font-bold tracking-tight text-gray-800 dark:text-zinc-100">{webPct}%</p>
                          </div>
                          <div className="text-center p-3 bg-gray-50/50 dark:bg-white/[0.04] rounded-xl">
                            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Atividades</p>
                            <p className="text-lg md:text-xl font-bold tracking-tight text-gray-800 dark:text-zinc-100">{avPct}%</p>
                          </div>
                        </div>
                        
                        {/* Deadlines Display */}
                        <div className="mt-4 pt-4 border-t border-gray-50 dark:border-white/[0.06] grid grid-cols-3 gap-2 text-center tabular-nums">
                          <div>
                            <p className="text-[10px] md:text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Ativ. 1</p>
                            <p className="text-xs font-semibold text-gray-600 dark:text-zinc-300 mt-0.5">{formatDateString(item.act1_deadline) || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] md:text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Ativ. 2</p>
                            <p className="text-xs font-semibold text-gray-600 dark:text-zinc-300 mt-0.5">{formatDateString(item.act2_deadline) || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] md:text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Prova</p>
                            <p className="text-xs font-semibold text-gray-600 dark:text-zinc-300 mt-0.5">{formatDateString(item.exam_date) || '-'}</p>
                          </div>
                        </div>
                      </div>
                      <div className="bg-gray-50 dark:bg-white/[0.03] px-4 md:px-6 py-2 md:py-3 flex justify-between items-center border-t border-transparent dark:border-white/[0.05]">
                        <div className="flex gap-1">
                          {[1, 2, 3, 4].map(n => (
                            <div key={n} className={cn("w-1.5 h-1.5 md:w-2 md:h-2 rounded-full", (item as any)[`aula${n}_present`] ? "bg-emerald-500" : "bg-gray-200 dark:bg-zinc-700")} />
                          ))}
                        </div>
                        <p className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-widest">Aulas do Mês</p>
                      </div>
                    </div>
                  );
                })}

                {dashboardData.length === 0 && (
                  <div className="text-center py-20 bg-white dark:bg-[#1c1c1e] rounded-3xl border-2 border-dashed border-gray-200 dark:border-white/[0.1]">
                    <LayoutDashboard size={48} className="mx-auto text-gray-300 dark:text-zinc-600 mb-4" />
                    <p className="text-gray-500 dark:text-zinc-400 font-medium">Nenhum dado cadastrado ainda.</p>
                    <button onClick={() => setActiveTab('subjects')} className="mt-4 text-indigo-600 dark:text-indigo-400 font-bold text-sm uppercase tracking-wider">Começar Agora</button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
          {activeTab === 'settings' && (
            <motion.div key="settings" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <div className="space-y-8">
                {/* Section 1: Periods */}
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <Layers className="text-indigo-600 dark:text-indigo-400" size={20} />
                    <h2 className="text-lg font-bold text-gray-800 dark:text-zinc-100">1. Cadastro de Períodos</h2>
                  </div>
                  <Card>
                    <Input 
                      label="Nome do Período" 
                      placeholder="Ex: 1º Período, 2026/1" 
                      value={periodForm.name} 
                      onChange={(e: any) => setPeriodForm({ ...periodForm, name: e.target.value })} 
                    />
                    <button 
                      onClick={handleSavePeriod}
                      disabled={loading || !periodForm.name}
                      className="w-full mt-2 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <Save size={18} />
                      {editingPeriod ? 'Atualizar' : 'Cadastrar'}
                    </button>
                  </Card>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {periods.map(p => (
                      <div key={p.id} className="bg-white dark:bg-[#1c1c1e] p-4 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group">
                        <div>
                          <h4 className="font-bold text-gray-800 dark:text-zinc-100">{p.name}</h4>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto justify-end">
                          <button 
                            onClick={() => { setEditingPeriod(p); setPeriodForm({ name: p.name }); }}
                            className="p-2 text-gray-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-all"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDeletePeriod(p.id)}
                            className="p-2 text-gray-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Section 2: Subjects */}
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <BookOpen className="text-indigo-600 dark:text-indigo-400" size={20} />
                    <h2 className="text-lg font-bold text-gray-800 dark:text-zinc-100">2. Cadastro de Mês/Matéria</h2>
                  </div>
                  <Card>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Período *</label>
                        <select
                          className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-gray-900 dark:text-zinc-100"
                          value={subjectForm.period_id}
                          onChange={(e: any) => {
                            const pId = e.target.value;
                            const selectedPeriod = periods.find(p => p.id.toString() === pId);
                            setSubjectForm({ ...subjectForm, period_id: pId });
                          }}
                        >
                          <option value="">Selecione um período...</option>
                          {periods.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                      <Input 
                        label="Mês/Ano" 
                        placeholder="Ex: Fevereiro/2026" 
                        value={subjectForm.month_year} 
                        onChange={(e: any) => setSubjectForm({ ...subjectForm, month_year: e.target.value })} 
                      />
                      <Input 
                        label="Nome da Matéria" 
                        placeholder="Ex: Contabilidade" 
                        value={subjectForm.subject_name} 
                        onChange={(e: any) => setSubjectForm({ ...subjectForm, subject_name: e.target.value })} 
                      />
                      <Input 
                        label="Professor" 
                        placeholder="Opcional" 
                        value={subjectForm.professor} 
                        onChange={(e: any) => setSubjectForm({ ...subjectForm, professor: e.target.value })} 
                      />
                      <Input 
                        label="Carga Horária (h)" 
                        type="number" 
                        value={subjectForm.workload} 
                        onChange={(e: any) => setSubjectForm({ ...subjectForm, workload: e.target.value })} 
                      />
                    </div>


                    <button 
                      onClick={handleSaveSubject}
                      disabled={loading || !subjectForm.month_year || !subjectForm.subject_name || !subjectForm.period_id}
                      className="w-full mt-4 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <Save size={18} />
                      {editingSubject ? 'Atualizar' : 'Cadastrar'}
                    </button>
                  </Card>
                  <div className="space-y-4">
                    {subjects.map(s => (
                      <div key={s.id} className="bg-white dark:bg-[#1c1c1e] p-4 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group">
                        <div>
                          <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">{s.month_year} • {periods.find(p => p.id === s.period_id)?.name}</p>
                          <h4 className="font-bold text-gray-800 dark:text-zinc-100">{s.subject_name}</h4>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto justify-end">
                          <button 
                            onClick={() => { 
                              setEditingSubject(s); 
                              setSubjectForm({ 
                                month_year: s.month_year, 
                                subject_name: s.subject_name, 
                                professor: s.professor || '', 
                                workload: s.workload?.toString() || '', 
                                period_id: s.period_id?.toString() || ''
                              }); 
                            }}
                            className="p-2 text-gray-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-all"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDeleteSubject(s.id)}
                            className="p-2 text-gray-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Section 3: Deadlines */}
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <Calendar className="text-indigo-600 dark:text-indigo-400" size={20} />
                    <h2 className="text-lg font-bold text-gray-800 dark:text-zinc-100">3. Configuração de Prazos</h2>
                  </div>
                  <Select 
                    label="Selecionar Matéria para Configurar Prazos" 
                    options={subjects} 
                    value={settingsSubjectId} 
                    onChange={(e: any) => {
                      const id = e.target.value;
                      setSettingsSubjectId(id);
                      if (id) {
                        fetchWithAuth(`/api/activities/${id}`).then(res => {
                          if (res.ok) return res.json();
                          throw new Error('Failed to fetch activity');
                        }).then(data => {
                          setSettingsForm(data);
                          
                          // Initialize editing state
                          const newEditing = { ...isEditing };
                          
                          // Activity 1
                          const hasAct1 = data.atividade_1_inicio || data.atividade_1_prazo;
                          newEditing['settings_act1'] = !hasAct1;
                          
                          // Activity 2
                          const hasAct2 = data.atividade_2_inicio || data.atividade_2_prazo;
                          newEditing['settings_act2'] = !hasAct2;
                          
                          // Exam
                          const hasExam = data.prova_inicio || data.prova_data;
                          newEditing['settings_exam'] = !hasExam;
                          
                          setIsEditing(newEditing);
                        });
                      } else {
                        setSettingsForm({});
                      }
                    }} 
                  />
                  
                  {settingsSubjectId && (
                    <div className="space-y-6">
                      {/* Activity 1 */}
                      <Card title="Atividade Virtual 1">
                        <div className={cn(
                          "transition-all duration-300",
                          !isEditing['settings_act1'] ? "opacity-60 pointer-events-none" : "opacity-100"
                        )}>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="Data de Início" 
                              type="date" 
                              value={settingsForm.atividade_1_inicio || ''}
                              onChange={(e: any) => setSettingsForm({ ...settingsForm, atividade_1_inicio: e.target.value })}
                            />
                            <Input 
                              label="Prazo Final" 
                              type="date" 
                              min={settingsForm.atividade_1_inicio}
                              value={settingsForm.atividade_1_prazo || ''}
                              onChange={(e: any) => setSettingsForm({ ...settingsForm, atividade_1_prazo: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 mt-2 pt-4 border-t border-gray-50 dark:border-white/[0.06]">
                          {isEditing['settings_act1'] ? (
                            <>
                              <button 
                                onClick={() => {
                                  const newData = { ...settingsForm, atividade_1_inicio: '', atividade_1_prazo: '' };
                                  setSettingsForm(newData);
                                  handleSaveSettings(newData);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                              >
                                <Trash2 size={14} /> Excluir
                              </button>
                              <button 
                                onClick={() => {
                                  handleSaveSettings(settingsForm);
                                  toggleEdit('settings_act1');
                                }}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all"
                              >
                                <Save size={14} /> Salvar
                              </button>
                            </>
                          ) : (
                            <>
                              <button 
                                disabled
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 rounded-lg cursor-not-allowed opacity-50"
                              >
                                <Save size={14} /> Salvo
                              </button>
                              <button 
                                onClick={() => toggleEdit('settings_act1')}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200 dark:shadow-none"
                              >
                                <Edit3 size={14} /> Editar
                              </button>
                            </>
                          )}
                        </div>
                      </Card>

                      {/* Activity 2 */}
                      <Card title="Atividade Virtual 2">
                        <div className={cn(
                          "transition-all duration-300",
                          !isEditing['settings_act2'] ? "opacity-60 pointer-events-none" : "opacity-100"
                        )}>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="Data de Início" 
                              type="date" 
                              value={settingsForm.atividade_2_inicio || ''}
                              onChange={(e: any) => setSettingsForm({ ...settingsForm, atividade_2_inicio: e.target.value })}
                            />
                            <Input 
                              label="Prazo Final" 
                              type="date" 
                              min={settingsForm.atividade_2_inicio}
                              value={settingsForm.atividade_2_prazo || ''}
                              onChange={(e: any) => setSettingsForm({ ...settingsForm, atividade_2_prazo: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 mt-2 pt-4 border-t border-gray-50 dark:border-white/[0.06]">
                          {isEditing['settings_act2'] ? (
                            <>
                              <button 
                                onClick={() => {
                                  const newData = { ...settingsForm, atividade_2_inicio: '', atividade_2_prazo: '' };
                                  setSettingsForm(newData);
                                  handleSaveSettings(newData);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                              >
                                <Trash2 size={14} /> Excluir
                              </button>
                              <button 
                                onClick={() => {
                                  handleSaveSettings(settingsForm);
                                  toggleEdit('settings_act2');
                                }}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all"
                              >
                                <Save size={14} /> Salvar
                              </button>
                            </>
                          ) : (
                            <>
                              <button 
                                disabled
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 rounded-lg cursor-not-allowed opacity-50"
                              >
                                <Save size={14} /> Salvo
                              </button>
                              <button 
                                onClick={() => toggleEdit('settings_act2')}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200 dark:shadow-none"
                              >
                                <Edit3 size={14} /> Editar
                              </button>
                            </>
                          )}
                        </div>
                      </Card>

                      {/* Exam */}
                      <Card title="Prova Mensal">
                        <div className={cn(
                          "transition-all duration-300",
                          !isEditing['settings_exam'] ? "opacity-60 pointer-events-none" : "opacity-100"
                        )}>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="Data de Início" 
                              type="date" 
                              value={settingsForm.prova_inicio || ''}
                              onChange={(e: any) => setSettingsForm({ ...settingsForm, prova_inicio: e.target.value })}
                            />
                            <Input 
                              label="Data da Prova" 
                              type="date" 
                              min={settingsForm.prova_inicio}
                              value={settingsForm.prova_data || ''}
                              onChange={(e: any) => setSettingsForm({ ...settingsForm, prova_data: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 mt-2 pt-4 border-t border-gray-50 dark:border-white/[0.06]">
                          {isEditing['settings_exam'] ? (
                            <>
                              <button 
                                onClick={() => {
                                  const newData = { ...settingsForm, prova_inicio: '', prova_data: '' };
                                  setSettingsForm(newData);
                                  handleSaveSettings(newData);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all"
                              >
                                <Trash2 size={14} /> Excluir
                              </button>
                              <button 
                                onClick={() => {
                                  handleSaveSettings(settingsForm);
                                  toggleEdit('settings_exam');
                                }}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all"
                              >
                                <Save size={14} /> Salvar
                              </button>
                            </>
                          ) : (
                            <>
                              <button 
                                disabled
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 rounded-lg cursor-not-allowed opacity-50"
                              >
                                <Save size={14} /> Salvo
                              </button>
                              <button 
                                onClick={() => toggleEdit('settings_exam')}
                                className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200 dark:shadow-none"
                              >
                                <Edit3 size={14} /> Editar
                              </button>
                            </>
                          )}
                        </div>
                      </Card>
                    </div>
                  )}
                </section>

                {/* Section 4: Grade Configuration for 3rd Period onwards */}
                <section className="mt-8">
                  <div className="flex items-center gap-2 mb-4">
                    <FileText className="text-indigo-600 dark:text-indigo-400" size={20} />
                    <h2 className="text-lg font-bold text-gray-800 dark:text-zinc-100">4. Configuração de Notas (A partir do 3° Período)</h2>
                  </div>
                  <Card title="Critérios de Avaliação e Pontuação (3° Período+)">
                    <div className="space-y-4">
                      <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                        Defina as pontuações máximas e os critérios de notas aplicados a todas as matérias de turmas a partir do 3° período em diante.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input 
                          label="Pontuação Máxima Atividade 1" 
                          type="number"
                          value={gradeConfig3rd.act1_max}
                          onChange={(e: any) => setGradeConfig3rd({ ...gradeConfig3rd, act1_max: e.target.value })}
                        />
                        <Input 
                          label="Pontuação Máxima Atividade 2" 
                          type="number"
                          value={gradeConfig3rd.act2_max}
                          onChange={(e: any) => setGradeConfig3rd({ ...gradeConfig3rd, act2_max: e.target.value })}
                        />
                        <Input 
                          label="Pontuação Máxima Prova / Avaliação" 
                          type="number"
                          value={gradeConfig3rd.exam_max}
                          onChange={(e: any) => setGradeConfig3rd({ ...gradeConfig3rd, exam_max: e.target.value })}
                        />
                        <Input 
                          label="Média Mínima de Aprovação" 
                          type="number"
                          value={gradeConfig3rd.min_passing}
                          onChange={(e: any) => setGradeConfig3rd({ ...gradeConfig3rd, min_passing: e.target.value })}
                        />
                      </div>
                      <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-white/[0.06]">
                        <button
                          type="button"
                          onClick={handleSaveGradeConfig3rd}
                          className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-indigo-100 dark:shadow-none cursor-pointer"
                        >
                          <Save size={15} /> Salvar Configuração de Notas
                        </button>
                      </div>
                    </div>
                  </Card>
                </section>

                {/* Section 5: Server Config Guide */}
                <section className="mt-8">
                  <div className="flex items-center gap-2 mb-4">
                    <Shield className="text-indigo-600 dark:text-indigo-400" size={20} />
                    <h2 className="text-lg font-bold text-gray-800 dark:text-zinc-100">5. Configuração de Variáveis do Servidor</h2>
                  </div>
                  <Card>
                    <div className="space-y-4">
                      <div className="p-4 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 rounded-2xl flex items-start gap-3">
                        <Key className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" size={18} />
                        <div>
                          <h3 className="font-bold text-indigo-900 dark:text-indigo-200 text-sm mb-1">
                            SUPABASE_SERVICE_ROLE_KEY
                          </h3>
                          <p className="text-xs text-indigo-700 dark:text-indigo-300 leading-relaxed">
                            Esta variável de ambiente é necessária no backend para realizar operações administrativas seguras que exigem privilégios elevados (como listar os usuários cadastrados da instância Supabase). Sem ela, a visualização da aba "Usuários" retornará o erro 500.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <h4 className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Guia de Configuração Segura</h4>
                        
                        <div className="bg-gray-50 dark:bg-white/[0.04] p-4 rounded-xl border border-gray-100 dark:border-white/[0.06] space-y-4 text-xs text-gray-600 dark:text-zinc-300">
                          <div>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">Passo 1: Obter a Chave de Serviço no Supabase</span>
                            <p className="leading-relaxed">Acesse o painel do seu projeto no <strong className="text-gray-800 dark:text-zinc-100">Supabase</strong> &gt; Vá em <strong className="text-gray-800 dark:text-zinc-100">Project Settings</strong> (ícone de engrenagem) &gt; <strong className="text-gray-800 dark:text-zinc-100">API</strong> &gt; Copie o valor da chave secreta rotulada como <strong className="text-gray-800 dark:text-zinc-100">service_role</strong> (bypasses Row Level Security). <strong>Atenção:</strong> esta chave é extremamente confidencial e nunca deve ser compartilhada ou exposta no código frontend!</p>
                          </div>
                          
                          <div className="border-t border-gray-200/60 dark:border-white/[0.06] pt-4">
                            <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">Passo 2: Adicionar à Plataforma de Produção (Vercel)</span>
                            <ul className="list-disc list-inside space-y-2 pl-1 leading-relaxed">
                              <li>Abra o painel do seu projeto no site da <strong className="text-gray-800 dark:text-zinc-100">Vercel</strong>.</li>
                              <li>Navegue até a aba <strong className="text-gray-800 dark:text-zinc-100">Settings</strong> (Configurações) &gt; <strong className="text-gray-800 dark:text-zinc-100">Environment Variables</strong> (Variáveis de Ambiente).</li>
                              <li>Adicione uma nova variável de ambiente com o nome exato: <code className="bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded font-mono text-xs font-semibold text-gray-800 dark:text-zinc-200">SUPABASE_SERVICE_ROLE_KEY</code></li>
                              <li>Cole no campo de valor a chave <strong className="font-semibold text-gray-800 dark:text-zinc-100">service_role</strong> copiada no Passo 1.</li>
                              <li>Clique em <strong className="text-gray-800 dark:text-zinc-100">Save</strong> para registrar.</li>
                              <li><strong>Importante:</strong> Após salvar a nova variável, faça um novo Deploy (<strong className="text-gray-800 dark:text-zinc-100">Redeploy</strong>) no painel da Vercel para que as funções do servidor carreguem a nova configuração.</li>
                            </ul>
                          </div>

                          <div className="border-t border-gray-200/60 dark:border-white/[0.06] pt-4">
                            <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">Passo 3: Adicionar ao Ambiente de Desenvolvimento Local</span>
                            <p className="leading-relaxed">Se estiver rodando o projeto em sua máquina localmente, edite ou crie o arquivo <code className="bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded font-mono text-xs font-semibold text-gray-800 dark:text-zinc-200">.env</code> na raiz do projeto e declare a variável:</p>
                            <pre className="mt-2 bg-gray-950 text-indigo-200 p-3 rounded-xl font-mono text-[11px] overflow-x-auto shadow-inner">
                              {"SUPABASE_SERVICE_ROLE_KEY=sua_chave_service_role_aqui"}
                            </pre>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                </section>
              </div>
            </motion.div>
          )}
          {activeTab === 'users' && (
            <motion.div key="users" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Card title="Usuários Cadastrados" icon={Shield}>
                {usersError ? (
                  <div className="space-y-6">
                    <div className="text-center py-6 text-red-500 bg-red-50/50 dark:bg-red-500/10 rounded-2xl border border-red-100 dark:border-red-500/20 p-4">
                      <AlertCircle className="mx-auto h-8 w-8 mb-2" />
                      <p className="font-semibold">Erro ao carregar usuários</p>
                      <p className="text-sm mt-1">{usersError}</p>
                      <p className="text-xs mt-3 text-gray-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                        O backend necessita da variável de ambiente <code className="bg-red-50 dark:bg-red-500/15 px-1 py-0.5 rounded font-mono font-semibold text-red-600 dark:text-red-300">SUPABASE_SERVICE_ROLE_KEY</code> para listar os usuários do Supabase de forma segura.
                      </p>
                    </div>

                    <div className="bg-gray-50 dark:bg-white/[0.04] p-5 rounded-2xl border border-gray-100 dark:border-white/[0.06] space-y-4">
                      <h3 className="font-bold text-gray-800 dark:text-zinc-100 text-sm flex items-center gap-2">
                        <Key className="text-indigo-600 dark:text-indigo-400" size={16} />
                        Como corrigir este erro passo a passo:
                      </h3>
                      
                      <div className="space-y-3 text-xs text-gray-600 dark:text-zinc-300 leading-relaxed">
                        <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-xl border border-gray-100 dark:border-white/[0.06]">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">1. Obtenha a chave correta no Supabase</span>
                          <p>Acesse o painel do seu projeto no <strong>Supabase</strong> &gt; <strong>Project Settings</strong> (ícone de engrenagem) &gt; <strong>API</strong> &gt; Copie o valor da chave <strong>service_role</strong> (ela possui o rótulo "secret").</p>
                          <p className="mt-1.5 text-amber-600 dark:text-amber-400 font-medium">Atenção: NÃO use a chave "anon" (public). Somente a chave "service_role" possui permissão para gerenciar e listar usuários.</p>
                        </div>
                        
                        <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-xl border border-gray-100 dark:border-white/[0.06]">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">2. Configure na Vercel (Produção)</span>
                          <ul className="list-disc list-inside space-y-1 pl-1">
                            <li>Vá no painel da <strong>Vercel</strong> e abra a página do seu projeto.</li>
                            <li>Acesse a aba <strong>Settings</strong> &gt; <strong>Environment Variables</strong>.</li>
                            <li>Adicione uma nova variável chamada <code className="bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded font-mono font-semibold text-gray-800 dark:text-zinc-200">SUPABASE_SERVICE_ROLE_KEY</code></li>
                            <li>Cole a chave de serviço que você copiou do Supabase.</li>
                            <li><strong>Crucial:</strong> Após salvar a variável, você precisa fazer um novo Deploy (Redeploy) no painel da Vercel para que as alterações entrem em vigor.</li>
                          </ul>
                        </div>

                        <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-xl border border-gray-100 dark:border-white/[0.06]">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">3. Configuração Local (Desenvolvimento)</span>
                          <p>Caso esteja executando o projeto localmente em seu computador, crie/edite o arquivo <code className="bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded font-mono font-semibold text-gray-800 dark:text-zinc-200">.env</code> na raiz do projeto e insira a linha:</p>
                          <pre className="mt-1.5 bg-gray-950 text-indigo-200 p-2.5 rounded-lg font-mono text-[10px] overflow-x-auto">
                            {"SUPABASE_SERVICE_ROLE_KEY=sua_chave_service_role_aqui"}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : usersList.length === 0 ? (
                  <div className="text-center py-8 text-gray-500 dark:text-zinc-400">
                    <p>Nenhum usuário encontrado.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-zinc-400 font-bold uppercase text-xs">
                        <tr>
                          <th className="px-4 py-3 rounded-tl-xl">Email</th>
                          <th className="px-4 py-3">Criado em</th>
                          <th className="px-4 py-3 rounded-tr-xl">Último Acesso</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
                        {usersList.map((u: any) => (
                          <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors tabular-nums">
                            <td className="px-4 py-3 font-medium text-gray-900 dark:text-zinc-100">{u.email}</td>
                            <td className="px-4 py-3 text-gray-500 dark:text-zinc-400">{new Date(u.created_at).toLocaleDateString()}</td>
                            <td className="px-4 py-3 text-gray-500 dark:text-zinc-400">
                              {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString() : 'Nunca'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </motion.div>
          )}
          </>
          )}

          {/* --- Financial Module Tabs --- */}
          {activeModule === 'financial' && (
            <FinancialHeader
              title={
                activeTab === 'fin_dashboard' ? 'Dashboard Financeiro' :
                activeTab === 'fin_extract' ? 'Extrato de Movimentações' :
                activeTab === 'fin_credit' ? 'Gestão de Cartões de Crédito' :
                activeTab === 'fin_transactions' ? 'Lançamentos Financeiros' :
                activeTab === 'fin_fixed_bills' ? 'Contas Fixas & Recorrentes' : 'Configurações do Financeiro'
              }
              subtitle={
                activeTab === 'fin_dashboard' ? 'Visão consolidada de receitas, despesas, saldos e faturas' :
                activeTab === 'fin_extract' ? 'Histórico analítico de transações com filtros combinados' :
                activeTab === 'fin_credit' ? 'Controle de fechamento, vencimentos, faturas e parcelamentos' :
                activeTab === 'fin_transactions' ? 'Registro de receitas, despesas, parcelamentos e divisões' :
                activeTab === 'fin_fixed_bills' ? 'Acompanhamento mensal de contas fixas e concessionárias' : 'Gerenciamento de categorias, contas, cartões e responsáveis'
              }
              icon={
                activeTab === 'fin_dashboard' ? LayoutDashboard :
                activeTab === 'fin_extract' ? Search :
                activeTab === 'fin_credit' ? CreditCard :
                activeTab === 'fin_transactions' ? ArrowRightLeft :
                activeTab === 'fin_fixed_bills' ? History : Settings
              }
              rightContent={
                <>
                  {['fin_dashboard', 'fin_extract', 'fin_credit'].includes(activeTab) && (
                    <div className="flex items-center gap-2 bg-gray-50 dark:bg-zinc-900 p-1 rounded-xl border border-gray-200 dark:border-white/[0.08]">
                      <div className="flex items-center gap-1.5 pl-2 text-gray-400 dark:text-zinc-500">
                        <Calendar size={14} />
                      </div>
                      <select 
                        className="bg-transparent border-0 py-1.5 pr-2 pl-1 text-xs md:text-sm font-bold text-gray-700 dark:text-zinc-200 focus:outline-none cursor-pointer"
                        value={finFilter.month}
                        onChange={(e) => setFinFilter({ ...finFilter, month: Number(e.target.value) })}
                      >
                        {['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'].map((m, i) => (
                          <option key={i} value={i}>{m}</option>
                        ))}
                      </select>
                      <span className="text-gray-300 dark:text-zinc-600">/</span>
                      <select 
                        className="bg-transparent border-0 py-1.5 pr-2 pl-1 text-xs md:text-sm font-bold text-gray-700 dark:text-zinc-200 focus:outline-none cursor-pointer"
                        value={finFilter.year}
                        onChange={(e) => setFinFilter({ ...finFilter, year: Number(e.target.value) })}
                      >
                        {[2024, 2025, 2026, 2027].map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {activeTab === 'fin_dashboard' && (
                    <button
                      onClick={exportFinancialDashboardPDF}
                      className="flex items-center gap-1.5 px-3 md:px-4 py-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-500/20 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors text-xs font-bold shadow-sm"
                      title="Exportar Relatório PDF"
                    >
                      <Download size={15} />
                      <span className="hidden sm:inline">Exportar PDF</span>
                    </button>
                  )}

                  {(activeTab === 'fin_dashboard' || activeTab === 'fin_extract') && (
                    <button
                      onClick={() => {
                        setEditingFinTransaction(null);
                        setEditingPurchaseGroup(null);
                        setFinTransactionForm(createEmptyFinTxForm());
                        setActiveTab('fin_transactions');
                      }}
                      className="flex items-center gap-1.5 px-3 md:px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors text-xs font-bold shadow-sm shadow-emerald-200 dark:shadow-none"
                    >
                      <Plus size={15} />
                      <span className="hidden sm:inline">Novo Lançamento</span>
                    </button>
                  )}

                  {activeTab === 'fin_transactions' && (
                    <button
                      onClick={() => setActiveTab('fin_extract')}
                      className="flex items-center gap-1.5 px-3 md:px-4 py-2 bg-gray-100 dark:bg-white/[0.08] text-gray-700 dark:text-zinc-200 rounded-xl hover:bg-gray-200 dark:hover:bg-white/[0.14] transition-colors text-xs font-bold"
                    >
                      <Search size={15} />
                      <span>Ver Extrato</span>
                    </button>
                  )}
                </>
              }
            />
          )}

          {activeTab === 'fin_fixed_bills' && (
            <motion.div key="fin_fixed_bills" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Suspense fallback={<div className="flex justify-center p-12"><div className="w-8 h-8 rounded-full border-4 border-indigo-200 border-t-indigo-600 animate-spin"></div></div>}>
                <FixedBillsManager supabase={supabaseClient} />
              </Suspense>
            </motion.div>
          )}

          {activeTab === 'fin_dashboard' && (
            <motion.div key="fin_dashboard" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              {/* 4 Standard Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <FinancialMetricCard
                  title="Receitas (Mês)"
                  value={activeFinDashboard.month_income || 0}
                  icon={TrendingUp}
                  variant="emerald"
                  subtitle={`Confirmado: R$ ${(activeFinDashboard.month_income_paid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Pend: R$ ${(activeFinDashboard.month_income_pending || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                />

                <FinancialMetricCard
                  title="Despesas (Mês)"
                  value={activeFinDashboard.month_expense || 0}
                  icon={TrendingDown}
                  variant="red"
                  subtitle={`Pago: R$ ${(activeFinDashboard.month_expense_paid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Pend: R$ ${(activeFinDashboard.month_expense_pending || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                />

                <FinancialMetricCard
                  title="Saldo Final Previsto"
                  value={activeFinDashboard.total_balance || 0}
                  icon={Wallet}
                  variant={(activeFinDashboard.total_balance || 0) < 0 ? 'red' : 'indigo'}
                  subtitle={`Em conta: R$ ${(activeFinDashboard.cash_balance || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Ant: R$ ${(activeFinDashboard.previous_balance || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                />

                <FinancialMetricCard
                  title="Faturas de Cartão"
                  value={activeFinDashboard.credit_card_total || 0}
                  icon={CreditCard}
                  variant="amber"
                  subtitle={`Pago: R$ ${(activeFinDashboard.credit_card_paid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Pend: R$ ${(activeFinDashboard.credit_card_pending || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                  onClick={() => setActiveTab('fin_credit')}
                />
              </div>

              {/* Alerts */}
              {(activeFinDashboard.month_expense > activeFinDashboard.month_income) && (
                <div className="mb-6 bg-red-50/80 dark:bg-red-500/15 border border-red-200/80 dark:border-red-500/25 p-4 rounded-2xl flex items-center gap-3 text-red-800 dark:text-red-200 text-sm shadow-sm">
                  <div className="p-2 bg-red-100 dark:bg-red-500/20 rounded-xl shrink-0">
                    <AlertTriangle size={18} className="text-red-600 dark:text-red-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-red-900 dark:text-red-200 text-sm">Atenção ao Déficit Mensal</p>
                    <p className="text-xs text-red-700 dark:text-red-300">
                      As despesas da competência superam as receitas em R$ {(activeFinDashboard.month_expense - activeFinDashboard.month_income).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.
                    </p>
                  </div>
                </div>
              )}

              {/* Expenses Chart in Dashboard (Unified Competence & Non-Transfer) */}
              {(() => {
                const chartData = activeFinDashboard.expenses_by_category || [];
                const COLORS = ['#4f46e5', '#ec4899', '#f59e0b', '#10b981', '#6366f1', '#8b5cf6', '#ef4444', '#14b8a6'];

                if (chartData.length === 0) return null;

                const totalExp = chartData.reduce((sum: number, item: any) => sum + Number(item.value || 0), 0);

                return (
                  <div className="bg-white dark:bg-[#1c1c1e] p-5 md:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-white/[0.08] mb-6" id="expenses-pie-chart-container">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                      <div className="flex items-center gap-2">
                        <PieChart size={18} className="text-indigo-600 dark:text-indigo-400" />
                        <h3 className="text-sm sm:text-base font-bold text-gray-800 dark:text-zinc-100 tracking-tight">Distribuição das Despesas por Categoria</h3>
                      </div>
                      <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider tabular-nums">
                        Total: R$ {totalExp.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
                      <div className="lg:col-span-5 h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <RechartsPieChart>
                            <Pie
                              data={chartData}
                              cx="50%"
                              cy="50%"
                              innerRadius={56}
                              outerRadius={80}
                              paddingAngle={4}
                              dataKey="value"
                            >
                              {chartData.map((_entry: any, index: number) => (
                                <Cell key={`cell-dash-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip 
                              contentStyle={{ borderRadius: '12px', border: 'none', backgroundColor: '#18181b', color: '#f4f4f5', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)' }}
                              itemStyle={{ color: '#f4f4f5' }}
                              formatter={(value: number) => [`R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 'Valor']}
                            />
                          </RechartsPieChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto max-h-56 pr-1">
                        {chartData.map((entry: any, index: number) => {
                          const pct = totalExp > 0 ? ((entry.value / totalExp) * 100).toFixed(0) : '0';
                          return (
                            <div key={index} className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.04] border border-gray-100 dark:border-white/[0.06] text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                                <span className="text-gray-700 dark:text-zinc-300 font-medium truncate">{entry.name}</span>
                              </div>
                              <div className="text-right shrink-0 ml-2 tabular-nums">
                                <span className="font-bold text-gray-900 dark:text-zinc-100 block">R$ {entry.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-semibold">{pct}%</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
              
              {/* Accounts Summary & Responsibility */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card title="Saldos das Contas e Cartões" icon={CreditCard}>
                  <div className="space-y-3">
                    {activeFinDashboard.accounts_summary && activeFinDashboard.accounts_summary.length > 0 ? (
                      activeFinDashboard.accounts_summary.map((acc: any, index: number) => {
                        const isCard = acc.type === 'credito';
                        return (
                          <div 
                            key={index} 
                            onClick={() => setSelectedAccountForDetails(acc)}
                            className="flex justify-between items-center p-3.5 bg-gray-50/70 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06] cursor-pointer hover:bg-gray-100 dark:hover:bg-white/[0.08] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-xl bg-white dark:bg-zinc-800 shadow-sm border border-gray-100 dark:border-white/[0.08] flex items-center justify-center text-gray-500 dark:text-zinc-300 shrink-0">
                                {acc.type === 'dinheiro' ? <Banknote size={16} /> : <CreditCard size={16} />}
                              </div>
                              <div className="min-w-0">
                                <span className="font-bold text-gray-800 dark:text-zinc-100 text-sm block truncate">{acc.name}</span>
                                <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-bold uppercase tracking-wider block">
                                  {isCard
                                    ? acc.credit_limit > 0
                                      ? `Crédito • Disp: R$ ${Number(acc.credit_available ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} / Lim: R$ ${Number(acc.credit_limit).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                      : acc.due_on_purchase
                                      ? 'Cartão de Crédito • Vence na data da compra'
                                      : `Cartão de Crédito • Vence: ${formatDateString(acc.invoice_due_date)}`
                                    : `${acc.type} • Previsto: R$ ${Number(acc.projected_balance ?? acc.balance).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                                </span>
                              </div>
                            </div>
                            <div className="text-right shrink-0 ml-2 tabular-nums">
                              {isCard ? (
                                <>
                                  <span className={cn("font-bold text-sm block", acc.invoice_pending > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400")}>
                                    Fatura: R$ {Number(acc.invoice_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                  <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-semibold">
                                    Pend: R$ {Number(acc.invoice_pending || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                </>
                              ) : (
                                <span className={cn("font-bold text-sm", acc.balance < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400")}>
                                  R$ {Number(acc.balance).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-8 text-gray-400 dark:text-zinc-500">
                        <CreditCard size={32} className="mx-auto mb-2 opacity-20" />
                        <p className="text-sm">Nenhuma conta cadastrada.</p>
                      </div>
                    )}
                  </div>
                </Card>

                <Card title="Responsabilidade (Mês)" icon={Users}>
                  <div className="space-y-3">
                    {activeFinDashboard.responsibility_details && activeFinDashboard.responsibility_details.length > 0 ? (
                      activeFinDashboard.responsibility_details.map((item: any) => {
                        const accountBreakdown = item.by_account ? Object.values(item.by_account) as any[] : [];
                        return (
                          <div key={item.name} className="p-3.5 bg-indigo-50/30 dark:bg-indigo-500/10 rounded-xl border border-indigo-100/50 dark:border-indigo-500/20 space-y-2">
                            <div className="flex justify-between items-center">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center text-indigo-700 dark:text-indigo-300 font-bold text-xs shrink-0">
                                  {item.name.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <span className="font-bold text-gray-800 dark:text-zinc-100 text-sm truncate block">{item.name}</span>
                                  <span className="text-[10px] text-gray-500 dark:text-zinc-400 font-medium tabular-nums">
                                    Total: R$ {Number(item.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Pago: R$ {Number(item.paid).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                </div>
                              </div>
                              <span className={cn("font-bold text-sm shrink-0 ml-2 tabular-nums", item.pending > 0 ? "text-indigo-600 dark:text-indigo-400" : "text-emerald-600 dark:text-emerald-400")}>
                                {item.pending > 0
                                  ? `Pend: R$ ${Number(item.pending).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                  : 'Quitado'}
                              </span>
                            </div>
                            {accountBreakdown.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pl-11">
                                {accountBreakdown.map((ba: any, bIdx: number) => (
                                  <span
                                    key={bIdx}
                                    className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-zinc-900/70 border border-indigo-100/80 dark:border-white/[0.08] text-[10px] font-semibold text-gray-600 dark:text-zinc-300 tabular-nums"
                                  >
                                    {ba.account_name}: R$ {Number(ba.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-8 text-gray-400 dark:text-zinc-500">
                        <Users size={32} className="mx-auto mb-2 opacity-20" />
                        <p className="text-sm">Nenhuma divisão registrada para este mês.</p>
                      </div>
                    )}
                  </div>
                </Card>
              </div>

              {((activeFinDashboard.payment_method_summary && activeFinDashboard.payment_method_summary.length > 0) ||
                (activeFinDashboard.card_responsibility_matrix && activeFinDashboard.card_responsibility_matrix.length > 0)) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                  <Card title="Por Forma de Pagamento (Mês)" icon={Wallet}>
                    <div className="space-y-2.5">
                      {activeFinDashboard.payment_method_summary && activeFinDashboard.payment_method_summary.length > 0 ? (
                        activeFinDashboard.payment_method_summary.map((pm: any) => (
                          <div key={pm.method} className="flex items-center justify-between p-3 bg-gray-50/70 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06] tabular-nums">
                            <div>
                              <span className="font-bold text-xs text-gray-800 dark:text-zinc-100 block">{pm.label}</span>
                              <span className="text-[10px] text-gray-500 dark:text-zinc-400">
                                Pago: R$ {Number(pm.paid).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Pend: R$ {Number(pm.pending).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                            <span className="font-bold text-sm text-gray-900 dark:text-zinc-100">
                              R$ {Number(pm.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-gray-400 dark:text-zinc-500 text-center py-4">Sem movimentações no mês.</p>
                      )}
                    </div>
                  </Card>

                  <Card title="Cartões × Responsáveis (Mês)" icon={CreditCard}>
                    <div className="space-y-3">
                      {activeFinDashboard.card_responsibility_matrix && activeFinDashboard.card_responsibility_matrix.length > 0 ? (
                        activeFinDashboard.card_responsibility_matrix.map((cm: any) => {
                          const entries = Object.entries(cm.by_responsible || {}) as Array<[string, any]>;
                          return (
                            <div key={cm.account_id} className="p-3.5 bg-gray-50/70 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06] space-y-2 tabular-nums">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs text-gray-800 dark:text-zinc-100">{cm.account_name}</span>
                                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                  Fatura: R$ {Number(cm.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                              {entries.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {entries.map(([person, pData]) => (
                                    <span
                                      key={person}
                                      className="px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-white/[0.08] text-[10px] font-semibold text-gray-700 dark:text-zinc-200"
                                    >
                                      {person}: R$ {Number(pData.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                      {pData.pending > 0 ? ` (Pend R$ ${Number(pData.pending).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})` : ' ✓'}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[10px] text-gray-400 dark:text-zinc-500">Sem divisão por responsável neste cartão.</p>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-gray-400 dark:text-zinc-500 text-center py-4">Nenhuma fatura de cartão neste mês.</p>
                      )}
                    </div>
                  </Card>
                </div>
              )}

              {/* Modal for Account Details */}
              {selectedAccountForDetails && (
                <div className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedAccountForDetails(null)}>
                  <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl shadow-xl border border-transparent dark:border-white/[0.08] w-full max-w-md max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                    <div className="p-6 border-b border-gray-100 dark:border-white/[0.06] flex justify-between items-center">
                      <div>
                        <h3 className="text-xl font-bold text-gray-900 dark:text-zinc-100">
                          {selectedAccountForDetails.name}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">Adesão / Responsabilidade no Mês</p>
                      </div>
                      <button onClick={() => setSelectedAccountForDetails(null)} className="p-2 text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-white/[0.06] rounded-full transition-colors">
                        <X size={24} />
                      </button>
                    </div>
                    <div className="p-6 overflow-y-auto">
                      {selectedAccountForDetails.responsibles && Object.keys(selectedAccountForDetails.responsibles).length > 0 ? (
                        <div className="space-y-3">
                          {Object.entries(selectedAccountForDetails.responsibles).map(([name, amount]: [string, any]) => (
                            <div key={name} className="flex justify-between items-center p-4 bg-gray-50 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06]">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-300 font-bold text-xs">
                                  {name.charAt(0).toUpperCase()}
                                </div>
                                <span className="font-bold text-gray-700 dark:text-zinc-200">{name}</span>
                              </div>
                              <span className="font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                                R$ {Number(amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8 text-gray-500 dark:text-zinc-400">
                          Nenhuma responsabilidade registrada para esta conta neste mês.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}



          {activeTab === 'fin_extract' && (
            <motion.div key="fin_extract" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              {/* Standardized Filters */}
              <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-white/[0.08] mb-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <Filter size={18} className="text-indigo-600 dark:text-indigo-400" />
                    <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100">Filtros de Movimentação</h3>
                  </div>
                  <button 
                    onClick={() => setFinExtractFilter({
                      type: 'all',
                      category_id: 'all',
                      account_id: 'all',
                      status: 'all',
                      responsible: 'all',
                      search: '',
                      showAllMonths: false,
                      sortBy: 'date'
                    })}
                    className="text-xs font-bold text-gray-400 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 px-3 py-1.5 rounded-xl transition-all"
                  >
                    Limpar Filtros
                  </button>
                </div>
                
                {/* Row 1: Primary Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Tipo</label>
                    <select 
                      className="w-full h-10 px-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold text-gray-700 dark:text-zinc-200 cursor-pointer"
                      value={finExtractFilter.type}
                      onChange={(e) => setFinExtractFilter({ ...finExtractFilter, type: e.target.value })}
                    >
                      <option value="all">Todos os Tipos</option>
                      <option value="receita">Receitas (+)</option>
                      <option value="despesa">Despesas (-)</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Status</label>
                    <select 
                      className="w-full h-10 px-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold text-gray-700 dark:text-zinc-200 cursor-pointer"
                      value={finExtractFilter.status}
                      onChange={(e) => setFinExtractFilter({ ...finExtractFilter, status: e.target.value })}
                    >
                      <option value="all">Todos os Status</option>
                      <option value="pago">Pago / Recebido</option>
                      <option value="pendente">Pendente</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Ordenação</label>
                    <select 
                      className="w-full h-10 px-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold text-gray-700 dark:text-zinc-200 cursor-pointer"
                      value={finExtractFilter.sortBy}
                      onChange={(e) => setFinExtractFilter({ ...finExtractFilter, sortBy: e.target.value })}
                    >
                      <option value="date">Data (Mais Recente)</option>
                      <option value="id">Ordem de Lançamento</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Período</label>
                    <label className="flex items-center gap-2 h-10 px-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl cursor-pointer hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors">
                      <input 
                        type="checkbox" 
                        checked={finExtractFilter.showAllMonths}
                        onChange={(e) => setFinExtractFilter({ ...finExtractFilter, showAllMonths: e.target.checked })}
                        className="w-4 h-4 text-indigo-600 rounded border-gray-300 dark:border-zinc-600 focus:ring-indigo-500"
                      />
                      <span className="text-xs font-bold text-gray-700 dark:text-zinc-200 truncate">Ver Todos os Meses</span>
                    </label>
                  </div>
                </div>

                {/* Row 2: Secondary Refinements */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Categoria</label>
                    <select 
                      className="w-full h-10 px-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold text-gray-700 dark:text-zinc-200 cursor-pointer"
                      value={finExtractFilter.category_id}
                      onChange={(e) => setFinExtractFilter({ ...finExtractFilter, category_id: e.target.value })}
                    >
                      <option value="all">Todas as Categorias</option>
                      {finCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Conta / Cartão</label>
                    <select 
                      className="w-full h-10 px-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold text-gray-700 dark:text-zinc-200 cursor-pointer"
                      value={finExtractFilter.account_id}
                      onChange={(e) => setFinExtractFilter({ ...finExtractFilter, account_id: e.target.value })}
                    >
                      <option value="all">Todas as Contas</option>
                      {finAccounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Responsável</label>
                    <select 
                      className="w-full h-10 px-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold text-gray-700 dark:text-zinc-200 cursor-pointer"
                      value={finExtractFilter.responsible}
                      onChange={(e) => setFinExtractFilter({ ...finExtractFilter, responsible: e.target.value })}
                    >
                      <option value="all">Todos os Responsáveis</option>
                      {finResponsibles.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-1">Busca</label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500" size={15} />
                      <input 
                        type="text"
                        placeholder="Buscar por descrição..."
                        className="w-full h-10 pl-9 pr-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-medium text-gray-700 dark:text-zinc-200 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                        value={finExtractFilter.search}
                        onChange={(e) => setFinExtractFilter({ ...finExtractFilter, search: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Extract Filtered Data + Chart & List */}
              {(() => {
                const respFilter = finExtractFilter.responsible !== 'all' ? finExtractFilter.responsible.toLowerCase() : null;

                const filteredTransactions = finTransactions
                  .filter(t => {
                    // Composite children are aggregated inside their principal composite purchase row (zero duplication)
                    if (isCompositeChildTransaction(t)) return false;

                    const isComposite = isCompositeParentTransaction(t);
                    const group = isComposite ? purchaseGroupSummaryMap.get(Number(t.id)) : undefined;
                    const account = finAccounts.find(a => a.id === t.account_id);

                    if (!finExtractFilter.showAllMonths) {
                      if (isComposite && group && finExtractFilter.account_id !== 'all') {
                        const hasMatchingMonthChild = group.siblings.some((sib) => {
                          if (sib.account_id?.toString() !== finExtractFilter.account_id) return false;
                          const sibAcc = finAccounts.find((a) => a.id === sib.account_id);
                          return doesTransactionBelongToCompetence(sib, sibAcc, finFilter.year, finFilter.month);
                        });
                        if (!hasMatchingMonthChild) return false;
                      } else if (!doesTransactionBelongToCompetence(t, account, finFilter.year, finFilter.month)) {
                        return false;
                      }
                    }

                    if (finExtractFilter.type !== 'all' && t.type !== finExtractFilter.type) return false;
                    if (finExtractFilter.category_id !== 'all' && t.category_id?.toString() !== finExtractFilter.category_id) return false;

                    if (finExtractFilter.account_id !== 'all') {
                      if (isComposite && group) {
                        const hasAcc = group.paymentParts.some((p) => p.account_id?.toString() === finExtractFilter.account_id) ||
                          group.siblings.some((s) => s.account_id?.toString() === finExtractFilter.account_id);
                        if (!hasAcc) return false;
                      } else if (t.account_id?.toString() !== finExtractFilter.account_id) {
                        return false;
                      }
                    }

                    const parsedSplits = parseSplitsSafe(t.splits);
                    const matchedSplit = respFilter
                      ? parsedSplits.find(s => s.name.toLowerCase() === respFilter)
                      : undefined;
                    if (respFilter && !matchedSplit) return false;

                    if (finExtractFilter.status !== 'all') {
                      const effectiveStatus = matchedSplit
                        ? (t.status === 'pago' ? 'pago' : (matchedSplit.status || 'pendente'))
                        : isComposite && group
                        ? (group.consolidatedStatus === 'quitada' ? 'pago' : 'pendente')
                        : t.status;
                      if (effectiveStatus !== finExtractFilter.status) return false;
                    }
                    if (finExtractFilter.search && !t.description.toLowerCase().includes(finExtractFilter.search.toLowerCase())) return false;
                    return true;
                  })
                  .sort((a, b) => {
                    if (finExtractFilter.sortBy === 'id') {
                      return b.id - a.id;
                    }
                    return (b.due_date || b.date).localeCompare(a.due_date || a.date);
                  });

                const nonNeutralTxs = filteredTransactions.filter(t => {
                  const catName = finCategories.find(c => c.id === t.category_id)?.name || '';
                  return !isTransferTransaction(t, catName) && !isInvoicePaymentTransaction(t, catName);
                });

                const getEffectiveExtractAmount = (t: FinancialTransaction) => {
                  const isComp = isCompositeParentTransaction(t);
                  const group = isComp ? purchaseGroupSummaryMap.get(Number(t.id)) : undefined;
                  if (respFilter && isComp && group && finExtractFilter.account_id !== 'all') {
                    const matchingSibs = group.siblings.filter((sib) => {
                      if (sib.account_id?.toString() !== finExtractFilter.account_id) return false;
                      if (!finExtractFilter.showAllMonths) {
                        const sibAcc = finAccounts.find((a) => a.id === sib.account_id);
                        return doesTransactionBelongToCompetence(sib, sibAcc, finFilter.year, finFilter.month);
                      }
                      return true;
                    });
                    return round2(
                      matchingSibs.reduce((s, sib) => {
                        const sibSp = parseSplitsSafe(sib.splits).find((sp) => sp.name.toLowerCase() === respFilter);
                        return s + Number(sibSp?.amount || 0);
                      }, 0)
                    );
                  }
                  if (respFilter) {
                    const sp = parseSplitsSafe(t.splits).find(s => s.name.toLowerCase() === respFilter);
                    return Number(sp?.amount || 0);
                  }
                  if (isComp && finExtractFilter.account_id !== 'all') {
                    if (group) {
                      const matchingSibs = group.siblings.filter((sib) => {
                        if (sib.account_id?.toString() !== finExtractFilter.account_id) return false;
                        if (!finExtractFilter.showAllMonths) {
                          const sibAcc = finAccounts.find((a) => a.id === sib.account_id);
                          return doesTransactionBelongToCompetence(sib, sibAcc, finFilter.year, finFilter.month);
                        }
                        return true;
                      });
                      return round2(matchingSibs.reduce((s, c) => s + Number(c.amount || 0), 0));
                    }
                  }
                  return Number(t.amount || 0);
                };

                const expensesByCategory = nonNeutralTxs
                  .filter(t => t.type === 'despesa')
                  .reduce((acc, t) => {
                    const categoryName = finCategories.find(c => c.id === t.category_id)?.name || 'Sem Categoria';
                    acc[categoryName] = round2((acc[categoryName] || 0) + getEffectiveExtractAmount(t));
                    return acc;
                  }, {} as Record<string, number>);

                const chartData = Object.entries(expensesByCategory)
                  .map(([name, value]) => ({ name, value: Number(value) }))
                  .sort((a, b) => b.value - a.value);

                const COLORS = ['#4f46e5', '#ec4899', '#f59e0b', '#10b981', '#6366f1', '#8b5cf6', '#ef4444', '#14b8a6'];

                const totalIncome = round2(nonNeutralTxs.filter(t => t.type === 'receita').reduce((sum, t) => sum + getEffectiveExtractAmount(t), 0));
                const totalExpense = round2(nonNeutralTxs.filter(t => t.type === 'despesa').reduce((sum, t) => sum + getEffectiveExtractAmount(t), 0));
                const totalExpensePaid = round2(nonNeutralTxs.filter(t => t.type === 'despesa').reduce((sum, t) => {
                  const isComp = isCompositeParentTransaction(t);
                  const group = isComp ? purchaseGroupSummaryMap.get(Number(t.id)) : undefined;
                  if (respFilter && isComp && group && finExtractFilter.account_id !== 'all') {
                    const matchingSibs = group.siblings.filter((sib) => {
                      if (sib.account_id?.toString() !== finExtractFilter.account_id) return false;
                      if (!finExtractFilter.showAllMonths) {
                        const sibAcc = finAccounts.find((a) => a.id === sib.account_id);
                        return doesTransactionBelongToCompetence(sib, sibAcc, finFilter.year, finFilter.month);
                      }
                      return true;
                    });
                    return sum + round2(
                      matchingSibs.reduce((s, sib) => {
                        const sibSp = parseSplitsSafe(sib.splits).find((sp) => sp.name.toLowerCase() === respFilter);
                        const isPaid = sib.status === 'pago' || sibSp?.status === 'pago';
                        return s + (isPaid ? Number(sibSp?.amount || 0) : 0);
                      }, 0)
                    );
                  }
                  if (respFilter) {
                    const sp = parseSplitsSafe(t.splits).find(s => s.name.toLowerCase() === respFilter);
                    const isSpPaid = t.status === 'pago' || sp?.status === 'pago';
                    return sum + (isSpPaid ? Number(sp?.amount || 0) : 0);
                  }
                  if (isComp && group) {
                    if (finExtractFilter.account_id !== 'all') {
                      const matchingSibs = group.siblings.filter((sib) => {
                        if (sib.account_id?.toString() !== finExtractFilter.account_id) return false;
                        if (!finExtractFilter.showAllMonths) {
                          const sibAcc = finAccounts.find((a) => a.id === sib.account_id);
                          return doesTransactionBelongToCompetence(sib, sibAcc, finFilter.year, finFilter.month);
                        }
                        return true;
                      });
                      return sum + round2(matchingSibs.reduce((s, c) => s + (c.status === 'pago' ? Number(c.amount || 0) : 0), 0));
                    }
                    return sum + group.paidAmount;
                  }
                  return sum + getTransactionPaidAndPending(t).paid;
                }, 0));
                const totalExpensePending = round2(Math.max(0, totalExpense - totalExpensePaid));

                return (
                  <>
                    {chartData.length > 0 && (
                      <div className="bg-white dark:bg-[#1c1c1e] p-5 md:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-white/[0.08] mb-6">
                        <div className="flex items-center gap-2 mb-5">
                          <PieChart size={18} className="text-indigo-600 dark:text-indigo-400" />
                          <h3 className="text-sm sm:text-base font-bold text-gray-800 dark:text-zinc-100 tracking-tight">Despesas por Categoria (Filtradas)</h3>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
                          <div className="lg:col-span-5 h-60 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <RechartsPieChart>
                                <Pie
                                  data={chartData}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={56}
                                  outerRadius={80}
                                  paddingAngle={4}
                                  dataKey="value"
                                >
                                  {chartData.map((_entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip 
                                  contentStyle={{ borderRadius: '12px', border: 'none', backgroundColor: '#18181b', color: '#f4f4f5', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)' }}
                                  itemStyle={{ color: '#f4f4f5' }}
                                  formatter={(value: number) => [`R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 'Valor']}
                                />
                              </RechartsPieChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto max-h-56 pr-1">
                            {chartData.map((entry, index) => (
                              <div key={index} className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.04] border border-gray-100 dark:border-white/[0.06] text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                                  <span className="text-gray-700 dark:text-zinc-300 font-medium truncate">{entry.name}</span>
                                </div>
                                <span className="font-bold text-gray-900 dark:text-zinc-100 shrink-0 ml-2 tabular-nums">
                                  R$ {entry.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-4">
                      {/* Header List Summary */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                        <span className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider tabular-nums">
                          {filteredTransactions.length} {filteredTransactions.length === 1 ? 'Lançamento Encontrado' : 'Lançamentos Encontrados'}
                          {respFilter ? ` • Parte de ${finExtractFilter.responsible}` : ''}
                        </span>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400">+ R$ {totalIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          <span className="text-red-600 dark:text-red-400">- R$ {totalExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          {totalExpense > 0 && (
                            <span className="text-gray-500 dark:text-zinc-400 font-semibold">
                              (Pago: R$ {totalExpensePaid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Pend: R$ {totalExpensePending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})
                            </span>
                          )}
                          <span className={cn(totalIncome - totalExpense >= 0 ? "text-indigo-600 dark:text-indigo-400" : "text-amber-600 dark:text-amber-400")}>
                            Saldo: R$ {(totalIncome - totalExpense).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>

                      {filteredTransactions.length === 0 ? (
                        <div className="bg-white dark:bg-[#1c1c1e] p-12 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm text-center">
                          <div className="w-12 h-12 rounded-full bg-gray-50 dark:bg-white/[0.06] flex items-center justify-center mx-auto mb-3 text-gray-400 dark:text-zinc-500">
                            <Search size={24} />
                          </div>
                          <h4 className="font-bold text-gray-800 dark:text-zinc-100 text-base mb-1">Nenhum lançamento encontrado</h4>
                          <p className="text-xs text-gray-500 dark:text-zinc-400 max-w-sm mx-auto mb-4">
                            Não foram encontrados registros para os filtros selecionados ou no período consultado.
                          </p>
                          <button
                            onClick={() => {
                              setEditingFinTransaction(null);
                              setEditingPurchaseGroup(null);
                              setFinTransactionForm(createEmptyFinTxForm());
                              setActiveTab('fin_transactions');
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                          >
                            <Plus size={16} />
                            Cadastrar Novo Lançamento
                          </button>
                        </div>
                      ) : (
                        filteredTransactions.map(t => {
                          const isExpanded = expandedTransactions.has(t.id);
                          const isDetailsOpen = expandedPurchaseDetails.has(t.id);
                          const isLongDescription = t.description.length > 40;
                          const displayDescription = isExpanded || !isLongDescription ? t.description : `${t.description.substring(0, 40)}...`;
                          const category = finCategories.find(c => c.id === t.category_id);
                          const account = finAccounts.find(a => a.id === t.account_id);
                          const isTransfer = isTransferTransaction(t, category?.name || '');
                          const isInvPay = isInvoicePaymentTransaction(t, category?.name || '');
                          const isComposite = isCompositeParentTransaction(t);
                          const parsedSplits = parseSplitsSafe(t.splits);
                          const matchedRespSplitIdx = respFilter
                            ? parsedSplits.findIndex(s => s.name.toLowerCase() === respFilter)
                            : -1;
                          const matchedRespSplit = matchedRespSplitIdx >= 0 ? parsedSplits[matchedRespSplitIdx] : null;

                          const { paid: txPaid, pending: txPending, isPartiallyPaid } = getTransactionPaidAndPending(t);
                          const groupSummary = isComposite || (t.is_installment && Number(t.total_installments || 1) > 1)
                            ? purchaseGroupSummaryMap.get(Number(t.id))
                            : undefined;

                          const displayValue = matchedRespSplit ? matchedRespSplit.amount : getEffectiveExtractAmount(t);
                          const rowStatus = matchedRespSplit
                            ? (t.status === 'pago' ? 'pago' : (matchedRespSplit.status || 'pendente'))
                            : isComposite && groupSummary
                            ? (groupSummary.consolidatedStatus === 'quitada' ? 'pago' : groupSummary.consolidatedStatus === 'parcial' ? 'parcial' : 'pendente')
                            : (isPartiallyPaid ? 'parcial' : t.status);

                          const compositePaymentSummary = isComposite && groupSummary
                            ? groupSummary.paymentParts
                                .map((p) => {
                                  const accName = finAccounts.find((a) => a.id === Number(p.account_id))?.name || getPaymentMethodLabel(p.payment_method);
                                  return `${getPaymentMethodLabel(p.payment_method)}${p.installments > 1 ? ` ${p.installments}x` : ''} (${accName})`;
                                })
                                .join(' + ')
                            : '';

                          return (
                            <div key={t.id} className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm overflow-hidden group hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-all">
                              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                                  <div className={cn(
                                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 sm:mt-0",
                                    isTransfer ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400" :
                                    t.type === 'receita' ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400"
                                  )}>
                                    {isTransfer ? <ArrowRightLeft size={18} /> : t.type === 'receita' ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h4
                                        onClick={() => groupSummary && togglePurchaseDetails(t.id)}
                                        className={cn("font-bold text-gray-800 dark:text-zinc-100 text-sm truncate max-w-full", groupSummary ? "cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400" : "")}
                                      >
                                        {displayDescription}
                                      </h4>
                                      {isLongDescription && (
                                        <button onClick={() => toggleTransaction(t.id)} className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 shrink-0">
                                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </button>
                                      )}
                                      {isComposite && groupSummary && (
                                        <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 rounded-full shrink-0">
                                          Compra dividida ({groupSummary.paymentParts.length} formas)
                                        </span>
                                      )}
                                      {!isComposite && t.is_installment && (
                                        <span className="text-[10px] font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-full shrink-0">
                                          Parcela {t.installment_number}/{t.total_installments}
                                        </span>
                                      )}
                                      {groupSummary && (
                                        <span
                                          className={cn(
                                            "text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0",
                                            groupSummary.consolidatedStatus === 'quitada'
                                              ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                              : groupSummary.consolidatedStatus === 'parcial'
                                              ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                              : "bg-gray-100 dark:bg-white/[0.08] text-gray-600 dark:text-zinc-300"
                                          )}
                                        >
                                          {groupSummary.consolidatedStatus === 'quitada'
                                            ? 'Compra Quitada'
                                            : groupSummary.consolidatedStatus === 'parcial'
                                            ? `Parcial (${groupSummary.paidCount}/${groupSummary.siblings.length})`
                                            : 'Compra Pendente'}
                                        </span>
                                      )}
                                      {isTransfer && (
                                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 rounded-full shrink-0">
                                          Transferência
                                        </span>
                                      )}
                                      {isInvPay && (
                                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 rounded-full shrink-0">
                                          Pag. Fatura
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-gray-500 dark:text-zinc-400 font-medium mt-0.5 truncate">
                                      {category?.name || 'Sem Categoria'} • {isComposite ? compositePaymentSummary : (account?.name || 'Sem Conta')} • Compra: {formatDateString(t.date)}{!isComposite && t.due_date ? ` • Venc: ${formatDateString(t.due_date)}` : ''}
                                    </p>
                                    {!matchedRespSplit && !isComposite && isPartiallyPaid && (
                                      <p className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5 tabular-nums">
                                        Abatido: R$ {txPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Em aberto: R$ {txPending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                      </p>
                                    )}
                                    {matchedRespSplit && (
                                      <p className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                                        Parte de {matchedRespSplit.name} (Total: R$ {Number(t.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})
                                      </p>
                                    )}
                                    {groupSummary && (
                                      <button
                                        type="button"
                                        onClick={() => togglePurchaseDetails(t.id)}
                                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 cursor-pointer"
                                      >
                                        {isDetailsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                        <span>{isDetailsOpen ? 'Ocultar detalhamento' : 'Ver detalhamento da compra'}</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center shrink-0 border-t sm:border-t-0 border-gray-50 dark:border-white/[0.06] pt-3 sm:pt-0">
                                  <p className={cn("font-bold tracking-tight tabular-nums text-base sm:text-lg", t.type === 'receita' ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
                                    {t.type === 'receita' ? '+' : '-'} R$ {Number(displayValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </p>
                                  <div className="flex items-center justify-end gap-2 sm:mt-1">
                                    {isComposite ? (
                                      <button
                                        type="button"
                                        onClick={() => togglePurchaseDetails(t.id)}
                                        className="cursor-pointer"
                                        title="Clique para ver e gerenciar pagamentos desta compra"
                                      >
                                        <FinancialStatusBadge status={rowStatus} />
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => {
                                          if (matchedRespSplit && matchedRespSplitIdx >= 0) {
                                            handleToggleSplitStatus(t, matchedRespSplitIdx);
                                          } else {
                                            handleToggleSingleInstallmentStatus(t);
                                          }
                                        }}
                                        className="cursor-pointer"
                                        title={matchedRespSplit ? `Alternar pagamento de ${matchedRespSplit.name}` : "Alternar status desta parcela/lançamento"}
                                      >
                                        <FinancialStatusBadge status={rowStatus} />
                                      </button>
                                    )}
                                    <div className="flex gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                      <button onClick={() => openEditFinTransaction(t)} className="p-1.5 text-gray-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-colors" title="Editar"><Edit2 size={15} /></button>
                                      <button onClick={() => handleDeleteFinTransaction(t)} className="p-1.5 text-gray-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-colors" title="Excluir"><Trash2 size={15} /></button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            {isDetailsOpen && groupSummary && renderPurchaseDetailsPanel(groupSummary)}
                            {!isDetailsOpen && parsedSplits.length > 0 && (
                              <div className="px-4 pb-3 pt-2 bg-gray-50/50 dark:bg-white/[0.03] border-t border-gray-50 dark:border-white/[0.06] flex flex-wrap gap-2">
                                {parsedSplits.map((s, i) => (
                                  <button 
                                    key={i} 
                                    onClick={() => handleToggleSplitStatus(t, i)}
                                    className={cn(
                                      "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border shadow-xs transition-all cursor-pointer",
                                      s.status === 'pago' ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-100 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300" : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-white/[0.08] text-gray-700 dark:text-zinc-200"
                                    )}
                                    title="Clique para alternar pagamento apenas deste responsável"
                                  >
                                    <div className={cn(
                                      "w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold",
                                      s.status === 'pago' ? "bg-emerald-200 dark:bg-emerald-500/30 text-emerald-800 dark:text-emerald-200" : "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300"
                                    )}>
                                      {s.name.charAt(0).toUpperCase()}
                                    </div>
                                    <span className={cn("text-[10px] font-bold", s.status === 'pago' ? "line-through text-emerald-700 dark:text-emerald-300" : "text-gray-700 dark:text-zinc-200")}>{s.name}:</span>
                                    <span className={cn("text-[10px] font-bold tabular-nums", s.status === 'pago' ? "text-emerald-700 dark:text-emerald-300" : "text-indigo-600 dark:text-indigo-400")}>
                                      R$ {Number(s.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </span>
                                    {s.status === 'pago' && <Check size={10} className="text-emerald-600 dark:text-emerald-400" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                  </>
                );
              })()}
            </motion.div>
          )}

          {activeTab === 'fin_credit' && (
            <motion.div key="fin_credit" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Card title="Gestão de Crédito" icon={CreditCard}>
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2">Selecione o Cartão</label>
                  <select
                    className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl text-gray-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    value={selectedCreditCardId}
                    onChange={(e) => setSelectedCreditCardId(e.target.value)}
                  >
                    <option value="">Selecione um cartão ou conta...</option>
                    <option value="all">Todos os Cartões</option>
                    {finAccounts.filter(a => a.type === 'credito' || a.type === 'corrente').map(acc => (
                      <option key={acc.id} value={acc.id}>{acc.name} ({acc.type === 'credito' ? 'Crédito' : 'Corrente'})</option>
                    ))}
                  </select>
                </div>

                {selectedCreditCardId && (
                  <>
                    {(() => {
                      const currentMonth = finFilter.month;
                      const currentYear = finFilter.year;

                      let invoiceItems: FinancialTransaction[] = [];
                      let invoiceStart: Date | null = null;
                      let invoiceEnd: Date | null = null;
                      let invoiceDueStr = '';
                      let cardName = 'Todos os Cartões';
                      const selectedCard = selectedCreditCardId !== 'all'
                        ? finAccounts.find(a => a.id === Number(selectedCreditCardId))
                        : undefined;
                      const isSingleCreditCard = Boolean(selectedCard && selectedCard.type === 'credito');

                      if (selectedCreditCardId === 'all') {
                        invoiceStart = new Date(currentYear, currentMonth, 1, 12, 0, 0);
                        invoiceEnd = new Date(currentYear, currentMonth + 1, 0, 12, 0, 0);
                        invoiceItems = finTransactions.filter(t => {
                          const account = finAccounts.find(a => a.id === t.account_id);
                          if (!account || account.type !== 'credito') return false;
                          const catName = finCategories.find(c => c.id === t.category_id)?.name || '';
                          if (isTransferTransaction(t, catName) || isInvoicePaymentTransaction(t, catName)) return false;
                          return doesTransactionBelongToCompetence(t, account, currentYear, currentMonth);
                        });
                      } else if (selectedCard) {
                        cardName = selectedCard.name;
                        if (selectedCard.type === 'credito' && !isCardDueOnPurchaseDate(selectedCard)) {
                          const win = getCreditCardInvoiceWindow(
                            currentYear,
                            currentMonth,
                            Number(selectedCard.closing_day || 1),
                            Number(selectedCard.due_day || 10)
                          );
                          invoiceStart = win.startDate;
                          invoiceEnd = win.endDate;
                          invoiceDueStr = win.dueStr;
                        } else {
                          invoiceStart = new Date(currentYear, currentMonth, 1, 12, 0, 0);
                          invoiceEnd = new Date(currentYear, currentMonth + 1, 0, 12, 0, 0);
                          invoiceDueStr = '';
                        }

                        invoiceItems = finTransactions.filter(t => {
                          if (t.account_id !== Number(selectedCreditCardId)) return false;
                          const catName = finCategories.find(c => c.id === t.category_id)?.name || '';
                          if (isTransferTransaction(t, catName) || isInvoicePaymentTransaction(t, catName)) return false;
                          return doesTransactionBelongToCompetence(t, selectedCard, currentYear, currentMonth);
                        });
                      }

                      // Sort by transaction date descending then installment_number
                      invoiceItems = [...invoiceItems].sort((a, b) => {
                        const cmp = normalizeDateStr(a.date).localeCompare(normalizeDateStr(b.date));
                        if (cmp !== 0) return cmp;
                        return (Number(a.installment_number || 1) - Number(b.installment_number || 1));
                      });

                      // Extract unique people from transactions for the filter
                      const peopleMap = new Map<string, string>();
                      finTransactions.forEach(t => {
                        parseSplitsSafe(t.splits).forEach((s) => {
                          if (s.name && s.name.trim()) {
                            const trimmedName = s.name.trim();
                            if (!peopleMap.has(trimmedName.toLowerCase())) {
                              peopleMap.set(trimmedName.toLowerCase(), trimmedName);
                            }
                          }
                        });
                      });
                      const availablePeople = Array.from(peopleMap.values()).sort();

                      // Per-person breakdown on this card invoice (before filtering by selectedPersonFilter)
                      const invoicePersonTotals = new Map<string, { name: string; total: number; paid: number; pending: number }>();
                      invoiceItems.forEach((t) => {
                        const sign = t.type === 'receita' ? -1 : 1;
                        const parsed = parseSplitsSafe(t.splits);
                        parsed.forEach((sp) => {
                          const pName = sp.name.trim();
                          if (!pName) return;
                          const key = pName.toLowerCase();
                          const amt = round2(sign * Number(sp.amount || 0));
                          const isSpPaid = t.status === 'pago' || sp.status === 'pago';
                          const cur = invoicePersonTotals.get(key) || { name: pName, total: 0, paid: 0, pending: 0 };
                          cur.total = round2(cur.total + amt);
                          if (isSpPaid) cur.paid = round2(cur.paid + amt);
                          else cur.pending = round2(cur.pending + amt);
                          invoicePersonTotals.set(key, cur);
                        });
                      });
                      const invoicePeopleList = Array.from(invoicePersonTotals.values()).sort((a, b) => b.total - a.total);

                      // Apply person filter to invoiceItems
                      if (selectedPersonFilter !== 'all') {
                        invoiceItems = invoiceItems.filter(t => {
                          return parseSplitsSafe(t.splits).some((s) => s.name.toLowerCase() === selectedPersonFilter.toLowerCase());
                        });
                      }

                      const totalInvoice = round2(invoiceItems.reduce((sum, t) => {
                        const sign = t.type === 'receita' ? -1 : 1;
                        if (selectedPersonFilter !== 'all') {
                          const personSplit = parseSplitsSafe(t.splits).find((s) => s.name.toLowerCase() === selectedPersonFilter.toLowerCase());
                          return sum + sign * Number(personSplit?.amount || 0);
                        }
                        return sum + sign * Number(t.amount || 0);
                      }, 0));
                      
                      const totalPaid = round2(invoiceItems.reduce((sum, t) => {
                        const sign = t.type === 'receita' ? -1 : 1;
                        if (selectedPersonFilter !== 'all') {
                          const personSplit = parseSplitsSafe(t.splits).find((s) => s.name.toLowerCase() === selectedPersonFilter.toLowerCase());
                          const isSpPaid = t.status === 'pago' || personSplit?.status === 'pago';
                          return sum + (isSpPaid ? sign * Number(personSplit?.amount || 0) : 0);
                        }
                        if (t.status === 'pago') {
                          return sum + sign * Number(t.amount || 0);
                        }
                        const parsed = parseSplitsSafe(t.splits);
                        if (t.type === 'despesa' && parsed.length > 0) {
                          const paidSplitsSum = parsed.reduce((sSum, s) => sSum + (s.status === 'pago' ? Number(s.amount || 0) : 0), 0);
                          return sum + Math.min(Number(t.amount || 0), paidSplitsSum);
                        }
                        return sum;
                      }, 0));
                      
                      const totalPending = round2(Math.max(0, totalInvoice - totalPaid));

                      const cardSummary = selectedCard
                        ? activeFinDashboard.accounts_summary?.find((a: any) => a.id === selectedCard.id)
                        : null;
                      const cardLimit = cardSummary?.credit_limit || (selectedCard ? getAccountCreditLimit(selectedCard) : 0);
                      const cardUsed = cardSummary?.credit_used || 0;
                      const cardAvailable = cardLimit > 0 ? round2(cardLimit - cardUsed) : null;
                      const cardUsagePct = cardLimit > 0 ? Math.min(100, Math.max(0, Math.round((cardUsed / cardLimit) * 100))) : 0;

                      const liquidAccounts = finAccounts.filter(a => a.type !== 'credito');

                      return (
                        <div className="space-y-6">
                          {isSingleCreditCard && (cardLimit > 0 || cardUsed > 0) && (
                            <div className="bg-white dark:bg-[#1c1c1e] p-4 rounded-xl border border-gray-100 dark:border-white/[0.08] space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-gray-700 dark:text-zinc-200 uppercase tracking-wider">
                                  Limite do Cartão ({cardName})
                                </span>
                                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                                  {cardLimit > 0 && (
                                    <span className="text-gray-500 dark:text-zinc-400">
                                      Limite Total: <strong className="text-gray-900 dark:text-zinc-100">R$ {cardLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                                    </span>
                                  )}
                                  <span className="text-amber-600 dark:text-amber-400">
                                    Comprometido: <strong>R$ {cardUsed.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                                  </span>
                                  {cardAvailable !== null && (
                                    <span className={cn("font-bold", cardAvailable < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400")}>
                                      Disponível: R$ {cardAvailable.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {cardLimit > 0 && (
                                <div className="w-full h-2 bg-gray-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                                  <div
                                    className={cn(
                                      "h-full transition-all rounded-full",
                                      cardUsagePct >= 90 ? "bg-red-500" : cardUsagePct >= 70 ? "bg-amber-500" : "bg-indigo-500"
                                    )}
                                    style={{ width: `${cardUsagePct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          <div className="bg-indigo-50 dark:bg-indigo-500/10 p-4 rounded-xl border border-indigo-100 dark:border-indigo-500/20 flex flex-col gap-4">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                              <div className="flex flex-col gap-1 tabular-nums">
                                <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider">Período da Fatura</p>
                                <p className="text-base md:text-lg font-bold tracking-tight text-indigo-900 dark:text-indigo-200">
                                  {invoiceStart?.toLocaleDateString('pt-BR')} até {invoiceEnd?.toLocaleDateString('pt-BR')}
                                </p>
                                <p className="text-xs text-indigo-500 dark:text-indigo-300/80 font-medium">
                                  Vencimento: {selectedCreditCardId === 'all' ? 'Vários' : isSingleCreditCard && isCardDueOnPurchaseDate(selectedCard) ? 'Na data da compra' : (invoiceDueStr ? formatDateString(invoiceDueStr) : 'N/A')}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-2 w-full md:w-auto">
                                {isSingleCreditCard && totalPending > 0 && selectedPersonFilter === 'all' && (
                                  <button
                                    onClick={() => {
                                      setPayInvoiceModal({
                                        cardId: selectedCard!.id,
                                        cardName: selectedCard!.name,
                                        totalPending,
                                        payingAccountId: liquidAccounts[0]?.id ? String(liquidAccounts[0].id) : '',
                                        paymentDate: new Date().toISOString().split('T')[0],
                                      });
                                    }}
                                    className="h-10 px-4 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                                  >
                                    <CheckCircle2 size={15} />
                                    <span>Pagar Fatura</span>
                                  </button>
                                )}

                                <button
                                  id="btn-export-fin-credit"
                                  onClick={async () => {
                                    const orientation = await askOptions({
                                      title: 'Formato do PDF',
                                      message: 'Como você deseja gerar este arquivo PDF?',
                                      options: [
                                        { label: 'Vertical (Retrato)', value: 'p' },
                                        { label: 'Horizontal (Paisagem)', value: 'l' }
                                      ]
                                    });
                                    if (!orientation) return;
                                    const doc = new jsPDF(orientation as 'p'|'l', 'mm', 'a4');
                                    doc.text(`Relatório de Parcelas - ${cardName}`, 14, 15);
                                    doc.setFontSize(10);
                                    doc.text(`Período: ${invoiceStart?.toLocaleDateString('pt-BR')} a ${invoiceEnd?.toLocaleDateString('pt-BR')}`, 14, 22);
                                    const vencimentoStr = selectedCreditCardId === 'all' ? 'Vários' : isSingleCreditCard && isCardDueOnPurchaseDate(selectedCard) ? 'Na data da compra' : (invoiceDueStr ? formatDateString(invoiceDueStr) : 'N/A');
                                    doc.text(`Vencimento: ${vencimentoStr}`, 14, 28);
                                    
                                    const cardWidth = 55;
                                    const cardHeight = 20;
                                    const startX = 14;
                                    const gap = 5;
                                    
                                    doc.setDrawColor(200, 200, 200);
                                    doc.setFillColor(249, 250, 251);
                                    doc.roundedRect(startX, 35, cardWidth, cardHeight, 2, 2, 'FD');
                                    doc.setFontSize(8);
                                    doc.setTextColor(107, 114, 128);
                                    doc.text("TOTAL", startX + 5, 42);
                                    doc.setFontSize(12);
                                    doc.setTextColor(17, 24, 39);
                                    doc.text(`R$ ${totalInvoice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, startX + 5, 50);

                                    doc.setDrawColor(167, 243, 208);
                                    doc.setFillColor(236, 253, 245);
                                    doc.roundedRect(startX + cardWidth + gap, 35, cardWidth, cardHeight, 2, 2, 'FD');
                                    doc.setFontSize(8);
                                    doc.setTextColor(5, 150, 105);
                                    doc.text("PAGO", startX + cardWidth + gap + 5, 42);
                                    doc.setFontSize(12);
                                    doc.setTextColor(5, 150, 105);
                                    doc.text(`R$ ${totalPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, startX + cardWidth + gap + 5, 50);

                                    doc.setDrawColor(254, 202, 202);
                                    doc.setFillColor(254, 242, 242);
                                    doc.roundedRect(startX + (cardWidth + gap) * 2, 35, cardWidth, cardHeight, 2, 2, 'FD');
                                    doc.setFontSize(8);
                                    doc.setTextColor(220, 38, 38);
                                    doc.text("PENDENTE", startX + (cardWidth + gap) * 2 + 5, 42);
                                    doc.setFontSize(12);
                                    doc.setTextColor(220, 38, 38);
                                    doc.text(`R$ ${totalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, startX + (cardWidth + gap) * 2 + 5, 50);

                                    doc.setTextColor(0, 0, 0);

                                    let currentY = 65;

                                    const addTable = (title: string, items: any[]) => {
                                      if (items.length === 0) return;
                                      
                                      if (currentY > 250) {
                                        doc.addPage();
                                        currentY = 20;
                                      }

                                      doc.setFontSize(12);
                                      doc.text(title, 14, currentY);
                                      currentY += 5;

                                      const headers = selectedCreditCardId === 'all' 
                                        ? [['Vencimento', 'Cartão', 'Descrição', 'Parcela', 'Valor', 'Status']]
                                        : [['Vencimento', 'Descrição', 'Parcela', 'Valor', 'Compra', 'Status']];

                                      autoTable(doc, {
                                        startY: currentY,
                                        head: headers,
                                        body: items.map(i => {
                                          const displayDueDate = i.due_date ? formatDateString(i.due_date) : `Dia ${i.dueDay}`;
                                          if (selectedCreditCardId === 'all') {
                                            return [
                                              displayDueDate,
                                              i.cardName,
                                              i.description,
                                              i.installment,
                                              `R$ ${i.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                                              i.status === 'pago' ? 'Paga' : 'Pendente'
                                            ];
                                          }
                                          return [
                                            displayDueDate,
                                            i.description,
                                            i.installment,
                                            `R$ ${i.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                                            formatDateString(i.date),
                                            i.status === 'pago' ? 'Paga' : 'Pendente'
                                          ];
                                        }),
                                        foot: [[
                                          '', 
                                          '', 
                                          '', 
                                          'Total', 
                                          `R$ ${items.reduce((acc: any, i: any) => acc + i.amount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 
                                          ''
                                        ]],
                                        styles: { fontSize: 8 },
                                        headStyles: { fillColor: [41, 128, 185] },
                                        footStyles: { fillColor: [41, 128, 185] },
                                        didDrawCell: (data) => {
                                          if (data.section === 'body' && items[data.row.index].status === 'pago') {
                                            const { x, y, width, height } = data.cell;
                                            const lineY = y + height / 2;
                                            doc.setDrawColor(150, 150, 150);
                                            doc.setLineWidth(0.1);
                                            doc.line(x, lineY, x + width, lineY);
                                          }
                                        }
                                      });
                                      
                                      currentY = (doc as any).lastAutoTable.finalY + 15;
                                    };

                                    const tablesData: Record<string, any[]> = {};
                                    const generalItems: any[] = [];

                                    invoiceItems.forEach(t => {
                                        const parsedPdfSplits = parseSplitsSafe(t.splits);
                                        const hasSplits = parsedPdfSplits.length > 0;
                                        const tCard = finAccounts.find(a => a.id === t.account_id);
                                        const tCardName = tCard?.name || 'N/A';
                                        const tDueDay = isCardDueOnPurchaseDate(tCard) ? 'Na compra' : (tCard?.due_day || '--');
                                        const signedFactor = t.type === 'receita' ? -1 : 1;
                                        
                                        if (hasSplits) {
                                            parsedPdfSplits.forEach((s) => {
                                                if (s.name && s.name.trim()) {
                                                    const personName = s.name.trim();
                                                    const displayName = availablePeople.find(p => p.toLowerCase() === personName.toLowerCase()) || personName;
                                                    
                                                    if (!tablesData[displayName]) tablesData[displayName] = [];
                                                    tablesData[displayName].push({
                                                        date: t.date,
                                                        due_date: t.due_date,
                                                        cardName: tCardName,
                                                        description: t.description,
                                                        installment: t.is_installment ? `${t.installment_number}/${t.total_installments}` : '-',
                                                        amount: signedFactor * Number(s.amount),
                                                        dueDay: tDueDay,
                                                        status: s.status || t.status
                                                    });
                                                }
                                            });
                                        } else {
                                            generalItems.push({
                                                date: t.date,
                                                due_date: t.due_date,
                                                cardName: tCardName,
                                                description: t.description,
                                                installment: t.is_installment ? `${t.installment_number}/${t.total_installments}` : '-',
                                                amount: signedFactor * Number(t.amount),
                                                dueDay: tDueDay,
                                                status: t.status
                                            });
                                        }
                                    });

                                    if (selectedPersonFilter === 'all') {
                                        Object.keys(tablesData).sort().forEach(person => {
                                            addTable(person, tablesData[person]);
                                        });
                                        if (generalItems.length > 0) {
                                            addTable('Geral / Sem Divisão', generalItems);
                                        }
                                    } else {
                                        const personItems = tablesData[availablePeople.find(p => p.toLowerCase() === selectedPersonFilter.toLowerCase()) || ''] || [];
                                        addTable(selectedPersonFilter, personItems);
                                    }
                                    
                                    doc.save(`fatura_${cardName}_${finFilter.month + 1}_${finFilter.year}.pdf`);
                                  }}
                                  className="h-10 px-4 bg-white dark:bg-[#1c1c1e] text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-500/15 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                                >
                                  <Download size={15} />
                                  <span>Exportar PDF</span>
                                </button>
                                
                                <select
                                  value={selectedPersonFilter}
                                  onChange={(e) => setSelectedPersonFilter(e.target.value)}
                                  className="h-10 px-3 bg-white dark:bg-zinc-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 rounded-xl hover:bg-indigo-50 dark:hover:bg-white/[0.06] font-bold text-xs transition-colors focus:outline-none cursor-pointer"
                                >
                                  <option value="all">Todos os Responsáveis</option>
                                  {availablePeople.map(p => (
                                    <option key={p} value={p}>{p}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4 pt-4 border-t border-indigo-100 dark:border-indigo-500/20">
                              <FinancialMetricCard
                                title="Total da Fatura"
                                value={totalInvoice}
                                icon={CreditCard}
                                variant="indigo"
                                subtitle="Valor consolidado da fatura"
                              />
                              <FinancialMetricCard
                                title="Total Pago"
                                value={totalPaid}
                                icon={CheckCircle2}
                                variant="emerald"
                                subtitle="Pagamentos já confirmados"
                              />
                              <FinancialMetricCard
                                title="Total Pendente"
                                value={totalPending}
                                icon={AlertCircle}
                                variant={totalPending > 0 ? "red" : "slate"}
                                subtitle={totalPending > 0 ? "Aguardando liquidação" : "Fatura quitada"}
                              />
                            </div>
                            {invoicePeopleList.length > 0 && (
                              <div className="pt-3 border-t border-indigo-100 dark:border-indigo-500/20 flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mr-1">
                                  Por responsável:
                                </span>
                                {invoicePeopleList.map((pItem) => {
                                  const isSelected = selectedPersonFilter.toLowerCase() === pItem.name.toLowerCase();
                                  return (
                                    <button
                                      key={pItem.name}
                                      type="button"
                                      onClick={() => setSelectedPersonFilter(isSelected ? 'all' : pItem.name)}
                                      className={cn(
                                        "px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer tabular-nums",
                                        isSelected
                                          ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                          : "bg-white/90 dark:bg-zinc-900 text-indigo-900 dark:text-indigo-200 border-indigo-200/80 dark:border-indigo-500/30 hover:border-indigo-400"
                                      )}
                                      title="Clique para filtrar esta fatura por responsável"
                                    >
                                      {pItem.name}: R$ {pItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                      {pItem.pending > 0 && pItem.pending < pItem.total
                                        ? ` (Pend R$ ${pItem.pending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
                                        : ''}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="space-y-2">
                            {invoiceItems.length === 0 ? (
                              <p className="text-center text-gray-500 dark:text-zinc-400 py-8">Nenhuma compra nesta fatura.</p>
                            ) : (
                              invoiceItems.map(t => {
                                const parsedSplits = parseSplitsSafe(t.splits);
                                const personSplitIdx = selectedPersonFilter !== 'all'
                                  ? parsedSplits.findIndex((s) => s.name.toLowerCase() === selectedPersonFilter.toLowerCase())
                                  : -1;
                                const personSplit = personSplitIdx >= 0 ? parsedSplits[personSplitIdx] : null;
                                const { paid: txPaid, pending: txPending, isPartiallyPaid } = getTransactionPaidAndPending(t);
                                const isCompChild = isCompositeChildTransaction(t);
                                const groupSummary = isCompChild || (t.is_installment && Number(t.total_installments || 1) > 1)
                                  ? purchaseGroupSummaryMap.get(Number(t.id))
                                  : undefined;

                                const displayAmount = personSplit ? personSplit.amount : t.amount;
                                const displayStatus = personSplit
                                  ? (t.status === 'pago' ? 'pago' : (personSplit.status || 'pendente'))
                                  : (isPartiallyPaid ? 'parcial' : t.status);

                                return (
                                  <div key={t.id} className="bg-white dark:bg-[#1c1c1e] border border-gray-100 dark:border-white/[0.08] rounded-xl hover:shadow-sm transition-shadow overflow-hidden">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 gap-3">
                                      <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                                        <div className={cn("p-2 rounded-lg shrink-0 mt-1 sm:mt-0", t.type === 'receita' ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400")}>
                                          {t.type === 'receita' ? <TrendingUp size={18} /> : <ShoppingCart size={18} />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="font-medium text-gray-900 dark:text-zinc-100 truncate">{t.description}</p>
                                          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-zinc-400 flex-wrap mt-1 sm:mt-0 tabular-nums">
                                            <span>Compra: {formatDateString(t.date)}</span>
                                            <span>• Venc: {t.due_date ? formatDateString(t.due_date) : 'N/A'}</span>
                                            {t.is_installment && (
                                              <span className="bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0">
                                                {t.installment_number}/{t.total_installments}
                                              </span>
                                            )}
                                            {isCompChild && groupSummary && (
                                              <span className="bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0">
                                                Compra dividida (Total R$ {groupSummary.totalAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})
                                              </span>
                                            )}
                                            {groupSummary && (
                                              <span className={cn(
                                                "px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0",
                                                groupSummary.consolidatedStatus === 'quitada'
                                                  ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                  : groupSummary.consolidatedStatus === 'parcial'
                                                  ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                                  : "bg-gray-100 dark:bg-white/[0.08] text-gray-600 dark:text-zinc-300"
                                              )}>
                                                {groupSummary.consolidatedStatus === 'quitada'
                                                  ? 'Quitada'
                                                  : groupSummary.consolidatedStatus === 'parcial'
                                                  ? `Parcial (${groupSummary.paidCount}/${groupSummary.siblings.length})`
                                                  : 'Pendente'}
                                              </span>
                                            )}
                                          </div>
                                          {!personSplit && isPartiallyPaid && (
                                            <p className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5 tabular-nums">
                                              Abatido: R$ {txPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Restante: R$ {txPending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 flex-shrink-0 border-t sm:border-t-0 border-gray-50 dark:border-white/[0.06] pt-2 sm:pt-0">
                                        <span className={cn("font-bold text-sm sm:text-base whitespace-nowrap tabular-nums", t.type === 'receita' ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
                                          {t.type === 'despesa' ? '-' : '+'} R$ {Number(displayAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                        </span>
                                        <button
                                          onClick={async () => {
                                            if (personSplit && personSplitIdx >= 0) {
                                              await handleToggleSplitStatus(t, personSplitIdx);
                                            } else {
                                              await handleToggleSingleInstallmentStatus(t);
                                            }
                                          }}
                                          className={cn(
                                            "px-3 py-1 rounded-lg text-xs font-semibold transition-colors border cursor-pointer",
                                            displayStatus === 'pago' 
                                              ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-500/25" 
                                              : displayStatus === 'parcial'
                                              ? "bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-200 dark:border-blue-500/30 hover:bg-blue-100 dark:hover:bg-blue-500/25"
                                              : "bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-white/[0.08] hover:bg-gray-100 dark:hover:bg-white/[0.08]"
                                          )}
                                        >
                                          {displayStatus === 'pago' ? 'Pago' : displayStatus === 'parcial' ? 'Parcial' : 'Pendente'}
                                        </button>
                                        <button 
                                          onClick={() => openEditFinTransaction(t)}
                                          className="p-2 text-gray-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-all cursor-pointer"
                                          title={t.is_installment ? "Editar compra parcelada" : "Editar lançamento"}
                                        >
                                          <Edit2 size={16} />
                                        </button>
                                        <button 
                                          onClick={() => handleDeleteFinTransaction(t)}
                                          className="p-2 text-gray-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-all cursor-pointer"
                                          title="Excluir lançamento"
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      </div>
                                    </div>
                                    {parsedSplits.length > 0 && (
                                      <div className="px-3 pb-3 pt-1 bg-gray-50/30 dark:bg-white/[0.02] border-t border-gray-50 dark:border-white/[0.06] flex flex-wrap gap-1.5">
                                        {parsedSplits.map((s, i) => (
                                          <button 
                                            key={i} 
                                            onClick={() => handleToggleSplitStatus(t, i)}
                                            className={cn(
                                              "flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold transition-all cursor-pointer",
                                              s.status === 'pago' ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-100 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300" : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-white/[0.08] text-gray-600 dark:text-zinc-300"
                                            )}
                                            title="Clique para alternar pagamento apenas deste responsável"
                                          >
                                            <div className={cn(
                                              "w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px]",
                                              s.status === 'pago' ? "bg-emerald-200 dark:bg-emerald-500/30" : "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300"
                                            )}>
                                              {s.name.charAt(0).toUpperCase()}
                                            </div>
                                            <span className={s.status === 'pago' ? "line-through" : ""}>{s.name}:</span>
                                            <span className="tabular-nums">R$ {Number(s.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                            {s.status === 'pago' && <Check size={9} />}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </>
                )}
              </Card>
            </motion.div>
          )}

          {activeTab === 'fin_transactions' && (
            <motion.div key="fin_transactions" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.15, ease: "easeOut" }} className="space-y-6">
              <Card title={editingFinTransaction ? (editingPurchaseGroup?.isCompositePurchase ? "Editar Compra Dividida" : editingPurchaseGroup ? "Editar Compra Parcelada" : "Editar Lançamento") : "Novo Lançamento"} icon={editingFinTransaction ? Edit2 : Plus}>
                {editingFinTransaction && (
                  <div className="mb-4 p-3.5 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-xl space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertCircle size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="font-bold text-amber-900 dark:text-amber-200 truncate">
                          {editingPurchaseGroup?.isCompositePurchase
                            ? `Editando compra dividida "${editingPurchaseGroup.anchor.description}" (${editingPurchaseGroup.paymentParts.length} formas de pagamento)`
                            : editingPurchaseGroup
                            ? `Editando compra parcelada "${editingPurchaseGroup.anchor.description}" (aberta pela parcela ${editingFinTransaction.installment_number || 1}/${editingPurchaseGroup.totalInstallments})`
                            : `Editando lançamento #${editingFinTransaction.id}: "${editingFinTransaction.description}"`}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setEditingFinTransaction(null);
                          setEditingPurchaseGroup(null);
                          setInlineNewRespPrompt(null);
                          setFinTransactionForm(createEmptyFinTxForm());
                        }}
                        className="text-xs font-bold text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 underline cursor-pointer shrink-0 ml-2"
                      >
                        Cancelar
                      </button>
                    </div>

                    {editingPurchaseGroup && (
                      <div className="pt-2.5 border-t border-amber-200/70 dark:border-amber-500/20 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-amber-900 dark:text-amber-100 tabular-nums">
                            <span>
                              Total Original: <strong>R$ {(editingPurchaseGroup.totalAmount ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                            </span>
                            <span>
                              Pagamentos/Parcelas Pagas: <strong>{editingPurchaseGroup.paidCount}/{editingPurchaseGroup.siblings.length}</strong>
                            </span>
                            <span>
                              Em Aberto: <strong>R$ {(editingPurchaseGroup.pendingAmount ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                            </span>
                          </div>
                          <span className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                            editingPurchaseGroup.consolidatedStatus === 'quitada'
                              ? "bg-emerald-100 dark:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300"
                              : editingPurchaseGroup.consolidatedStatus === 'parcial'
                              ? "bg-blue-100 dark:bg-blue-500/25 text-blue-700 dark:text-blue-300"
                              : "bg-amber-200/70 dark:bg-amber-500/30 text-amber-900 dark:text-amber-200"
                          )}>
                            {editingPurchaseGroup.consolidatedStatus === 'quitada'
                              ? 'Quitada'
                              : editingPurchaseGroup.consolidatedStatus === 'parcial'
                              ? `Parcial (${editingPurchaseGroup.paidCount}/${editingPurchaseGroup.siblings.length})`
                              : 'Pendente'}
                          </span>
                        </div>
                        <p className="text-[11px] text-amber-800/90 dark:text-amber-200/80">
                          Os campos abaixo exibem o <strong>valor total da compra</strong>, todas as formas de pagamento e responsáveis. Parcelas já pagas preservam seu status.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                          {editingPurchaseGroup.siblings.map((sib) => {
                            const sAcc = finAccounts.find((a) => a.id === Number(sib.account_id));
                            return (
                              <div
                                key={sib.id}
                                className={cn(
                                  "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] tabular-nums",
                                  sib.status === 'pago'
                                    ? "bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                                    : "bg-white/90 dark:bg-zinc-900/80 border-amber-200/70 dark:border-white/[0.08] text-gray-700 dark:text-zinc-200"
                                )}
                              >
                                <div className="min-w-0 truncate">
                                  <span className="font-bold">
                                    {sib.is_installment ? `${sib.installment_number}/${sib.total_installments}` : (sAcc?.name || 'À vista')}
                                  </span>
                                  <span className="mx-1 opacity-50">•</span>
                                  <span>{formatDateString(sib.due_date || sib.date)}</span>
                                  <span className="mx-1 opacity-50">•</span>
                                  <span className="font-semibold">R$ {Number(sib.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleToggleSingleInstallmentStatus(sib)}
                                  className={cn(
                                    "px-2 py-0.5 rounded font-bold text-[10px] shrink-0 cursor-pointer transition-colors",
                                    sib.status === 'pago'
                                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                      : "bg-gray-200 dark:bg-white/[0.1] text-gray-700 dark:text-zinc-200 hover:bg-emerald-600 hover:text-white"
                                  )}
                                  title="Alternar pagamento apenas desta parcela/item"
                                >
                                  {sib.status === 'pago' ? 'Pago' : 'Pagar'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(() => {
                  const grossVal = round2(Number(finTransactionForm.amount) || 0);
                  const discountVal = round2(Number(finTransactionForm.discount) || 0);
                  const netVal = round2(Math.max(0, grossVal - discountVal));
                  const isTransfer = !editingFinTransaction && finTransactionForm.is_transfer;
                  const isExpenseSplitFlow = !isTransfer && (finTransactionForm.type === 'despesa' || Boolean(editingPurchaseGroup?.isCompositePurchase));
                  const isNewInstallment = !editingFinTransaction && !isTransfer && finTransactionForm.is_installment;
                  const instCountPreview = finTransactionForm.is_installment
                    ? Math.max(2, Math.floor(Number(finTransactionForm.total_installments) || 2))
                    : 1;
                  const installmentPreview = finTransactionForm.is_installment && netVal > 0
                    ? distributeInstallmentsCents(netVal, instCountPreview)
                    : [];
                  const liquidAccounts = finAccounts.filter(a => a.type !== 'credito');
                  const creditAccounts = finAccounts.filter(a => a.type === 'credito');

                  // Compute normalized parts & responsibles for real-time validation
                  const effectivePartsForCheck = finTransactionForm.payment_parts.map((p, idx) => {
                    const amt = finTransactionForm.payment_parts.length === 1 && !p.amountTouched
                      ? netVal
                      : round2(Number(p.amount) || 0);
                    return {
                      part_id: p.part_id || `part_${idx + 1}`,
                      payment_method: p.payment_method,
                      account_id: p.account_id ? Number(p.account_id) : null,
                      amount: amt,
                      installments: Math.max(1, Math.floor(Number(p.installments) || 1)),
                      status: p.status,
                    };
                  });

                  const effectiveRespsForCheck = finTransactionForm.splits.map((s) => ({
                    ...s,
                    amount: Number(s.amount || 0),
                  }));

                  const getEffectiveAllocationMatrix = (): FinancialPurchaseAllocation[] => {
                    const namedResps = effectiveRespsForCheck.filter((r) => String(r.name || '').trim().length > 0);
                    if (namedResps.length === 0 || effectivePartsForCheck.length === 0) return [];
                    if (effectivePartsForCheck.length === 1) {
                      const onlyP = effectivePartsForCheck[0];
                      return namedResps.map((r) => ({
                        responsible_name: String(r.name).trim(),
                        part_id: onlyP.part_id,
                        payment_method: onlyP.payment_method,
                        account_id: onlyP.account_id,
                        amount: round2(Number(r.amount || 0)),
                      }));
                    }
                    if (!finTransactionForm.allocationsTouched) {
                      return distributeAllocationsMatrixCents(namedResps, effectivePartsForCheck);
                    }
                    const grid: FinancialPurchaseAllocation[] = [];
                    for (const r of namedResps) {
                      const rName = String(r.name).trim();
                      for (const p of effectivePartsForCheck) {
                        const existing = finTransactionForm.allocations.find(
                          (a) =>
                            a.responsible_name.trim().toLowerCase() === rName.toLowerCase() &&
                            a.part_id === p.part_id
                        );
                        grid.push({
                          responsible_name: rName,
                          part_id: p.part_id,
                          payment_method: p.payment_method,
                          account_id: p.account_id,
                          amount: round2(Number(existing?.amount || 0)),
                        });
                      }
                    }
                    return grid;
                  };

                  const effectiveAllocationsForCheck = isExpenseSplitFlow
                    ? getEffectiveAllocationMatrix()
                    : [];
                  const hasNamedResps = effectiveRespsForCheck.some((r) => String(r.name || '').trim().length > 0);

                  const divisionCheck = isExpenseSplitFlow
                    ? validatePurchaseDivisions({
                        netAmount: netVal,
                        responsibles: effectiveRespsForCheck,
                        paymentParts: effectivePartsForCheck,
                        allocations: hasNamedResps ? effectiveAllocationsForCheck : undefined,
                        requirePayments: true,
                        requireAllocations: hasNamedResps,
                      })
                    : validatePurchaseDivisions({
                        netAmount: netVal,
                        responsibles: effectiveRespsForCheck,
                        requirePayments: false,
                      });

                  const splitsSum = divisionCheck.responsiblesSum;
                  const paymentsSum = divisionCheck.paymentsSum;
                  const paymentsRemaining = divisionCheck.paymentsRemaining;
                  const responsiblesRemaining = divisionCheck.responsiblesRemaining;
                  const allocationsSum = divisionCheck.allocationsSum;
                  const allocationsRemaining = divisionCheck.allocationsRemaining;
                  const pctSum = round2(
                    finTransactionForm.splits.reduce((s, sp) => s + (Number(sp.percentage) || 0), 0)
                  );

                  const applySplitsInPercentMode = (
                    rawSplits: FinancialTransactionSplit[],
                    targetNet: number
                  ): FinancialTransactionSplit[] => {
                    if (rawSplits.length === 0) return [];
                    const pcts = rawSplits.map((s) => Math.max(0, Number(s.percentage ?? 0)));
                    const amts = distributeByPercentagesCents(targetNet, pcts);
                    return rawSplits.map((s, idx) => ({
                      ...s,
                      allocation_mode: 'percent' as const,
                      percentage: pcts[idx],
                      amount: amts[idx],
                    }));
                  };

                  const handleAmountOrDiscountChange = (nextGrossStr: string, nextDiscountStr: string) => {
                    const g = round2(Number(nextGrossStr) || 0);
                    const d = round2(Number(nextDiscountStr) || 0);
                    const nextNet = round2(Math.max(0, g - d));
                    setFinTransactionForm((prev) => {
                      const nextParts =
                        prev.payment_parts.length === 1 && !prev.payment_parts[0].amountTouched
                          ? [{ ...prev.payment_parts[0], amount: nextNet > 0 ? nextNet.toFixed(2) : '' }]
                          : prev.payment_parts;
                      const nextSplits =
                        prev.responsibleMode === 'percent' && prev.splits.length > 0
                          ? applySplitsInPercentMode(prev.splits, nextNet)
                          : prev.splits;
                      return {
                        ...prev,
                        amount: nextGrossStr,
                        discount: nextDiscountStr,
                        payment_parts: nextParts,
                        splits: nextSplits,
                      };
                    });
                  };

                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                        <Input 
                          label={isTransfer ? "Descrição (opcional)" : "Descrição"}
                          placeholder={isTransfer ? "Ex: Transferência para reserva" : undefined}
                          noMargin
                          value={finTransactionForm.description} 
                          onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, description: e.target.value })} 
                        />
                        {isTransfer ? (
                          <Input 
                            label="Valor da Transferência (R$)" 
                            noMargin
                            type="number" 
                            step="0.01"
                            value={finTransactionForm.amount} 
                            onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, amount: e.target.value })} 
                          />
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Input 
                              label="Valor Bruto Total (R$)"
                              noMargin
                              type="number" 
                              step="0.01"
                              min="0"
                              value={finTransactionForm.amount} 
                              onChange={(e: any) => handleAmountOrDiscountChange(e.target.value, finTransactionForm.discount)} 
                            />
                            <Input 
                              label="Desconto Total (R$)"
                              noMargin
                              type="number" 
                              step="0.01"
                              min="0"
                              placeholder="0.00"
                              value={finTransactionForm.discount} 
                              onChange={(e: any) => handleAmountOrDiscountChange(finTransactionForm.amount, e.target.value)} 
                            />
                          </div>
                        )}
                        {!isTransfer && discountVal > 0 && (
                          <div className="md:col-span-2 p-2.5 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-xl flex items-center justify-between text-xs">
                            <span className="font-semibold text-emerald-800 dark:text-emerald-200">Valor Líquido da Compra (base para divisão):</span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-300 text-sm tabular-nums">
                              R$ {netVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        )}
                        <div className="w-full">
                          <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">Tipo</label>
                          <select
                            className="w-full h-[42px] px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all cursor-pointer"
                            value={isTransfer ? 'transferencia' : finTransactionForm.type}
                            onChange={(e: any) => {
                              const val = e.target.value;
                              if (val === 'transferencia') {
                                setFinTransactionForm({
                                  ...finTransactionForm,
                                  is_transfer: true,
                                  type: 'despesa',
                                  category_id: '',
                                  is_installment: false,
                                  total_installments: '1',
                                  splits: [],
                                });
                              } else {
                                setFinTransactionForm({
                                  ...finTransactionForm,
                                  is_transfer: false,
                                  type: val,
                                  category_id: '',
                                  to_account_id: '',
                                });
                              }
                            }}
                          >
                            <option value="despesa">Despesa</option>
                            <option value="receita">Receita</option>
                            {!editingFinTransaction && (
                              <option value="transferencia">Transferência entre Contas</option>
                            )}
                          </select>
                        </div>

                        {isTransfer ? (
                          <>
                            <div className="w-full">
                              <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">Conta de Origem</label>
                              <select
                                className="w-full h-[42px] px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all cursor-pointer"
                                value={finTransactionForm.account_id}
                                onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, account_id: e.target.value })}
                              >
                                <option value="">Selecione a origem...</option>
                                {liquidAccounts.map(a => (
                                  <option key={a.id} value={a.id}>{a.name}</option>
                                ))}
                              </select>
                            </div>
                            <div className="w-full">
                              <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">Conta de Destino</label>
                              <select
                                className="w-full h-[42px] px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all cursor-pointer"
                                value={finTransactionForm.to_account_id}
                                onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, to_account_id: e.target.value })}
                              >
                                <option value="">Selecione o destino...</option>
                                {liquidAccounts.filter(a => String(a.id) !== finTransactionForm.account_id).map(a => (
                                  <option key={a.id} value={a.id}>{a.name}</option>
                                ))}
                              </select>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="w-full">
                              <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">Categoria</label>
                              <select
                                className="w-full h-[42px] px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all cursor-pointer"
                                value={finTransactionForm.category_id}
                                onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, category_id: e.target.value })}
                              >
                                <option value="">Selecione...</option>
                                {finCategories.filter(c => c.type === finTransactionForm.type).map(c => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                              </select>
                            </div>
                            {!isExpenseSplitFlow && (
                              <div className="w-full">
                                <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">Conta ou Cartão</label>
                                <select
                                  className="w-full h-[42px] px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all cursor-pointer"
                                  value={finTransactionForm.account_id}
                                  onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, account_id: e.target.value })}
                                >
                                  <option value="">Selecione...</option>
                                  {finAccounts.map(a => (
                                    <option key={a.id} value={a.id}>{a.name}{a.type === 'credito' ? ' (Crédito)' : ''}</option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </>
                        )}

                        <div className="w-full">
                          <Input 
                            label={isExpenseSplitFlow || finTransactionForm.is_installment ? "Data da Compra" : "Data"}
                            noMargin
                            className="h-[42px]"
                            type="date" 
                            value={finTransactionForm.date} 
                            onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, date: e.target.value })} 
                          />
                        </div>

                        {!isExpenseSplitFlow && !editingPurchaseGroup && (
                          <div className="w-full">
                            <label className="block text-xs font-medium text-[#86868b] dark:text-zinc-400 tracking-tight mb-1.5 ml-0.5">Status</label>
                            <select
                              disabled={isNewInstallment}
                              className="w-full h-[42px] px-3.5 py-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs sm:text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] focus:bg-white dark:focus:bg-zinc-800 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                              value={isNewInstallment ? 'pendente' : finTransactionForm.status}
                              onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, status: e.target.value })}
                            >
                              {!isNewInstallment && <option value="pago">Pago / Recebido</option>}
                              <option value="pendente">Pendente</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {!isTransfer && isExpenseSplitFlow && (
                        <div className="mt-5 p-4 sm:p-5 bg-[#f5f5f7]/70 dark:bg-white/[0.03] rounded-2xl border border-black/[0.07] dark:border-white/[0.08] space-y-5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-black/[0.06] dark:border-white/[0.07]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                                <Layers size={16} />
                              </div>
                              <div>
                                <h4 className="text-sm font-bold text-[#1d1d1f] dark:text-[#f5f5f7] tracking-tight">Divisão da compra</h4>
                                <p className="text-[11px] text-[#86868b] dark:text-zinc-400">
                                  Configure formas de pagamento, cartões, parcelamentos e responsáveis independentemente.
                                </p>
                              </div>
                            </div>
                            <div className="text-xs font-bold tabular-nums text-[#1d1d1f] dark:text-zinc-200 bg-white dark:bg-zinc-900 px-3 py-1.5 rounded-xl border border-black/[0.06] dark:border-white/[0.08] self-start sm:self-auto">
                              Total líquido: R$ {netVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </div>
                          </div>

                          {/* BLOCO 1: FORMAS DE PAGAMENTO */}
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <CreditCard size={15} className="text-[#0071e3] dark:text-blue-400" />
                                <span className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                                  Formas de Pagamento
                                </span>
                                <span
                                  className={cn(
                                    "text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums",
                                    Math.abs(paymentsRemaining) <= 0.005 && netVal > 0
                                      ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : paymentsRemaining < -0.005
                                      ? "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300"
                                      : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                  )}
                                >
                                  {Math.abs(paymentsRemaining) <= 0.005 && netVal > 0
                                    ? '100% alocado ✓'
                                    : paymentsRemaining > 0
                                    ? `Falta R$ ${paymentsRemaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                    : `Excede R$ ${Math.abs(paymentsRemaining).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const rem = Math.max(0, round2(netVal - paymentsSum));
                                  setFinTransactionForm((prev) => {
                                    const updated = prev.payment_parts.map((pt, idx) =>
                                      idx === 0 && !pt.amountTouched && prev.payment_parts.length === 1
                                        ? { ...pt, amount: netVal > 0 ? netVal.toFixed(2) : pt.amount, amountTouched: true }
                                        : pt
                                    );
                                    const currentSum = updated.reduce((s, p) => s + (Number(p.amount) || 0), 0);
                                    const restVal = Math.max(0, round2(netVal - currentSum));
                                    return {
                                      ...prev,
                                      payment_parts: [
                                        ...updated,
                                        {
                                          part_id: `part_${Date.now()}_${prev.payment_parts.length + 1}`,
                                          payment_method: creditAccounts.length > 0 ? 'credito' : 'pix',
                                          account_id: creditAccounts[0]?.id ? String(creditAccounts[0].id) : '',
                                          amount: restVal > 0 ? restVal.toFixed(2) : (rem > 0 ? rem.toFixed(2) : ''),
                                          amountTouched: true,
                                          installments: '1',
                                          status: creditAccounts.length > 0 ? 'pendente' : 'pago',
                                        },
                                      ],
                                    };
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] text-xs font-bold text-[#0071e3] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors cursor-pointer"
                              >
                                <Plus size={14} />
                                <span>Adicionar Forma</span>
                              </button>
                            </div>

                            {/* Allocation Progress Bar */}
                            {netVal > 0 && (
                              <div className="w-full h-1.5 bg-gray-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full transition-all duration-200 rounded-full",
                                    paymentsRemaining < -0.005
                                      ? "bg-red-500"
                                      : Math.abs(paymentsRemaining) <= 0.005
                                      ? "bg-emerald-500"
                                      : "bg-amber-500"
                                  )}
                                  style={{ width: `${Math.min(100, Math.max(0, (paymentsSum / netVal) * 100))}%` }}
                                />
                              </div>
                            )}

                            <div className="space-y-2.5">
                              {finTransactionForm.payment_parts.map((part, pIndex) => {
                                const matchingAccounts =
                                  part.payment_method === 'credito'
                                    ? creditAccounts
                                    : part.payment_method === 'dinheiro'
                                    ? (finAccounts.filter((a) => a.type === 'dinheiro').length > 0
                                        ? finAccounts.filter((a) => a.type === 'dinheiro')
                                        : liquidAccounts)
                                    : liquidAccounts;
                                const selectedPartAcc = finAccounts.find((a) => String(a.id) === String(part.account_id));
                                const isCreditPart = part.payment_method === 'credito' || selectedPartAcc?.type === 'credito';
                                const partNumericAmt = finTransactionForm.payment_parts.length === 1 && !part.amountTouched
                                  ? netVal
                                  : round2(Number(part.amount) || 0);
                                const partInstCount = isCreditPart ? Math.max(1, Math.floor(Number(part.installments) || 1)) : 1;
                                const partInstPreview = isCreditPart && partNumericAmt > 0 && partInstCount > 1
                                  ? distributeInstallmentsCents(partNumericAmt, partInstCount)
                                  : [];
                                const firstDuePreview =
                                  isCreditPart && selectedPartAcc
                                    ? isCardDueOnPurchaseDate(selectedPartAcc)
                                      ? finTransactionForm.date
                                      : selectedPartAcc.closing_day && selectedPartAcc.due_day
                                      ? calculateCreditCardInvoiceDates(
                                          finTransactionForm.date,
                                          Number(selectedPartAcc.closing_day),
                                          Number(selectedPartAcc.due_day),
                                          0
                                        ).dueDateStr
                                      : finTransactionForm.date
                                    : '';

                                const otherPartsSum = round2(
                                  effectivePartsForCheck.reduce((s, op, oIdx) => (oIdx === pIndex ? s : s + op.amount), 0)
                                );
                                const restForThisPart = round2(Math.max(0, netVal - otherPartsSum));

                                return (
                                  <div
                                    key={part.part_id || pIndex}
                                    className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/[0.06] dark:border-white/[0.08] shadow-xs space-y-2.5"
                                  >
                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                      <div className="sm:col-span-3">
                                        <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider mb-1 ml-0.5">
                                          Forma
                                        </label>
                                        <select
                                          className="w-full h-[40px] px-3 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-semibold text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] cursor-pointer"
                                          value={part.payment_method}
                                          onChange={(e) => {
                                            const nextMethod = e.target.value as PaymentMethodType;
                                            const nextPool =
                                              nextMethod === 'credito'
                                                ? creditAccounts
                                                : nextMethod === 'dinheiro'
                                                ? (finAccounts.filter((a) => a.type === 'dinheiro').length > 0
                                                    ? finAccounts.filter((a) => a.type === 'dinheiro')
                                                    : liquidAccounts)
                                                : liquidAccounts;
                                            const keepCurrent = nextPool.some((a) => String(a.id) === String(part.account_id));
                                            setFinTransactionForm((prev) => {
                                              const nextParts = [...prev.payment_parts];
                                              nextParts[pIndex] = {
                                                ...nextParts[pIndex],
                                                payment_method: nextMethod,
                                                account_id: keepCurrent
                                                  ? nextParts[pIndex].account_id
                                                  : nextPool[0]?.id
                                                  ? String(nextPool[0].id)
                                                  : '',
                                                installments: nextMethod === 'credito' ? nextParts[pIndex].installments : '1',
                                                status: nextMethod === 'credito' || nextMethod === 'boleto' ? 'pendente' : 'pago',
                                              };
                                              return { ...prev, payment_parts: nextParts };
                                            });
                                          }}
                                        >
                                          <option value="pix">PIX</option>
                                          <option value="dinheiro">Dinheiro</option>
                                          <option value="debito">Débito / Conta</option>
                                          <option value="credito">Cartão de Crédito</option>
                                          <option value="boleto">Boleto</option>
                                        </select>
                                      </div>

                                      <div className="sm:col-span-3">
                                        <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider mb-1 ml-0.5">
                                          {isCreditPart ? 'Cartão de Crédito' : 'Conta'}
                                        </label>
                                        <select
                                          className="w-full h-[40px] px-3 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-semibold text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] cursor-pointer"
                                          value={part.account_id}
                                          onChange={(e) => {
                                            const nextAccId = e.target.value;
                                            const chosenAcc = finAccounts.find((a) => String(a.id) === nextAccId);
                                            setFinTransactionForm((prev) => {
                                              const nextParts = [...prev.payment_parts];
                                              nextParts[pIndex] = {
                                                ...nextParts[pIndex],
                                                account_id: nextAccId,
                                                status: chosenAcc?.type === 'credito' ? 'pendente' : nextParts[pIndex].status,
                                              };
                                              return {
                                                ...prev,
                                                account_id: pIndex === 0 ? nextAccId : prev.account_id,
                                                payment_parts: nextParts,
                                              };
                                            });
                                          }}
                                        >
                                          <option value="">
                                            {matchingAccounts.length === 0
                                              ? (isCreditPart ? 'Nenhum cartão cadastrado' : 'Nenhuma conta cadastrada')
                                              : 'Selecione...'}
                                          </option>
                                          {(matchingAccounts.length > 0 ? matchingAccounts : finAccounts).map((a) => (
                                            <option key={a.id} value={a.id}>
                                              {a.name}{a.type === 'credito' ? ' (Crédito)' : ''}
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      <div className="sm:col-span-3">
                                        <div className="flex items-center justify-between mb-1 ml-0.5">
                                          <label className="text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider">
                                            Valor (R$)
                                          </label>
                                          {netVal > 0 && Math.abs(partNumericAmt - restForThisPart) > 0.01 && restForThisPart > 0 && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setFinTransactionForm((prev) => {
                                                  const nextParts = [...prev.payment_parts];
                                                  nextParts[pIndex] = {
                                                    ...nextParts[pIndex],
                                                    amount: restForThisPart.toFixed(2),
                                                    amountTouched: true,
                                                  };
                                                  return { ...prev, payment_parts: nextParts };
                                                });
                                              }}
                                              className="text-[10px] font-bold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
                                            >
                                              Usar R$ {restForThisPart.toFixed(2)}
                                            </button>
                                          )}
                                        </div>
                                        <input
                                          type="number"
                                          step="0.01"
                                          min="0"
                                          placeholder={netVal > 0 ? netVal.toFixed(2) : '0.00'}
                                          className="w-full h-[40px] px-3 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-bold text-gray-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3]"
                                          value={
                                            finTransactionForm.payment_parts.length === 1 && !part.amountTouched
                                              ? (netVal > 0 ? netVal.toString() : '')
                                              : part.amount
                                          }
                                          onChange={(e) => {
                                            const valStr = e.target.value;
                                            setFinTransactionForm((prev) => {
                                              const nextParts = [...prev.payment_parts];
                                              nextParts[pIndex] = {
                                                ...nextParts[pIndex],
                                                amount: valStr,
                                                amountTouched: true,
                                              };
                                              return { ...prev, payment_parts: nextParts };
                                            });
                                          }}
                                        />
                                      </div>

                                      {isCreditPart ? (
                                        <div className="sm:col-span-2">
                                          <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider mb-1 ml-0.5">
                                            Parcelas
                                          </label>
                                          <select
                                            className="w-full h-[40px] px-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-bold text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 focus:border-[#0071e3] cursor-pointer"
                                            value={part.installments}
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              setFinTransactionForm((prev) => {
                                                const nextParts = [...prev.payment_parts];
                                                nextParts[pIndex] = { ...nextParts[pIndex], installments: val };
                                                return { ...prev, payment_parts: nextParts };
                                              });
                                            }}
                                          >
                                            {Array.from({ length: 24 }, (_, idx) => idx + 1).map((n) => (
                                              <option key={n} value={String(n)}>
                                                {n}x {n === 1 ? '(À vista)' : ''}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                      ) : (
                                        <div className="sm:col-span-2">
                                          <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider mb-1 ml-0.5">
                                            Status
                                          </label>
                                          <select
                                            className="w-full h-[40px] px-2 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-[11px] font-bold text-gray-800 dark:text-zinc-100 cursor-pointer"
                                            value={part.status}
                                            onChange={(e) => {
                                              const st = e.target.value as 'pago' | 'pendente';
                                              setFinTransactionForm((prev) => {
                                                const nextParts = [...prev.payment_parts];
                                                nextParts[pIndex] = { ...nextParts[pIndex], status: st };
                                                return { ...prev, payment_parts: nextParts };
                                              });
                                            }}
                                          >
                                            <option value="pago">Pago</option>
                                            <option value="pendente">Pend.</option>
                                          </select>
                                        </div>
                                      )}

                                      <div className="sm:col-span-1 flex justify-end">
                                        {finTransactionForm.payment_parts.length > 1 ? (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setFinTransactionForm((prev) => ({
                                                ...prev,
                                                payment_parts: prev.payment_parts.filter((_, idx) => idx !== pIndex),
                                              }));
                                            }}
                                            className="h-[40px] w-[40px] flex items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors cursor-pointer"
                                            title="Remover forma de pagamento"
                                          >
                                            <Trash2 size={16} />
                                          </button>
                                        ) : (
                                          <div className="h-[40px] flex items-center justify-center text-[10px] font-bold text-gray-400 dark:text-zinc-500 px-1">
                                            {isCreditPart ? 'Fatura' : '100%'}
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {isCreditPart && selectedPartAcc && (
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-500/10 px-3 py-1.5 rounded-xl tabular-nums">
                                        <span>
                                          {isCardDueOnPurchaseDate(selectedPartAcc)
                                            ? 'Vencimento configurado na data da compra'
                                            : `Fecha dia ${selectedPartAcc.closing_day || '--'} • 1ª fatura venc. ${firstDuePreview ? formatDateString(firstDuePreview) : '--'}`}
                                        </span>
                                        {partInstPreview.length > 1 && (
                                          <span className="font-bold">
                                            {partInstCount}x de R$ {partInstPreview[partInstPreview.length - 1].toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                            {partInstPreview[0] !== partInstPreview[partInstPreview.length - 1]
                                              ? ` (1ª R$ ${partInstPreview[0].toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
                                              : ''}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* BLOCO 2: RESPONSÁVEIS */}
                          <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Users size={15} className="text-indigo-600 dark:text-indigo-400" />
                                <span className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                                  Responsáveis (Opcional)
                                </span>
                                {finTransactionForm.splits.length > 0 && (
                                  <span
                                    className={cn(
                                      "text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums",
                                      Math.abs(responsiblesRemaining) <= 0.005 && netVal > 0
                                        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                        : responsiblesRemaining < -0.005
                                        ? "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300"
                                        : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                    )}
                                  >
                                    {Math.abs(responsiblesRemaining) <= 0.005 && netVal > 0
                                      ? 'Fechado ✓'
                                      : responsiblesRemaining > 0
                                      ? `Falta R$ ${responsiblesRemaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                      : `Excede R$ ${Math.abs(responsiblesRemaining).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                                    {finTransactionForm.responsibleMode === 'percent' ? ` (${pctSum.toFixed(1)}%)` : ''}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {finTransactionForm.splits.length > 0 && (
                                  <>
                                    <div className="inline-flex rounded-xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] p-0.5 text-[11px] font-bold">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFinTransactionForm((prev) => ({
                                            ...prev,
                                            responsibleMode: 'value',
                                            splits: prev.splits.map((s) => ({ ...s, allocation_mode: 'value' })),
                                          }));
                                        }}
                                        className={cn(
                                          "px-2.5 py-1 rounded-lg transition-colors cursor-pointer",
                                          finTransactionForm.responsibleMode === 'value'
                                            ? "bg-[#1d1d1f] dark:bg-zinc-100 text-white dark:text-zinc-900"
                                            : "text-gray-500 dark:text-zinc-400"
                                        )}
                                      >
                                        R$
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFinTransactionForm((prev) => {
                                            const converted = prev.splits.map((s) => {
                                              const pct = netVal > 0 ? Number(((Number(s.amount || 0) / netVal) * 100).toFixed(2)) : 0;
                                              return { ...s, percentage: pct, allocation_mode: 'percent' as const };
                                            });
                                            return {
                                              ...prev,
                                              responsibleMode: 'percent',
                                              splits: applySplitsInPercentMode(converted, netVal),
                                            };
                                          });
                                        }}
                                        className={cn(
                                          "px-2.5 py-1 rounded-lg transition-colors cursor-pointer",
                                          finTransactionForm.responsibleMode === 'percent'
                                            ? "bg-[#1d1d1f] dark:bg-zinc-100 text-white dark:text-zinc-900"
                                            : "text-gray-500 dark:text-zinc-400"
                                        )}
                                      >
                                        %
                                      </button>
                                    </div>

                                    {finTransactionForm.splits.length >= 2 && netVal > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFinTransactionForm((prev) => {
                                            const count = prev.splits.length;
                                            const equalAmts = distributeInstallmentsCents(netVal, count);
                                            const equalPct = Number((100 / count).toFixed(2));
                                            const nextSplits = prev.splits.map((s, idx) => ({
                                              ...s,
                                              amount: equalAmts[idx],
                                              percentage: idx === count - 1 ? Number((100 - equalPct * (count - 1)).toFixed(2)) : equalPct,
                                              allocation_mode: prev.responsibleMode,
                                            }));
                                            return { ...prev, splits: nextSplits };
                                          });
                                        }}
                                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-800 cursor-pointer"
                                      >
                                        Dividir igualmente
                                      </button>
                                    )}
                                  </>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setFinTransactionForm((prev) => {
                                      const curSum = prev.splits.reduce((s, sp) => s + (Number(sp.amount) || 0), 0);
                                      const remAmt = Math.max(0, round2(netVal - curSum));
                                      const curPct = prev.splits.reduce((s, sp) => s + (Number(sp.percentage) || 0), 0);
                                      const remPct = Math.max(0, Number((100 - curPct).toFixed(2)));
                                      const nextRow: FinancialTransactionSplit = {
                                        name: '',
                                        amount: prev.splits.length === 0 ? netVal : remAmt,
                                        percentage: prev.splits.length === 0 ? 100 : remPct,
                                        allocation_mode: prev.responsibleMode,
                                        status: 'pendente',
                                      };
                                      return { ...prev, splits: [...prev.splits, nextRow] };
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors cursor-pointer"
                                >
                                  <Plus size={14} />
                                  <span>Adicionar Responsável</span>
                                </button>
                              </div>
                            </div>

                            {finTransactionForm.splits.length === 0 ? (
                              <p className="text-[11px] text-gray-500 dark:text-zinc-400 italic">
                                Nenhum responsável adicionado — a despesa será contabilizada integralmente sem cobrança de terceiros.
                              </p>
                            ) : (
                              <div className="space-y-2.5">
                                {finTransactionForm.splits.map((split, index) => {
                                  const otherRespsAmt = round2(
                                    finTransactionForm.splits.reduce((s, r, rIdx) => (rIdx === index ? s : s + Number(r.amount || 0)), 0)
                                  );
                                  const restRespAmt = round2(Math.max(0, netVal - otherRespsAmt));
                                  const otherRespsPct = round2(
                                    finTransactionForm.splits.reduce((s, r, rIdx) => (rIdx === index ? s : s + Number(r.percentage || 0)), 0)
                                  );
                                  const restRespPct = round2(Math.max(0, 100 - otherRespsPct));

                                  return (
                                    <div
                                      key={index}
                                      className="p-3 rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/[0.06] dark:border-white/[0.08] shadow-xs space-y-2"
                                    >
                                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                        <div className="sm:col-span-5">
                                          <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider mb-1 ml-0.5">
                                            Responsável
                                          </label>
                                          <select
                                            className="w-full h-[40px] px-3 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-semibold text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                                            value={split.name}
                                            onChange={(e) => {
                                              if (e.target.value === 'ADD_NEW') {
                                                setInlineNewRespPrompt({ index, name: '' });
                                              } else {
                                                const newSplits = [...finTransactionForm.splits];
                                                newSplits[index] = { ...newSplits[index], name: e.target.value };
                                                setFinTransactionForm({ ...finTransactionForm, splits: newSplits });
                                              }
                                            }}
                                          >
                                            <option value="">Selecione...</option>
                                            {finResponsibles.map(r => (
                                              <option key={r.id} value={r.name}>{r.name}</option>
                                            ))}
                                            <option value="ADD_NEW" className="font-bold text-indigo-600">+ Novo responsável...</option>
                                          </select>
                                        </div>

                                        <div className="sm:col-span-4">
                                          <div className="flex items-center justify-between mb-1 ml-0.5">
                                            <label className="text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider">
                                              {finTransactionForm.responsibleMode === 'percent' ? 'Percentual (%)' : 'Valor (R$)'}
                                            </label>
                                            {finTransactionForm.responsibleMode === 'value' && netVal > 0 && Math.abs(Number(split.amount || 0) - restRespAmt) > 0.01 && restRespAmt > 0 && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const newSplits = [...finTransactionForm.splits];
                                                  newSplits[index] = { ...newSplits[index], amount: restRespAmt };
                                                  setFinTransactionForm({ ...finTransactionForm, splits: newSplits });
                                                }}
                                                className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                              >
                                                Restante (R$ {restRespAmt.toFixed(2)})
                                              </button>
                                            )}
                                            {finTransactionForm.responsibleMode === 'percent' && Math.abs(Number(split.percentage || 0) - restRespPct) > 0.05 && restRespPct > 0 && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setFinTransactionForm((prev) => {
                                                    const next = prev.splits.map((sp, i) =>
                                                      i === index ? { ...sp, percentage: restRespPct } : sp
                                                    );
                                                    return { ...prev, splits: applySplitsInPercentMode(next, netVal) };
                                                  });
                                                }}
                                                className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                              >
                                                Restante ({restRespPct.toFixed(1)}%)
                                              </button>
                                            )}
                                          </div>
                                          {finTransactionForm.responsibleMode === 'percent' ? (
                                            <div className="flex items-center gap-2">
                                              <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                max="100"
                                                className="w-full h-[40px] px-3 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-bold text-gray-900 dark:text-zinc-100 tabular-nums"
                                                value={split.percentage ?? ''}
                                                onChange={(e) => {
                                                  const pct = Number(e.target.value);
                                                  setFinTransactionForm((prev) => {
                                                    const next = prev.splits.map((sp, i) =>
                                                      i === index ? { ...sp, percentage: pct } : sp
                                                    );
                                                    return { ...prev, splits: applySplitsInPercentMode(next, netVal) };
                                                  });
                                                }}
                                              />
                                              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap tabular-nums">
                                                = R$ {Number(split.amount || 0).toFixed(2)}
                                              </span>
                                            </div>
                                          ) : (
                                            <div className="flex items-center gap-2">
                                              <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                className="w-full h-[40px] px-3 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-bold text-gray-900 dark:text-zinc-100 tabular-nums"
                                                value={split.amount || ''}
                                                onChange={(e) => {
                                                  const amt = Number(e.target.value);
                                                  const pct = netVal > 0 ? Number(((amt / netVal) * 100).toFixed(2)) : 0;
                                                  const newSplits = [...finTransactionForm.splits];
                                                  newSplits[index] = {
                                                    ...newSplits[index],
                                                    amount: amt,
                                                    percentage: pct,
                                                    allocation_mode: 'value',
                                                  };
                                                  setFinTransactionForm({ ...finTransactionForm, splits: newSplits });
                                                }}
                                              />
                                              {netVal > 0 && (
                                                <span className="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 whitespace-nowrap tabular-nums">
                                                  {((Number(split.amount || 0) / netVal) * 100).toFixed(0)}%
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>

                                        <div className="sm:col-span-2">
                                          <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider mb-1 ml-0.5">
                                            Status
                                          </label>
                                          <select
                                            className="w-full h-[40px] px-2.5 bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-bold text-gray-800 dark:text-zinc-100 cursor-pointer"
                                            value={split.status || 'pendente'}
                                            onChange={(e) => {
                                              const newSplits = [...finTransactionForm.splits];
                                              newSplits[index] = { ...newSplits[index], status: e.target.value as 'pago' | 'pendente' };
                                              setFinTransactionForm({ ...finTransactionForm, splits: newSplits });
                                            }}
                                          >
                                            <option value="pendente">Pendente</option>
                                            <option value="pago">Pago</option>
                                          </select>
                                        </div>

                                        <div className="sm:col-span-1 flex justify-end">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const newSplits = finTransactionForm.splits.filter((_, i) => i !== index);
                                              setFinTransactionForm({ ...finTransactionForm, splits: newSplits });
                                            }}
                                            className="h-[40px] w-[40px] flex items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors cursor-pointer"
                                            title="Remover responsável"
                                          >
                                            <Trash2 size={16} />
                                          </button>
                                        </div>
                                      </div>

                                      {inlineNewRespPrompt?.index === index && (
                                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                                          <input
                                            type="text"
                                            placeholder="Nome do novo responsável..."
                                            className="flex-1 h-9 px-3 bg-[#f5f5f7] dark:bg-zinc-900 border border-indigo-300 dark:border-indigo-500/40 rounded-xl text-xs font-medium text-gray-900 dark:text-zinc-100"
                                            value={inlineNewRespPrompt.name}
                                            onChange={(e) => setInlineNewRespPrompt({ index, name: e.target.value })}
                                          />
                                          <div className="flex gap-2">
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                const newName = inlineNewRespPrompt.name.trim();
                                                if (!newName) return;
                                                try {
                                                  const res = await fetchWithAuth('/api/finance/responsibles', {
                                                    method: 'POST',
                                                    body: JSON.stringify({ name: newName }),
                                                  });
                                                  if (res.ok) {
                                                    await fetchResponsibles();
                                                    const nextSplits = [...finTransactionForm.splits];
                                                    nextSplits[index] = { ...nextSplits[index], name: newName };
                                                    setFinTransactionForm({ ...finTransactionForm, splits: nextSplits });
                                                    setInlineNewRespPrompt(null);
                                                  }
                                                } catch {
                                                  dialogAlert('Erro ao adicionar responsável.');
                                                }
                                              }}
                                              className="px-3 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                                            >
                                              Adicionar
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setInlineNewRespPrompt(null)}
                                              className="px-3 h-9 rounded-xl bg-gray-100 dark:bg-white/[0.08] text-gray-600 dark:text-zinc-300 text-xs font-bold cursor-pointer"
                                            >
                                              Cancelar
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* BLOCO 3: MATRIZ CRUZADA RESPONSÁVEL × FORMA DE PAGAMENTO */}
                          {finTransactionForm.splits.some((s) => String(s.name || '').trim().length > 0) &&
                            finTransactionForm.payment_parts.length >= 2 && (
                              <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <LayoutGrid size={15} className="text-indigo-600 dark:text-indigo-400" />
                                    <span className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                                      Distribuição Cruzada (Responsável × Forma)
                                    </span>
                                    <span
                                      className={cn(
                                        "text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums",
                                        Math.abs(allocationsRemaining) <= 0.005 &&
                                          Object.keys(divisionCheck.rowErrors).length === 0 &&
                                          Object.keys(divisionCheck.colErrors).length === 0 &&
                                          netVal > 0
                                          ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                          : allocationsRemaining < -0.005
                                          ? "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300"
                                          : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                      )}
                                    >
                                      {Math.abs(allocationsRemaining) <= 0.005 &&
                                      Object.keys(divisionCheck.rowErrors).length === 0 &&
                                      Object.keys(divisionCheck.colErrors).length === 0 &&
                                      netVal > 0
                                        ? 'Matriz fechada ✓'
                                        : allocationsRemaining > 0
                                        ? `Falta R$ ${allocationsRemaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                        : `Excede R$ ${Math.abs(allocationsRemaining).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const named = effectiveRespsForCheck.filter((r) => String(r.name || '').trim().length > 0);
                                        const distributed = distributeAllocationsMatrixCents(named, effectivePartsForCheck);
                                        setFinTransactionForm((prev) => ({
                                          ...prev,
                                          allocations: distributed,
                                          allocationsTouched: true,
                                        }));
                                      }}
                                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 cursor-pointer"
                                    >
                                      Distribuir proporcionalmente
                                    </button>
                                    {finTransactionForm.allocationsTouched && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const named = effectiveRespsForCheck.filter((r) => String(r.name || '').trim().length > 0);
                                          const curGrid = effectiveAllocationsForCheck;
                                          const nextNet = round2(curGrid.reduce((s, a) => s + Number(a.amount || 0), 0));
                                          setFinTransactionForm((prev) => {
                                            const nextSplits = prev.splits.map((sp) => {
                                              const spName = String(sp.name || '').trim().toLowerCase();
                                              if (!spName) return sp;
                                              const rowSum = round2(
                                                curGrid
                                                  .filter((a) => a.responsible_name.trim().toLowerCase() === spName)
                                                  .reduce((s, a) => s + Number(a.amount || 0), 0)
                                              );
                                              return {
                                                ...sp,
                                                amount: rowSum,
                                                percentage: nextNet > 0 ? Number(((rowSum / nextNet) * 100).toFixed(2)) : 0,
                                              };
                                            });
                                            const nextParts = prev.payment_parts.map((p, idx) => {
                                              const pKey = p.part_id || `part_${idx + 1}`;
                                              const colSum = round2(
                                                curGrid
                                                  .filter((a) => a.part_id === pKey)
                                                  .reduce((s, a) => s + Number(a.amount || 0), 0)
                                              );
                                              return {
                                                ...p,
                                                amount: colSum.toFixed(2),
                                                amountTouched: true,
                                              };
                                            });
                                            return {
                                              ...prev,
                                              splits: nextSplits,
                                              payment_parts: nextParts,
                                            };
                                          });
                                        }}
                                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-800 cursor-pointer"
                                        title="Atualiza os totais dos responsáveis e formas de pagamento usando os valores digitados na matriz"
                                      >
                                        Sincronizar totais pela matriz
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="overflow-x-auto rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/[0.06] dark:border-white/[0.08] shadow-xs">
                                  <table className="w-full text-left border-collapse text-xs tabular-nums">
                                    <thead>
                                      <tr className="border-b border-black/[0.06] dark:border-white/[0.06] bg-gray-50/70 dark:bg-white/[0.02]">
                                        <th className="py-2.5 px-3 font-bold text-gray-700 dark:text-zinc-200">Responsável</th>
                                        {effectivePartsForCheck.map((part, pIdx) => {
                                          const pAcc = finAccounts.find((a) => String(a.id) === String(part.account_id));
                                          return (
                                            <th key={part.part_id || pIdx} className="py-2.5 px-2.5 text-right font-bold text-gray-700 dark:text-zinc-200 whitespace-nowrap">
                                              <span className="block">{pAcc?.name || getPaymentMethodLabel(part.payment_method)}</span>
                                              <span className="text-[10px] font-medium text-gray-400 dark:text-zinc-400">
                                                {getPaymentMethodLabel(part.payment_method)}
                                                {part.installments > 1 ? ` ${part.installments}x` : ''} • R$ {part.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                              </span>
                                            </th>
                                          );
                                        })}
                                        <th className="py-2.5 px-3 text-right font-bold text-gray-800 dark:text-zinc-100 whitespace-nowrap">
                                          Total Resp.
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {finTransactionForm.splits
                                        .filter((s) => String(s.name || '').trim().length > 0)
                                        .map((sp, rIdx) => {
                                          const rName = String(sp.name).trim();
                                          const rKey = rName.toLowerCase();
                                          const targetRespAmt = round2(Number(sp.amount || 0));
                                          const rowSum = round2(
                                            effectivePartsForCheck.reduce((s, p) => {
                                              const cell = effectiveAllocationsForCheck.find(
                                                (a) => a.responsible_name.toLowerCase() === rKey && a.part_id === p.part_id
                                              );
                                              return s + Number(cell?.amount || 0);
                                            }, 0)
                                          );
                                          const rowMatches = Math.abs(rowSum - targetRespAmt) <= 0.005;

                                          return (
                                            <tr key={`${rKey}_${rIdx}`} className="border-b border-black/[0.04] dark:border-white/[0.05]">
                                              <td className="py-2 px-3 font-semibold text-gray-800 dark:text-zinc-100 whitespace-nowrap">
                                                {rName}
                                                <span className="block text-[10px] font-normal text-gray-400 dark:text-zinc-500">
                                                  Meta: R$ {targetRespAmt.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                                </span>
                                              </td>
                                              {effectivePartsForCheck.map((part) => {
                                                const cell = effectiveAllocationsForCheck.find(
                                                  (a) => a.responsible_name.toLowerCase() === rKey && a.part_id === part.part_id
                                                );
                                                return (
                                                  <td key={part.part_id} className="py-2 px-2 text-right">
                                                    <input
                                                      type="number"
                                                      step="0.01"
                                                      min="0"
                                                      className="w-24 sm:w-28 h-9 px-2.5 text-right bg-[#f5f5f7] dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-bold text-gray-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                                                      value={cell?.amount ?? 0}
                                                      onChange={(e) => {
                                                        const nextVal = Math.max(0, Number(e.target.value) || 0);
                                                        const baseGrid = [...effectiveAllocationsForCheck];
                                                        const existingIdx = baseGrid.findIndex(
                                                          (a) =>
                                                            a.responsible_name.toLowerCase() === rKey &&
                                                            a.part_id === part.part_id
                                                        );
                                                        if (existingIdx >= 0) {
                                                          baseGrid[existingIdx] = {
                                                            ...baseGrid[existingIdx],
                                                            amount: nextVal,
                                                          };
                                                        } else {
                                                          baseGrid.push({
                                                            responsible_name: rName,
                                                            part_id: part.part_id,
                                                            payment_method: part.payment_method,
                                                            account_id: part.account_id,
                                                            amount: nextVal,
                                                          });
                                                        }
                                                        setFinTransactionForm((prev) => ({
                                                          ...prev,
                                                          allocations: baseGrid,
                                                          allocationsTouched: true,
                                                        }));
                                                      }}
                                                    />
                                                  </td>
                                                );
                                              })}
                                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                                <span
                                                  className={cn(
                                                    "font-bold",
                                                    rowMatches
                                                      ? "text-emerald-600 dark:text-emerald-400"
                                                      : "text-red-600 dark:text-red-400"
                                                  )}
                                                >
                                                  R$ {rowSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} {rowMatches ? '✓' : ''}
                                                </span>
                                                {!rowMatches && (
                                                  <span className="block text-[10px] font-semibold text-red-500">
                                                    Esperado: R$ {targetRespAmt.toFixed(2)}
                                                  </span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                    </tbody>
                                    <tfoot>
                                      <tr className="bg-gray-50/70 dark:bg-white/[0.02] font-bold">
                                        <td className="py-2.5 px-3 text-gray-700 dark:text-zinc-200">Total Forma</td>
                                        {effectivePartsForCheck.map((part) => {
                                          const colSum = round2(
                                            effectiveAllocationsForCheck
                                              .filter((a) => a.part_id === part.part_id)
                                              .reduce((s, a) => s + Number(a.amount || 0), 0)
                                          );
                                          const colMatches = Math.abs(colSum - part.amount) <= 0.005;
                                          return (
                                            <td key={part.part_id} className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                              <span
                                                className={cn(
                                                  colMatches
                                                    ? "text-emerald-600 dark:text-emerald-400"
                                                    : "text-red-600 dark:text-red-400"
                                                )}
                                              >
                                                R$ {colSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} {colMatches ? '✓' : ''}
                                              </span>
                                            </td>
                                          );
                                        })}
                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                          <span
                                            className={cn(
                                              Math.abs(allocationsSum - netVal) <= 0.005
                                                ? "text-indigo-600 dark:text-indigo-400"
                                                : "text-red-600 dark:text-red-400"
                                            )}
                                          >
                                            R$ {allocationsSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                          </span>
                                        </td>
                                      </tr>
                                    </tfoot>
                                  </table>
                                </div>
                              </div>
                            )}

                          {/* 3 Independent Validation Summary & Error Banner */}
                          {netVal > 0 && (
                            <div className="flex flex-wrap gap-2 pt-2 text-[11px] font-semibold tabular-nums">
                              <span
                                className={cn(
                                  "px-2.5 py-1 rounded-lg border",
                                  Math.abs(paymentsRemaining) <= 0.005
                                    ? "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                                    : "bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300"
                                )}
                              >
                                Pagamentos: R$ {paymentsSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} / R$ {netVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                              {hasNamedResps && (
                                <>
                                  <span
                                    className={cn(
                                      "px-2.5 py-1 rounded-lg border",
                                      Math.abs(responsiblesRemaining) <= 0.005
                                        ? "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                                        : "bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300"
                                    )}
                                  >
                                    Responsáveis: R$ {splitsSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} / R$ {netVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                  <span
                                    className={cn(
                                      "px-2.5 py-1 rounded-lg border",
                                      Math.abs(allocationsRemaining) <= 0.005 &&
                                        Object.keys(divisionCheck.rowErrors).length === 0 &&
                                        Object.keys(divisionCheck.colErrors).length === 0
                                        ? "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                                        : "bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300"
                                    )}
                                  >
                                    Interseções: R$ {allocationsSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} / R$ {netVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                </>
                              )}
                            </div>
                          )}

                          {/* Real-time Validation Banner */}
                          {netVal > 0 && !divisionCheck.valid && divisionCheck.error && (
                            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 flex items-center gap-2 text-xs text-red-700 dark:text-red-300 font-semibold">
                              <AlertTriangle size={15} className="shrink-0" />
                              <span>{divisionCheck.error}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {!isTransfer && !isExpenseSplitFlow && (
                        <>
                          {/* Classic Installment & Split Options for Income ('receita') */}
                          <div className="mt-4 p-4 bg-gray-50 dark:bg-white/[0.04] rounded-2xl border border-gray-100 dark:border-white/[0.08]">
                            <div className="flex items-center gap-2 mb-4">
                              <input 
                                type="checkbox" 
                                id="is_installment"
                                checked={finTransactionForm.is_installment}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setFinTransactionForm((prev) => ({
                                    ...prev,
                                    is_installment: checked,
                                    total_installments: checked
                                      ? (Number(prev.total_installments) >= 2 ? prev.total_installments : '2')
                                      : '1',
                                    status: !editingFinTransaction && checked ? 'pendente' : prev.status,
                                  }));
                                }}
                                className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                              />
                              <label htmlFor="is_installment" className="text-sm font-semibold text-gray-700 dark:text-zinc-200">Recebimento Parcelado</label>
                            </div>
                            
                            {finTransactionForm.is_installment && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                                <Input 
                                  label="Número de Parcelas" 
                                  type="number" 
                                  min="2"
                                  noMargin
                                  value={finTransactionForm.total_installments} 
                                  onChange={(e: any) => setFinTransactionForm({ ...finTransactionForm, total_installments: e.target.value })} 
                                />
                                <div className="text-xs text-gray-500 dark:text-zinc-400 space-y-1 tabular-nums">
                                  {installmentPreview.length > 0 && (
                                    <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                                      Previsão: {instCountPreview}x de R$ {installmentPreview[installmentPreview.length - 1].toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
                        {editingFinTransaction && (
                          <button
                            onClick={() => {
                              setEditingFinTransaction(null);
                              setEditingPurchaseGroup(null);
                              setInlineNewRespPrompt(null);
                              setFinTransactionForm(createEmptyFinTxForm());
                            }}
                            className="w-full sm:w-auto px-6 py-3.5 bg-gray-100 dark:bg-white/[0.08] text-gray-700 dark:text-zinc-200 font-bold text-xs rounded-xl hover:bg-gray-200 dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
                          >
                            Cancelar
                          </button>
                        )}
                        <button 
                          onClick={handleSaveFinTransaction}
                          disabled={
                            isTransfer
                              ? (!finTransactionForm.amount || !finTransactionForm.account_id || !finTransactionForm.to_account_id)
                              : isExpenseSplitFlow
                              ? (!finTransactionForm.description || netVal <= 0 || !finTransactionForm.category_id || !divisionCheck.valid)
                              : (!finTransactionForm.description || netVal <= 0 || !finTransactionForm.category_id || !finTransactionForm.account_id)
                          }
                          className="flex-1 w-full bg-emerald-600 text-white py-3.5 rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all shadow-md shadow-emerald-200 dark:shadow-none disabled:opacity-50 disabled:shadow-none flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Save size={16} />
                          {editingFinTransaction ? 'Atualizar Lançamento' : isTransfer ? 'Registrar Transferência' : 'Salvar Lançamento'}
                        </button>
                      </div>
                    </>
                  );
                })()}
              </Card>

              {(() => {
                const monthTransactions = finTransactions.filter((t) => {
                  if (isCompositeChildTransaction(t)) return false;
                  const acc = finAccounts.find((a) => a.id === t.account_id);
                  return doesTransactionBelongToCompetence(t, acc, finFilter.year, finFilter.month);
                });

                return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                        Lançamentos do Mês ({monthTransactions.length})
                      </h3>
                      <button
                        onClick={() => setActiveTab('fin_extract')}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Ver Extrato Completo</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                    {monthTransactions.map(t => {
                      const isExpanded = expandedTransactions.has(t.id);
                      const isDetailsOpen = expandedPurchaseDetails.has(t.id);
                      const isLongDescription = t.description.length > 40;
                      const displayDescription = isExpanded || !isLongDescription ? t.description : `${t.description.substring(0, 40)}...`;
                      const acc = finAccounts.find(a => a.id === t.account_id);
                      const catName = finCategories.find(c => c.id === t.category_id)?.name || '';
                      const isTransferRow = isTransferTransaction(t, catName);
                      const isComposite = isCompositeParentTransaction(t);
                      const parsedSplits = parseSplitsSafe(t.splits);
                      const { paid: txPaid, pending: txPending, isPartiallyPaid } = getTransactionPaidAndPending(t);
                      const groupSummary = isComposite || (t.is_installment && Number(t.total_installments || 1) > 1)
                        ? purchaseGroupSummaryMap.get(Number(t.id))
                        : undefined;

                      const compositePaymentSummary = isComposite && groupSummary
                        ? groupSummary.paymentParts
                            .map((p) => {
                              const accName = finAccounts.find((a) => a.id === Number(p.account_id))?.name || getPaymentMethodLabel(p.payment_method);
                              return `${getPaymentMethodLabel(p.payment_method)}${p.installments > 1 ? ` ${p.installments}x` : ''} (${accName})`;
                            })
                            .join(' + ')
                        : '';

                      const rowStatus = isComposite && groupSummary
                        ? (groupSummary.consolidatedStatus === 'quitada' ? 'pago' : groupSummary.consolidatedStatus === 'parcial' ? 'parcial' : 'pendente')
                        : (isPartiallyPaid ? 'parcial' : t.status);

                      return (
                        <div key={t.id} className={cn("bg-white dark:bg-[#1c1c1e] rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm flex flex-col overflow-hidden group transition-all", rowStatus === 'pendente' ? 'opacity-90' : '')}>
                          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                              <div className={cn(
                                "p-3 rounded-xl shrink-0 mt-1 sm:mt-0",
                                isTransferRow
                                  ? "bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400"
                                  : t.type === 'receita'
                                  ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : "bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400"
                              )}>
                                {isTransferRow ? <ArrowRightLeft size={20} /> : t.type === 'receita' ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 
                                    className={cn("font-bold text-gray-800 dark:text-zinc-100 cursor-pointer truncate max-w-full", (isLongDescription || groupSummary) ? "hover:text-indigo-600 dark:hover:text-indigo-400" : "")}
                                    onClick={() => groupSummary ? togglePurchaseDetails(t.id) : (isLongDescription && toggleTransaction(t.id))}
                                  >
                                    {displayDescription}
                                  </h4>
                                  {isLongDescription && (
                                    <button 
                                      onClick={() => toggleTransaction(t.id)}
                                      className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-1 rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors shrink-0"
                                    >
                                      {isExpanded ? 'Ver menos' : 'Ver mais'}
                                    </button>
                                  )}
                                  {isComposite && groupSummary && (
                                    <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 rounded-full shrink-0">
                                      Compra dividida ({groupSummary.paymentParts.length} formas)
                                    </span>
                                  )}
                                  {!isComposite && t.is_installment && (
                                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-full shrink-0">
                                      Parcela {t.installment_number}/{t.total_installments}
                                    </span>
                                  )}
                                  {groupSummary && (
                                    <span className={cn(
                                      "text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0",
                                      groupSummary.consolidatedStatus === 'quitada'
                                        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                        : groupSummary.consolidatedStatus === 'parcial'
                                        ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                        : "bg-gray-100 dark:bg-white/[0.08] text-gray-600 dark:text-zinc-300"
                                    )}>
                                      {groupSummary.consolidatedStatus === 'quitada'
                                        ? 'Compra Quitada'
                                        : groupSummary.consolidatedStatus === 'parcial'
                                        ? `Compra Parcial (${groupSummary.paidCount}/${groupSummary.siblings.length})`
                                        : 'Compra Pendente'}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 truncate">
                                  {formatDateString(t.date)}
                                  {!isComposite && t.due_date && (acc?.type === 'credito' || t.is_installment) ? ` (Venc: ${formatDateString(t.due_date)})` : ''}
                                  {catName ? ` • ${catName}` : ''}
                                  {isComposite && compositePaymentSummary ? ` • ${compositePaymentSummary}` : acc?.name ? ` • ${acc.name}` : ''}
                                </p>
                                {!isComposite && isPartiallyPaid && (
                                  <p className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5 tabular-nums">
                                    Pago: R$ {txPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Em aberto: R$ {txPending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </p>
                                )}
                                {!isDetailsOpen && parsedSplits.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                                    {parsedSplits.map((s, idx) => (
                                      <button
                                        key={idx}
                                        type="button"
                                        onClick={() => handleToggleSplitStatus(t, idx)}
                                        className={cn(
                                          "text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-colors cursor-pointer",
                                          s.status === 'pago'
                                            ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                                            : "text-gray-600 dark:text-zinc-300 bg-gray-100 dark:bg-white/[0.06] border-gray-200 dark:border-white/[0.08] hover:border-indigo-300"
                                        )}
                                        title="Clique para alternar pagamento apenas deste responsável"
                                      >
                                        <span className={s.status === 'pago' ? "line-through" : ""}>{s.name}</span>: R$ {Number(s.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} {s.status === 'pago' ? '✓' : ''}
                                      </button>
                                    ))}
                                  </div>
                                )}
                                <div className="mt-1.5 flex items-center gap-3 flex-wrap">
                                  {isComposite ? (
                                    <button
                                      type="button"
                                      onClick={() => togglePurchaseDetails(t.id)}
                                      className="cursor-pointer"
                                      title="Clique para ver e gerenciar pagamentos"
                                    >
                                      <FinancialStatusBadge status={rowStatus} />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleSingleInstallmentStatus(t)}
                                      className="cursor-pointer"
                                      title="Alternar status desta parcela/lançamento"
                                    >
                                      <FinancialStatusBadge status={rowStatus} />
                                    </button>
                                  )}
                                  {groupSummary && (
                                    <button
                                      type="button"
                                      onClick={() => togglePurchaseDetails(t.id)}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 cursor-pointer"
                                    >
                                      {isDetailsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                      <span>{isDetailsOpen ? 'Ocultar detalhamento' : 'Ver detalhamento'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-2 md:gap-4 shrink-0 border-t sm:border-t-0 border-gray-50 dark:border-white/[0.06] pt-3 sm:pt-0">
                              <span className={cn(
                                "font-bold text-sm md:text-base tabular-nums",
                                isTransferRow
                                  ? "text-blue-600 dark:text-blue-400"
                                  : t.type === 'receita'
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-red-600 dark:text-red-400"
                              )}>
                                {t.type === 'receita' ? '+' : '-'} R$ {Number(t.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                              <div className="flex gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => openEditFinTransaction(t)}
                                  className="p-2 text-gray-400 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 bg-gray-50 dark:bg-white/[0.06] md:bg-transparent dark:md:bg-transparent rounded-lg transition-all"
                                  title={isComposite ? "Editar compra dividida" : t.is_installment ? "Editar compra parcelada" : "Editar"}
                                >
                                  <Edit2 size={18} />
                                </button>
                                <button 
                                  onClick={() => handleDeleteFinTransaction(t)}
                                  className="p-2 text-gray-400 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 bg-gray-50 dark:bg-white/[0.06] md:bg-transparent dark:md:bg-transparent rounded-lg transition-all"
                                  title="Excluir"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </div>
                            </div>
                          </div>
                          {isDetailsOpen && groupSummary && renderPurchaseDetailsPanel(groupSummary)}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </motion.div>
          )}

          {activeTab === 'fin_settings' && (
            <motion.div key="fin_settings" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.15, ease: "easeOut" }} className="space-y-6">
              {/* Maintenance Tools Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#1c1c1e] p-4 sm:p-5 rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm dark:shadow-none">
                <div>
                  <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100">Ferramentas de Manutenção</h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400">Recálculo de vencimentos de cartões e diagnóstico</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <button 
                    onClick={async () => {
                      const mode = await askOptions({
                        title: 'Recalcular Vencimentos de Cartão',
                        message: 'Deseja recalcular os vencimentos de acordo com o dia de fechamento e vencimento atuais de cada cartão?',
                        options: [
                          { label: 'Somente parcelas pendentes (recomendado)', value: 'pending' },
                          { label: 'Todos os lançamentos de cartão', value: 'all' }
                        ]
                      });
                      if (!mode) return;
                      setIsUpdatingDueDates(true);
                      try {
                        const res = await fetchWithAuth('/api/finance/recalculate-credit-dates', {
                          method: 'POST',
                          body: JSON.stringify({ mode })
                        });
                        const data = await res.json().catch(() => ({}));
                        if (res.ok) {
                          dialogAlert(`Atualização concluída! ${data.updated_count ?? 0} lançamento(s) recalculado(s).`, 'Sucesso');
                          fetchFinancialData();
                        } else {
                          dialogAlert(`Erro ao recalcular: ${data.error || 'Falha no servidor'}`);
                        }
                      } catch (e) {
                        dialogAlert('Erro durante a atualização em massa.');
                      } finally {
                        setIsUpdatingDueDates(false);
                      }
                    }}
                    disabled={isUpdatingDueDates}
                    className="h-10 px-3.5 bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-xs dark:shadow-none"
                  >
                    <Clock size={15} className={isUpdatingDueDates ? "animate-spin" : ""} /> 
                    {isUpdatingDueDates ? "Atualizando..." : "Recalcular Vencimentos"}
                  </button>

                  <button 
                    onClick={async () => {
                      if (await dialogConfirm('Deseja verificar e configurar as tabelas do banco de dados?')) {
                        try {
                          const res = await fetchWithAuth('/api/setup-finance', { method: 'POST' });
                          if (res.ok) {
                            const data = await res.json();
                            dialogAlert(data.message);
                          } else {
                            const err = await res.json().catch(() => ({ message: res.statusText }));
                            dialogAlert(`Erro: ${err.message || 'Falha na configuração'}`);
                          }
                        } catch (e) {
                          dialogAlert('Erro ao conectar com o servidor.');
                        }
                      }
                    }}
                    className="h-10 px-3.5 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:text-indigo-800 dark:hover:text-indigo-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs dark:shadow-none"
                  >
                    <Shield size={15} /> 
                    <span>Verificar Banco de Dados</span>
                  </button>

                  <button
                    onClick={async () => {
                      const modeChoice = await askOptions({
                        title: 'Limpar Módulo Financeiro',
                        message: 'Esta ação remove dados exclusivamente do módulo Financeiro (nenhum outro módulo será afetado). O que deseja limpar?',
                        options: [
                          { label: 'Apenas lançamentos, faturas e parcelas (mantém contas e categorias)', value: 'transactions_only' },
                          { label: 'Tudo do Financeiro (lançamentos, parcelas, contas, cartões, categorias e responsáveis)', value: 'full' }
                        ]
                      });
                      if (!modeChoice) return;
                      const labelDesc = modeChoice === 'full'
                        ? 'TODOS os dados do módulo Financeiro (lançamentos, parcelas, faturas, contas, cartões, categorias e responsáveis)'
                        : 'TODOS os lançamentos, faturas e parcelas do módulo Financeiro';
                      const confirmed = await dialogConfirm(
                        `ATENÇÃO: Você está prestes a apagar permanentemente ${labelDesc}. Outros módulos (Chácara, Pessoal, Acadêmico, Trabalho) não serão alterados. Deseja confirmar?`,
                        'Confirmar Limpeza do Financeiro'
                      );
                      if (!confirmed) return;

                      setIsResettingFinance(true);
                      try {
                        const res = await fetchWithAuth('/api/finance/reset', {
                          method: 'POST',
                          body: JSON.stringify({
                            confirm: true,
                            confirmation_code: 'LIMPAR_FINANCEIRO',
                            mode: modeChoice
                          })
                        });
                        const data = await res.json().catch(() => ({}));
                        if (res.ok) {
                          setEditingFinTransaction(null);
                          setEditingPurchaseGroup(null);
                          setFinTransactionForm(createEmptyFinTxForm());
                          await Promise.all([fetchFinancialData(), fetchResponsibles()]);
                          dialogAlert(data.message || 'Limpeza do módulo Financeiro concluída.', 'Concluído');
                        } else {
                          dialogAlert(data.error || 'Não foi possível limpar os dados financeiros.', 'Erro');
                        }
                      } catch {
                        dialogAlert('Erro de conexão ao executar limpeza do Financeiro.', 'Erro');
                      } finally {
                        setIsResettingFinance(false);
                      }
                    }}
                    disabled={isResettingFinance}
                    className="h-10 px-3.5 bg-red-50 dark:bg-red-500/15 border border-red-200/80 dark:border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/25 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-xs dark:shadow-none"
                  >
                    <Trash2 size={15} />
                    <span>{isResettingFinance ? 'Limpando...' : 'Limpar Financeiro'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Categories */}
                <Card title="Categorias" icon={Layers}>
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-6">
                    <div className="flex-[2]">
                      <Input 
                        label="Nome da Categoria" 
                        noMargin
                        value={finCategoryForm.name} 
                        onChange={(e: any) => setFinCategoryForm({ ...finCategoryForm, name: e.target.value })} 
                      />
                    </div>
                    <div className="flex-1">
                      <Select
                        label="Tipo"
                        value={finCategoryForm.type}
                        onChange={(e: any) => setFinCategoryForm({ ...finCategoryForm, type: e.target.value })}
                        noMargin
                        options={[
                          { id: 'despesa', name: 'Despesa' },
                          { id: 'receita', name: 'Receita' }
                        ]}
                      />
                    </div>
                    <button 
                      onClick={handleSaveFinCategory}
                      disabled={!finCategoryForm.name}
                      className="px-6 h-[48px] bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all disabled:opacity-50 shadow-lg shadow-indigo-200 dark:shadow-none flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {finCategories.map(c => (
                      <div key={c.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06] group">
                        <div className="flex items-center gap-2">
                          <div className={cn("w-2 h-2 rounded-full", c.type === 'receita' ? "bg-emerald-500" : "bg-red-500")} />
                          <span className="font-medium text-gray-700 dark:text-zinc-200 text-sm">{c.name}</span>
                        </div>
                        <div className="flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                          <button onClick={() => { setEditingFinCategory(c); setFinCategoryForm({ name: c.name, type: c.type }); }} className="p-1.5 text-gray-400 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg hover:bg-white dark:hover:bg-white/[0.08]" title="Editar"><Edit2 size={14} /></button>
                          <button onClick={() => handleDeleteFinCategory(c.id)} className="p-1.5 text-gray-400 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-white dark:hover:bg-white/[0.08]" title="Excluir"><Trash2 size={14} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Accounts */}
                <Card title="Contas e Cartões" icon={CreditCard}>
                  <div className="grid grid-cols-1 gap-2 mb-6">
                    <Input 
                      label="Nome da Conta" 
                      value={finAccountForm.name} 
                      onChange={(e: any) => setFinAccountForm({ ...finAccountForm, name: e.target.value })} 
                    />
                    <div className="mb-1">
                      <Select
                        label="Tipo"
                        value={finAccountForm.type}
                        onChange={(e: any) => setFinAccountForm({ ...finAccountForm, type: e.target.value })}
                        options={[
                          { id: 'corrente', name: 'Conta Corrente' },
                          { id: 'credito', name: 'Cartão de Crédito' },
                          { id: 'dinheiro', name: 'Dinheiro' }
                        ]}
                      />
                    </div>
                    {finAccountForm.type === 'credito' ? (
                      <Input 
                        label="Limite do Cartão (R$)" 
                        type="number" 
                        step="0.01"
                        value={finAccountForm.credit_limit} 
                        onChange={(e: any) => setFinAccountForm({ ...finAccountForm, credit_limit: e.target.value })} 
                      />
                    ) : (
                      <Input 
                        label="Saldo Inicial (R$)" 
                        type="number" 
                        step="0.01"
                        value={finAccountForm.initial_balance} 
                        onChange={(e: any) => setFinAccountForm({ ...finAccountForm, initial_balance: e.target.value })} 
                      />
                    )}

                    {finAccountForm.type === 'credito' && (
                      <div className="space-y-3 mb-4">
                        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-gray-50/70 dark:bg-white/[0.03] cursor-pointer select-none hover:bg-gray-100/70 dark:hover:bg-white/[0.06] transition-colors">
                          <input
                            type="checkbox"
                            checked={Boolean(finAccountForm.due_on_purchase)}
                            onChange={(e) =>
                              setFinAccountForm({
                                ...finAccountForm,
                                due_on_purchase: e.target.checked,
                                ...(e.target.checked ? { closing_day: '', due_day: '' } : {}),
                              })
                            }
                            className="mt-0.5 rounded border-gray-300 dark:border-zinc-600 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-gray-800 dark:text-zinc-100 block">
                              Vence na data da compra
                            </span>
                            <span className="text-[11px] text-gray-500 dark:text-zinc-400 block">
                              Sem fechamento ou dia fixo: cada compra vence na própria data (e parcelas mês a mês a partir dela).
                            </span>
                          </div>
                        </label>

                        {!finAccountForm.due_on_purchase && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Input 
                              label="Dia do Fechamento (1-31)" 
                              type="number"
                              min="1"
                              max="31"
                              value={finAccountForm.closing_day} 
                              onChange={(e: any) => setFinAccountForm({ ...finAccountForm, closing_day: e.target.value })} 
                            />
                            <Input 
                              label="Dia do Vencimento (1-31)" 
                              type="number"
                              min="1"
                              max="31"
                              value={finAccountForm.due_day} 
                              onChange={(e: any) => setFinAccountForm({ ...finAccountForm, due_day: e.target.value })} 
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2">
                      {editingFinAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFinAccount(null);
                            setFinAccountForm({ name: '', initial_balance: '', credit_limit: '', type: 'corrente', closing_day: '', due_day: '', due_on_purchase: false });
                          }}
                          className="px-4 py-2.5 bg-gray-100 dark:bg-white/[0.08] text-gray-700 dark:text-zinc-200 rounded-xl font-bold text-xs hover:bg-gray-200 dark:hover:bg-white/[0.14] transition-colors cursor-pointer"
                        >
                          Cancelar
                        </button>
                      )}
                      <button 
                        onClick={handleSaveFinAccount}
                        disabled={!finAccountForm.name}
                        className="flex-1 bg-indigo-600 text-white py-2.5 rounded-xl font-bold text-xs hover:bg-indigo-700 transition-colors disabled:opacity-50 cursor-pointer shadow-sm shadow-indigo-200 dark:shadow-none"
                      >
                        {editingFinAccount ? 'Atualizar Conta' : 'Adicionar Conta'}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {finAccounts.map(a => {
                      const limitVal = getAccountCreditLimit(a);
                      return (
                        <div key={a.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06] group">
                          <div>
                            <span className="font-bold text-gray-800 dark:text-zinc-100 text-sm block">{a.name}</span>
                            <span className="text-xs text-gray-500 dark:text-zinc-400 uppercase">
                              {a.type === 'credito'
                                ? isCardDueOnPurchaseDate(a)
                                  ? `Crédito • Limite: R$ ${limitVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Vence na data da compra`
                                  : `Crédito • Limite: R$ ${limitVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Fecha ${a.closing_day || '--'} / Vence ${a.due_day || '--'}`
                                : `${a.type} • Inicial: R$ ${Number(a.initial_balance || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                            </span>
                          </div>
                          <div className="flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            <button onClick={() => { 
                              setEditingFinAccount(a); 
                              setFinAccountForm({ 
                                name: a.name, 
                                initial_balance: String(a.initial_balance ?? 0),
                                credit_limit: a.type === 'credito' ? String(getAccountCreditLimit(a)) : '',
                                type: a.type,
                                closing_day: a.closing_day?.toString() || '',
                                due_day: a.due_day?.toString() || '',
                                due_on_purchase: isCardDueOnPurchaseDate(a),
                              }); 
                            }} className="p-1.5 text-gray-400 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg hover:bg-white dark:hover:bg-white/[0.08]" title="Editar"><Edit2 size={14} /></button>
                            <button onClick={() => handleDeleteFinAccount(a.id)} className="p-1.5 text-gray-400 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-white dark:hover:bg-white/[0.08]" title="Excluir"><Trash2 size={14} /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </div>

              {/* Responsible Manager as balanced full-width section */}
              <Suspense fallback={<div className="flex justify-center p-12"><div className="w-8 h-8 rounded-full border-4 border-indigo-200 dark:border-indigo-500/30 border-t-indigo-600 dark:border-t-indigo-400 animate-spin"></div></div>}>
                <ResponsibleManager fetchWithAuth={fetchWithAuth} onUpdate={fetchResponsibles} />
              </Suspense>
            </motion.div>
          )}

          {activeModule === 'chacara' && (
            <motion.div key="chacara" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <Suspense fallback={<div className="flex justify-center p-12"><div className="w-8 h-8 rounded-full border-4 border-emerald-200 dark:border-emerald-500/30 border-t-emerald-600 dark:border-t-emerald-400 animate-spin"></div></div>}>
                <ChacaraManager fetchWithAuth={fetchWithAuth} activeTab={activeTab} onDataUpdate={fetchChacaraBills} setActiveTab={setActiveTab} />
              </Suspense>
            </motion.div>
          )}

          {activeModule === 'personal' && (
            <motion.div key="personal" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <PersonalModule
                activeTab={activeTab}
                tasks={personalTasks}
                onCreateOrUpdateTask={handleCreateOrUpdatePersonalTask}
                onToggleTask={handleTogglePersonalTask}
                onDeleteTask={async (id) => handleDeletePersonalTask(id)}
                onRescheduleTask={handleReschedulePersonalTask}
                habits={personalHabits}
                habitLogs={personalHabitLogs}
                onSaveHabit={handleSaveHabit}
                onDeleteHabit={handleDeleteHabit}
                onToggleHabitLog={async (habitId, date, completed, count) => handleToggleHabitLog(habitId, date, completed, count)}
                checkins={personalCheckins}
                onDeleteCheckin={handleDeleteCheckin}
              />
            </motion.div>
          )}

          {activeModule === 'work' && (
            <motion.div key="work" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}>
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#1c1c1e] p-3.5 md:p-4 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] shadow-xs dark:shadow-none">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/[0.08] flex items-center justify-center text-slate-700 dark:text-zinc-200">
                    <Calendar size={16} />
                  </div>
                  <h2 className="font-semibold text-slate-900 dark:text-zinc-100 text-sm md:text-base">Filtro Mensal</h2>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <select 
                    className="flex-1 sm:flex-none px-3 md:px-4 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-900 dark:focus:border-white/25 transition-all text-xs md:text-sm font-medium text-slate-800 dark:text-zinc-100"
                    value={finFilter.month}
                    onChange={(e) => setFinFilter({ ...finFilter, month: Number(e.target.value) })}
                  >
                    {['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'].map((m, i) => (
                      <option key={i} value={i}>{m}</option>
                    ))}
                  </select>
                  <select 
                    className="flex-1 sm:flex-none px-3 md:px-4 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-900 dark:focus:border-white/25 transition-all text-xs md:text-sm font-medium text-slate-800 dark:text-zinc-100"
                    value={finFilter.year}
                    onChange={(e) => setFinFilter({ ...finFilter, year: Number(e.target.value) })}
                  >
                    {[2024, 2025, 2026, 2027].map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              {activeTab === 'work_clients' && (
                <>
                  {/* Clients Dashboard */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl shadow-xs dark:shadow-none border border-slate-200/80 dark:border-white/[0.08]">
                      <div className="flex justify-between items-start mb-2">
                        <div className="p-2.5 bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-zinc-200 rounded-xl">
                          <Wallet className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-400 uppercase tracking-wider">A Receber (Mês)</span>
                      </div>
                      <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                        R$ {clientInstallments.reduce((acc, curr) => acc + Number(curr.amount), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </h3>
                    </div>
                    <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl shadow-xs dark:shadow-none border border-slate-200/80 dark:border-white/[0.08]">
                      <div className="flex justify-between items-start mb-2">
                        <div className="p-2.5 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-xl">
                          <TrendingUp className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-400 uppercase tracking-wider">Recebido (Mês)</span>
                      </div>
                      <h3 className="text-xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 tabular-nums">
                        R$ {clientInstallments.filter(i => i.status === 'pago').reduce((acc, curr) => acc + Number(curr.amount), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </h3>
                    </div>
                    <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl shadow-xs dark:shadow-none border border-slate-200/80 dark:border-white/[0.08]">
                      <div className="flex justify-between items-start mb-2">
                        <div className="p-2.5 bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 rounded-xl">
                          <Clock className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-400 uppercase tracking-wider">Pendente (Mês)</span>
                      </div>
                      <h3 className="text-xl font-bold tracking-tight text-amber-700 dark:text-amber-400 tabular-nums">
                        R$ {clientInstallments.filter(i => i.status === 'pendente').reduce((acc, curr) => acc + Number(curr.amount), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Client Management & New Sale */}
                    <div className="lg:col-span-1 space-y-6">
                      
                      {/* Add Client */}
                      <Card title="Novo Cliente" icon={UserPlus}>
                        <div className="space-y-4">
                          <Input 
                            label="Nome" 
                            value={clientForm.name} 
                            onChange={(e: any) => setClientForm({ ...clientForm, name: e.target.value })} 
                          />
                          <Input 
                            label="Telefone (Obrigatório)" 
                            value={clientForm.phone} 
                            onChange={(e: any) => setClientForm({ ...clientForm, phone: e.target.value })} 
                          />
                          <button 
                            onClick={async () => {
                              if (!clientForm.name || !clientForm.phone) {
                                dialogAlert('Nome e Telefone são obrigatórios.');
                                return;
                              }
                              try {
                                if (editingClient) {
                                  await fetchWithAuth(`/api/clients/${editingClient.id}`, {
                                    method: 'PUT',
                                    body: JSON.stringify(clientForm)
                                  });
                                } else {
                                  await fetchWithAuth('/api/clients', {
                                    method: 'POST',
                                    body: JSON.stringify(clientForm)
                                  });
                                }
                                setClientForm({ name: '', phone: '' });
                                setEditingClient(null);
                                fetchClients();
                              } catch (e) {
                                console.error(e);
                              }
                            }}
                            className="w-full bg-indigo-600 text-white py-2.5 rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
                          >
                            {editingClient ? 'Atualizar Cliente' : 'Cadastrar Cliente'}
                          </button>
                        </div>
                      </Card>

                      {/* Client List */}
                      <Card title="Meus Clientes" icon={Users}>
                        <div className="mb-4 relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500" size={16} />
                          <input 
                            type="text"
                            placeholder="Buscar por nome ou telefone..."
                            value={clientSearch}
                            onChange={(e) => setClientSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm text-gray-900 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                          />
                        </div>
                        <div className="max-h-[400px] overflow-y-auto space-y-2">
                          {clients
                            .filter(client => 
                              client.name.toLowerCase().includes(clientSearch.toLowerCase()) || 
                              (client.phone && client.phone.includes(clientSearch))
                            )
                            .map(client => {
                              const lastPurchaseDate = client.last_purchase ? new Date(client.last_purchase) : null;
                            const isInactive = lastPurchaseDate && (new Date().getTime() - lastPurchaseDate.getTime()) > (60 * 24 * 60 * 60 * 1000);
                            
                            return (
                              <div key={client.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06] group">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-gray-800 dark:text-zinc-100">{client.name}</span>
                                    {isInactive && (
                                      <span className="px-1.5 py-0.5 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9px] font-bold rounded uppercase">Inativo</span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                                    {client.phone && (
                                      <span className="text-xs text-gray-500 dark:text-zinc-400 flex items-center gap-1">
                                        <WhatsAppIcon size={12} className="text-emerald-500" /> {client.phone}
                                      </span>
                                    )}
                                    <span className={cn(
                                      "text-[10px] flex items-center gap-1 font-medium",
                                      client.last_purchase ? "text-indigo-600 dark:text-indigo-400" : "text-gray-400 dark:text-zinc-500"
                                    )}>
                                      <ShoppingBag size={10} /> 
                                      {client.last_purchase 
                                        ? `Última compra: ${new Date(client.last_purchase).toLocaleDateString('pt-BR')}`
                                        : 'Nenhuma compra'}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                  <button onClick={() => {
                                    setEditingClient(client);
                                    setClientForm({ name: client.name, phone: client.phone || '' });
                                  }} className="p-1 text-gray-400 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400"><Edit2 size={14} /></button>
                                  <button onClick={async () => {
                                    if (await dialogConfirm('Excluir cliente?')) {
                                      await fetchWithAuth(`/api/clients/${client.id}`, { method: 'DELETE' });
                                      fetchClients();
                                    }
                                  }} className="p-1 text-gray-400 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400"><Trash2 size={14} /></button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    </div>

                    {/* Right Column: Installments Dashboard */}
                    <div className="lg:col-span-2 space-y-6">
                      {/* New Sale Form */}
                      <Card title="Nova Venda Parcelada" icon={ShoppingBag}>
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Cliente</label>
                              <select
                                className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all h-[42px] text-gray-900 dark:text-zinc-100"
                                value={clientSaleForm.client_id}
                                onChange={(e: any) => setClientSaleForm({ ...clientSaleForm, client_id: e.target.value })}
                              >
                                <option value="">Selecione...</option>
                                {clients.map(c => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                              </select>
                            </div>
                            <Input 
                              label="Descrição da Compra" 
                              value={clientSaleForm.description} 
                              onChange={(e: any) => setClientSaleForm({ ...clientSaleForm, description: e.target.value })} 
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                            <Input 
                              label="Valor Total" 
                              type="number" 
                              value={clientSaleForm.total_amount} 
                              onChange={(e: any) => setClientSaleForm({ ...clientSaleForm, total_amount: e.target.value })} 
                            />
                            <Input 
                              label="Nº Parcelas" 
                              type="number" 
                              value={clientSaleForm.installment_count} 
                              onChange={(e: any) => setClientSaleForm({ ...clientSaleForm, installment_count: e.target.value })} 
                            />
                            <Input 
                              label="Data da Compra" 
                              type="date" 
                              value={clientSaleForm.purchase_date} 
                              onChange={(e: any) => setClientSaleForm({ ...clientSaleForm, purchase_date: e.target.value })} 
                            />
                            <Input 
                              label="Dia do Vencimento" 
                              type="number" 
                              value={clientSaleForm.due_day} 
                              onChange={(e: any) => setClientSaleForm({ ...clientSaleForm, due_day: e.target.value })} 
                            />
                          </div>
                          <button 
                            onClick={async () => {
                              if (!clientSaleForm.client_id || !clientSaleForm.total_amount) return;
                              try {
                                await fetchWithAuth('/api/client-sales', {
                                  method: 'POST',
                                  body: JSON.stringify(clientSaleForm)
                                });
                                setClientSaleForm({
                                  client_id: '',
                                  description: '',
                                  total_amount: '',
                                  installment_count: '1',
                                  purchase_date: new Date().toISOString().split('T')[0],
                                  due_day: '10'
                                });
                                fetchClientSales();
                                fetchClientInstallments();
                                dialogAlert('Venda registrada com sucesso!');
                              } catch (e) {
                                console.error(e);
                                dialogAlert('Erro ao registrar venda.');
                              }
                            }}
                            className="w-full bg-emerald-600 text-white py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors"
                          >
                            Registrar Venda
                          </button>
                        </div>
                      </Card>

                      <Card title={`Parcelas a Receber - ${new Date(finFilter.year, finFilter.month).toLocaleString('pt-BR', { month: 'long', year: 'numeric' })}`} icon={Calendar}>
                        <div className="flex justify-end mb-4">
                          <button
                            onClick={exportClientReport}
                            className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 rounded-lg text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors"
                          >
                            <Download size={14} /> Exportar PDF
                          </button>
                        </div>
                        <div className="space-y-3">
                          {clientInstallments.length > 0 ? (
                            clientInstallments.map(inst => (
                              <div key={inst.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 bg-white dark:bg-[#1c1c1e] border border-gray-100 dark:border-white/[0.08] rounded-xl shadow-sm dark:shadow-none hover:shadow-md transition-shadow gap-4">
                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                  <div className={cn("w-10 h-10 md:w-12 md:h-12 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-[10px] md:text-xs tabular-nums", inst.status === 'pago' ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300" : "bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300")}>
                                    {String(inst.installment_number).padStart(2, '0')}/{String(inst.client_sales?.installment_count || 1).padStart(2, '0')}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <h4 className="font-bold text-gray-800 dark:text-zinc-100 text-sm md:text-base truncate">{inst.client_sales?.clients?.name}</h4>
                                    <p className="text-[10px] md:text-xs text-gray-500 dark:text-zinc-400 truncate">{inst.client_sales?.description}</p>
                                    <p className="text-[10px] md:text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">Venc: {formatDateString(inst.due_date)}</p>
                                  </div>
                                  <div className="text-right sm:hidden flex-shrink-0">
                                    <span className="block font-bold text-gray-900 dark:text-zinc-100 text-sm tabular-nums">R$ {Number(inst.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                  </div>
                                </div>
                                <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center w-full sm:w-auto gap-2 border-t dark:border-white/[0.06] sm:border-t-0 pt-3 sm:pt-0 flex-shrink-0">
                                  <div className="hidden sm:block text-right">
                                    <span className="block font-bold text-gray-900 dark:text-zinc-100 tabular-nums">R$ {Number(inst.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button 
                                      onClick={() => {
                                        setEditingClientInstallment(inst);
                                        setClientInstallmentForm({
                                          amount: inst.amount.toString(),
                                          due_date: inst.due_date,
                                          status: inst.status
                                        });
                                      }}
                                      className="p-2 text-gray-400 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 bg-gray-50 dark:bg-white/[0.06] rounded-lg"
                                      title="Editar"
                                    >
                                      <Edit2 size={16} />
                                    </button>
                                    <button 
                                      onClick={() => handleDeleteClientInstallment(inst.id)}
                                      className="p-2 text-gray-400 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 bg-gray-50 dark:bg-white/[0.06] rounded-lg"
                                      title="Apagar"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                    <button 
                                      onClick={async () => {
                                        const newStatus = inst.status === 'pendente' ? 'pago' : 'pendente';
                                        await fetchWithAuth(`/api/client-installments/${inst.id}`, {
                                          method: 'PUT',
                                          body: JSON.stringify({ 
                                            status: newStatus,
                                            payment_date: newStatus === 'pago' ? new Date().toISOString().split('T')[0] : null
                                          })
                                        });
                                        fetchClientInstallments();
                                      }}
                                      className={cn("text-[10px] font-bold px-3 py-2 rounded-lg cursor-pointer transition-colors", inst.status === 'pago' ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-500/30" : "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-500/30")}
                                    >
                                      {inst.status === 'pago' ? 'Recebido' : 'Receber'}
                                    </button>
                                    {inst.status === 'pendente' && inst.client_sales?.clients?.phone && (
                                      <a
                                        href={`https://wa.me/${inst.client_sales.clients.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`${getGreeting()}! Olá ${inst.client_sales.clients.name}, lembrete de vencimento da parcela ${String(inst.installment_number).padStart(2, '0')}/${String(inst.client_sales.installment_count || 1).padStart(2, '0')} referente a ${inst.client_sales.description}. Valor: R$ ${Number(inst.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Vencimento: ${formatDateString(inst.due_date)}.`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-green-500 text-white p-2 rounded-lg hover:bg-green-600 shadow-sm transition-colors"
                                        title="WhatsApp"
                                      >
                                        <WhatsAppIcon />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-10 text-gray-400 dark:text-zinc-500">
                              <p>Nenhuma parcela para este mês.</p>
                            </div>
                          )}
                        </div>
                      </Card>
                    </div>
                  </div>
                </>
              )}
              {activeTab === 'work_escalas' && (
                <WorkEscalas fetchWithAuth={fetchWithAuth} finFilter={finFilter} />
              )}

              {activeTab === 'work_messages' && (
                <div className="space-y-6">
                  <Card title="Mensagem em Massa (WhatsApp)" icon={WhatsAppIcon}>
                    <div className="space-y-4">
                      <p className="text-sm text-gray-500 dark:text-zinc-400">
                        Crie uma mensagem padrão para enviar aos seus clientes. Use <span className="font-bold text-indigo-600 dark:text-indigo-400">{'{nome}'}</span> para inserir o nome do cliente automaticamente.
                      </p>
                      
                      <div className="space-y-2">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-zinc-300">Mensagem</label>
                        <textarea
                          value={whatsappMessageTemplate}
                          onChange={(e) => setWhatsappMessageTemplate(e.target.value)}
                          className="w-full px-4 py-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm text-gray-900 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 resize-y min-h-[120px]"
                          placeholder="Olá {nome}, tudo bem?"
                        />
                      </div>

                      <div className="pt-4 border-t border-gray-100 dark:border-white/[0.06]">
                        <div className="flex justify-between items-center mb-4">
                          <h4 className="font-bold text-gray-800 dark:text-zinc-100">Selecione os clientes para enviar:</h4>
                          {sentMessages.length > 0 && (
                            <button
                              onClick={() => setSentMessages([])}
                              className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold"
                            >
                              Reiniciar Envios
                            </button>
                          )}
                        </div>
                        <div className="space-y-3">
                          {clients.length > 0 ? (
                            clients.map(client => {
                              const message = `${getGreeting()}! ` + whatsappMessageTemplate.replace(/{nome}/g, client.name);
                              const whatsappLink = client.phone ? `https://wa.me/${client.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}` : '#';
                              const hasSent = sentMessages.includes(client.id);
                              
                              return (
                                <div key={client.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-gray-50 dark:bg-white/[0.04] rounded-xl border border-gray-100 dark:border-white/[0.06] gap-4">
                                  <div>
                                    <h5 className="font-bold text-gray-800 dark:text-zinc-100">{client.name}</h5>
                                    <p className="text-xs text-gray-500 dark:text-zinc-400">{client.phone || 'Sem telefone'}</p>
                                  </div>
                                  <div className="flex-shrink-0">
                                    <a
                                      href={whatsappLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => {
                                        if (client.phone && !hasSent) {
                                          setSentMessages(prev => [...prev, client.id]);
                                        }
                                      }}
                                      className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-colors",
                                        !client.phone 
                                          ? "bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-zinc-500 cursor-not-allowed pointer-events-none"
                                          : hasSent
                                            ? "bg-gray-200 dark:bg-white/[0.1] text-gray-600 dark:text-zinc-300 hover:bg-gray-300 dark:hover:bg-white/[0.15]"
                                            : "bg-green-500 text-white hover:bg-green-600 shadow-sm"
                                      )}
                                    >
                                      {hasSent ? <CheckCircle2 size={16} /> : <WhatsAppIcon size={16} />}
                                      {hasSent ? 'Enviado' : 'Enviar Mensagem'}
                                    </a>
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <div className="text-center py-6 text-gray-400 dark:text-zinc-500">
                              <p>Nenhum cliente cadastrado.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === 'work_safety' && (
                <Suspense fallback={<div className="flex justify-center p-12"><div className="w-8 h-8 rounded-full border-4 border-emerald-200 dark:border-emerald-500/30 border-t-emerald-600 dark:border-t-emerald-400 animate-spin"></div></div>}>
                  <SafetyReportGenerator fetchWithAuth={fetchWithAuth} />
                </Suspense>
              )}

              {activeTab === 'work_marketing' && (
                <Suspense fallback={<div className="flex justify-center p-12"><div className="w-8 h-8 rounded-full border-4 border-indigo-200 dark:border-indigo-500/30 border-t-indigo-600 dark:border-t-indigo-400 animate-spin"></div></div>}>
                  <MarketingManager fetchWithAuth={fetchWithAuth} />
                </Suspense>
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {payInvoiceModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setPayInvoiceModal(null)}>
          <div className="bg-white dark:bg-[#1c1c1e] border border-transparent dark:border-white/[0.08] rounded-2xl shadow-xl w-full max-w-md flex flex-col max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 md:p-6 border-b border-gray-100 dark:border-white/[0.08] flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-zinc-100">Pagar Fatura</h3>
                <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">{payInvoiceModal.cardName}</p>
              </div>
              <button onClick={() => setPayInvoiceModal(null)} className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 rounded-lg">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 md:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="p-3.5 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 rounded-xl flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 uppercase">Valor Pendente</span>
                <span className="text-base font-bold text-indigo-900 dark:text-indigo-100 tabular-nums">
                  R$ {payInvoiceModal.totalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">Conta Pagadora</label>
                <select
                  value={payInvoiceModal.payingAccountId}
                  onChange={(e) => setPayInvoiceModal({ ...payInvoiceModal, payingAccountId: e.target.value })}
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm text-gray-900 dark:text-zinc-100"
                >
                  <option value="">Selecione a conta corrente ou dinheiro...</option>
                  {finAccounts.filter(a => a.type !== 'credito').map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                  ))}
                </select>
              </div>
              <Input
                label="Data do Pagamento"
                type="date"
                value={payInvoiceModal.paymentDate}
                onChange={(e: any) => setPayInvoiceModal({ ...payInvoiceModal, paymentDate: e.target.value })}
              />
            </div>
            <div className="p-5 md:p-6 flex flex-col sm:flex-row gap-3 border-t border-gray-100 dark:border-white/[0.08] shrink-0">
              <button
                onClick={() => setPayInvoiceModal(null)}
                className="flex-1 py-2.5 bg-gray-100 dark:bg-white/[0.08] text-gray-700 dark:text-zinc-200 font-bold text-xs rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmPayInvoice}
                disabled={!payInvoiceModal.payingAccountId}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                Confirmar Pagamento
              </button>
            </div>
          </div>
        </div>
      )}

      {editingClientInstallment && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-[#1c1c1e] border border-transparent dark:border-white/[0.08] rounded-2xl shadow-xl w-full max-w-md flex flex-col max-h-[85vh]">
            <div className="p-5 md:p-6 border-b border-gray-100 dark:border-white/[0.08] shrink-0">
              <h3 className="text-lg font-bold text-gray-900 dark:text-zinc-100">Editar Parcela</h3>
            </div>
            <div className="p-5 md:p-6 space-y-4 overflow-y-auto flex-1">
              <Input 
                label="Valor" 
                type="number" 
                value={clientInstallmentForm.amount} 
                onChange={(e: any) => setClientInstallmentForm({...clientInstallmentForm, amount: e.target.value})} 
              />
              <Input 
                label="Vencimento" 
                type="date" 
                value={clientInstallmentForm.due_date} 
                onChange={(e: any) => setClientInstallmentForm({...clientInstallmentForm, due_date: e.target.value})} 
              />
              <div className="mb-4">
                <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Status</label>
                <select
                  value={clientInstallmentForm.status}
                  onChange={(e: any) => setClientInstallmentForm({...clientInstallmentForm, status: e.target.value})}
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-gray-900 dark:text-zinc-100"
                >
                  <option value="pendente">Pendente</option>
                  <option value="pago">Pago</option>
                </select>
              </div>
            </div>
            <div className="p-5 md:p-6 flex flex-col sm:flex-row gap-3 border-t border-gray-100 dark:border-white/[0.08] shrink-0">
              <button 
                onClick={() => setEditingClientInstallment(null)}
                className="flex-1 py-2 bg-gray-100 dark:bg-white/[0.08] text-gray-600 dark:text-zinc-300 font-bold rounded-xl"
              >
                Cancelar
              </button>
              <button 
                onClick={handleSaveClientInstallment}
                className="flex-1 py-2 bg-indigo-600 text-white font-bold rounded-xl"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Floating Dock Bottom Navigation */}
      <FloatingDockNav
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        onQuickCreateTask={handleQuickCreateTask}
        onQuickAddNote={handleAddQuickNote}
        onOpenCoverCustomizer={
          activeModule === 'home' ? () => setCoverCustomizerOpen(true) : undefined
        }
        onExportPDF={handleGlobalExport}
        onLogout={onLogout}
      />
    </div>
  );
}
