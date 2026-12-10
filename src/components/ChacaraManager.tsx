import React from 'react';
const { useState, useEffect, useRef, useMemo, useCallback } = React;
import { createPortal } from 'react-dom';
import { 
  Users, 
  Zap, 
  Settings as SettingsIcon, 
  Plus, 
  Trash2, 
  Edit2, 
  Save, 
  MessageCircle, 
  Calendar,
  DollarSign,
  ArrowRight,
  Download,
  Filter,
  CheckCircle,
  XCircle,
  Check,
  Search,
  History,
  PlusCircle,
  Shield,
  Briefcase,
  Layers,
  PieChart,
  CheckCircle2,
  FileText,
  AlertCircle,
  Eye,
  FileDown,
  Share2,
  Droplets,
  User,
  UserPlus,
  Phone,
  Power,
  X,
  Gauge,
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Banknote,
  MessageSquare,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import jsPDF from 'jspdf';
import * as htmlToImage from 'html-to-image';
import autoTable from 'jspdf-autotable';
import { ChacaraUser, ChacaraBill, ChacaraSettings } from '../types';
import { ChacaraFinanceDashboard } from './ChacaraFinanceDashboard';
import { WhatsAppIcon, getGreeting } from '../MainApp';
import { cn } from '../lib/utils';
import { PdfService } from '../lib/PdfService';
import { useDialog } from './DialogContext';
import { StrictFinanceDashboard } from './StrictFinanceDashboard';
import { useTheme } from './ThemeContext';
import {
  computeBillCategoryValues,
  computeBillSaveTotals,
  generateChacaraLancamentos,
  getLocalTodayStr,
  normalizeDateStr,
  toCents,
  fromCents,
} from '../lib/chacaraFinance';
import {
  PriorPendingDebit,
  buildChacaraBillWhatsAppMessage,
  calculateBillWithSelectedDebits,
  computeChacaraBillDatesFromCompetence,
  formatMonthReferenceLabel,
  formatPtBrCurrencyValue,
  getResidentPriorPendingDebits,
} from '../lib/chacaraBillingWhatsApp';

interface ChacaraManagerProps {
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  activeTab: string;
  onDataUpdate?: () => void;
  setActiveTab?: (tab: string) => void;
}

const Card = ({ children, title, icon: Icon, className = "" }: { children: React.ReactNode, title?: string, icon?: any, key?: any, className?: string }) => (
  <div className={cn("bg-white dark:bg-[#141416] rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs overflow-hidden mb-6 transition-all hover:border-slate-300 dark:hover:border-zinc-700", className)}>
    {title && (
      <div className="px-5 md:px-6 py-3.5 md:py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/60 dark:bg-zinc-900/60">
        <div className="flex items-center gap-2.5">
          {Icon && <Icon size={18} className="text-slate-700 dark:text-zinc-300" />}
          <h3 className="font-bold text-slate-900 dark:text-zinc-100 text-sm tracking-tight">{title}</h3>
        </div>
      </div>
    )}
    <div className="p-5 md:p-6">
      {children}
    </div>
  </div>
);

const formatWAPhone = (phone: string) => {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 11) {
    return '55' + cleaned;
  }
  return cleaned;
};

const normalizeSearchText = (text: string | null | undefined): string => {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

const extractDigits = (text: string | null | undefined): string => {
  if (!text) return '';
  return text.toString().replace(/\D/g, '');
};

export const cleanAddressNumber = (val: string | number | null | undefined): string => {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  // Remove "Rua", "Casa", "Alameda", "Lote", "Lt", "Chácara", "Quadra", "Qd", "Nº", "No", etc.
  str = str.replace(/\b(rua|casa|alameda|lote|lt|chacara|chácara|quadra|qd|nº|no|num|numero|número)\b/gi, '');
  str = str.replace(/^(r\.|c\.|lt\.|qd\.|n\.|no\.)\s*/gi, '');
  str = str.replace(/^(rua|casa|r|c)\s*[:\-.]?\s*/i, '');
  str = str.replace(/^[\s:\-./,]+|[\s:\-./,]+$/g, '').trim();
  return str;
};

const getFirstName = (fullName: string | null | undefined): string => {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const prefixes = ['sr.', 'sr', 'sra.', 'sra', 'dr.', 'dr', 'dra.', 'dra', 'dona', 'seu'];
  if (parts.length > 1 && prefixes.includes(parts[0].toLowerCase())) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
};

const MonthYearPicker = ({ 
  year, 
  month, 
  onSelect
}: { 
  year: string, 
  month: string, 
  onSelect: (y: string, m: string) => void
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(year === 'all' ? new Date().getFullYear().toString() : year);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const months = [
    { id: '01', label: 'jan' }, { id: '02', label: 'fev' }, { id: '03', label: 'mar' }, { id: '04', label: 'abr' },
    { id: '05', label: 'mai' }, { id: '06', label: 'jun' }, { id: '07', label: 'jul' }, { id: '08', label: 'ago' },
    { id: '09', label: 'set' }, { id: '10', label: 'out' }, { id: '11', label: 'nov' }, { id: '12', label: 'dez' }
  ];

  const getLabel = () => {
    if (year === 'all' && month === 'all') return 'Todos os Períodos';
    if (year === 'all') return months.find(m => m.id === month)?.label || month;
    if (month === 'all') return year;
    const monthLabel = months.find(m => m.id === month)?.label || month;
    return `${monthLabel} de ${year}`;
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 px-4 py-2 bg-white dark:bg-[#141416] border border-gray-200 dark:border-zinc-800 rounded-xl text-xs font-medium hover:border-indigo-300 dark:hover:border-indigo-500/50 transition-all shadow-sm group"
      >
        <Filter size={14} className="text-gray-400 group-hover:text-indigo-500" />
        <span className="text-gray-700 dark:text-zinc-200 min-w-[100px] text-left">{getLabel()}</span>
        <Calendar size={14} className="text-gray-400 group-hover:text-indigo-500" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute top-full left-0 mt-2 bg-white dark:bg-[#141416] border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-2xl z-50 p-4 min-w-[260px]"
          >
            <div className="flex items-center justify-between mb-4 bg-gray-50/80 dark:bg-zinc-900/80 p-2 rounded-xl">
              <button 
                onClick={() => setViewYear((parseInt(viewYear) - 1).toString())}
                className="p-1.5 hover:bg-white dark:hover:bg-zinc-800 rounded-lg transition-all text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-95"
              >
                <ArrowRight size={16} className="rotate-180" />
              </button>
              <span className="font-black text-gray-800 dark:text-zinc-100 text-sm tracking-tight">{viewYear}</span>
              <button 
                onClick={() => setViewYear((parseInt(viewYear) + 1).toString())}
                className="p-1.5 hover:bg-white dark:hover:bg-zinc-800 rounded-lg transition-all text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-95"
              >
                <ArrowRight size={16} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {months.map((m) => {
                const isActive = month === m.id && year === viewYear;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      onSelect(viewYear, m.id);
                      setIsOpen(false);
                    }}
                    className={cn(
                      "py-2 rounded-xl text-[10px] font-black transition-all border uppercase tracking-wider",
                      isActive 
                        ? "bg-[#007bff] text-white border-[#007bff] shadow-md scale-105" 
                        : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-100/50 dark:border-zinc-800 hover:border-indigo-100 hover:bg-indigo-50/50 dark:hover:bg-zinc-800"
                    )}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-50 dark:border-zinc-800">
              <button
                onClick={() => {
                  onSelect('all', 'all');
                  setIsOpen(false);
                }}
                className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 uppercase tracking-widest px-2"
              >
                Limpar
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  onSelect(now.getFullYear().toString(), (now.getMonth() + 1).toString().padStart(2, '0'));
                  setIsOpen(false);
                }}
                className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 uppercase tracking-widest px-2"
              >
                Este mês
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const ChacaraManager: React.FC<ChacaraManagerProps> = ({ fetchWithAuth, activeTab, onDataUpdate, setActiveTab }) => {
  const { confirm: dialogConfirm, alert: dialogAlert, askOptions, preview, toast } = useDialog();
  const { themeMode, setThemeMode } = useTheme();
  const [users, setUsers] = useState<ChacaraUser[]>([]);
  const [bills, setBills] = useState<ChacaraBill[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [settings, setSettings] = useState<ChacaraSettings>({
    id: 1,
    default_kwh: 0.95,
    default_water_value: 5.00,
    default_water_service_fee: 0,
    default_apportionment_value: 20.00,
    default_due_day: 10,
    default_reading_day: 5,
    reserve_fund_value: 50.00,
    default_month_reference: ''
  });

  // Form States
  const [userForm, setUserForm] = useState({ 
    name: '', 
    street: '',
    house_number: '',
    cpf: '',
    phone: '', 
    has_energy: true, 
    has_water: true, 
    energy_meters_count: 1, 
    water_meters_count: 1,
    energy_active: true,
    water_active: true,
    energy_meter_statuses: [true] as boolean[],
    water_meter_statuses: [true] as boolean[]
  });
  const [editingUser, setEditingUser] = useState<ChacaraUser | null>(null);
  const [showUserForm, setShowUserForm] = useState(false);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [billUserSearch, setBillUserSearch] = useState('');
  const [userServiceFilter, setUserServiceFilter] = useState<'all' | 'energy' | 'water' | 'inactive'>('all');
  const [userSortField, setUserSortField] = useState<'name' | 'street' | 'house_number' | 'cpf' | 'phone'>('name');
  const [userSortOrder, setUserSortOrder] = useState<'asc' | 'desc'>('asc');
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(10);
  const userFormRef = useRef<HTMLDivElement>(null);

  const toggleUserSort = (field: 'name' | 'street' | 'house_number' | 'cpf' | 'phone') => {
    if (userSortField === field) {
      setUserSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setUserSortField(field);
      setUserSortOrder('asc');
    }
  };
  
  const [billForm, setBillForm] = useState({
    user_id: '',
    month_reference: getLocalTodayStr().slice(0, 7), // YYYY-MM
    reading_date: '',
    due_date: '',
    // Energy
    prev_reading: 0,
    curr_reading: 0,
    prev_reading_2: 0,
    curr_reading_2: 0,
    kwh_value: 0,
    // Water
    water_prev_reading: 0,
    water_curr_reading: 0,
    water_prev_reading_2: 0,
    water_curr_reading_2: 0,
    water_value: 0,
    water_service_fee: 0,
    // Apportionment
    apportionment_value: 0,
    include_apportionment: true,
    
    include_reserve_fund: true,
    status: 'pending' as 'pending' | 'paid',
    payment_date: '',
    energy_readings: [] as { prev: number; curr: number }[],
    water_readings: [] as { prev: number; curr: number }[],
    observations: ''
  });
  const [editingBill, setEditingBill] = useState<ChacaraBill | null>(null);
  
  const [expenseForm, setExpenseForm] = useState({
    month_reference: getLocalTodayStr().slice(0, 7),
    description: '',
    category: 'manutencao',
    amount: 0,
    date: getLocalTodayStr(),
    receipt_url: ''
  });
  const [editingExpense, setEditingExpense] = useState<any | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [whatsappChacaraTemplate, setWhatsappChacaraTemplate] = useState(() => localStorage.getItem('whatsappChacaraTemplate') || 'Olá {nome}, tudo bem?');
  const [sentChacaraMessages, setSentChacaraMessages] = useState<string[]>([]);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const [filterMonth, setFilterMonth] = useState(() => getLocalTodayStr().slice(0, 7));
  const [searchBill, setSearchBill] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid' | 'partial'>('all');
  const [paymentDateModal, setPaymentDateModal] = useState<{isOpen: boolean, bill: ChacaraBill | null, date: string, amountPaid: number, paidCategories: Record<string, boolean>, isDivergent: boolean}>({isOpen: false, bill: null, date: '', amountPaid: 0, paidCategories: {}, isDivergent: false});
  const [pendingDetailsModal, setPendingDetailsModal] = useState<{isOpen: boolean, user: ChacaraUser | null}>({isOpen: false, user: null});
  const [invoiceDetailsModal, setInvoiceDetailsModal] = useState<{isOpen: boolean, bill: ChacaraBill | null}>({isOpen: false, bill: null});
  const [whatsappDebitsModal, setWhatsappDebitsModal] = useState<{
    isOpen: boolean;
    bill: ChacaraBill | null;
    user: ChacaraUser | null;
    debits: PriorPendingDebit[];
    selectedBillIds: number[];
  }>({
    isOpen: false,
    bill: null,
    user: null,
    debits: [],
    selectedBillIds: [],
  });
  const [highlightedBillId, setHighlightedBillId] = useState<number | null>(null);
  const [pendingSearch, setPendingSearch] = useState('');
  const [pendingSort, setPendingSort] = useState<'name' | 'balance'>('name');
  const [historySort, setHistorySort] = useState<{
    field: 'default' | 'name' | 'energy' | 'water' | 'total' | 'status';
    dir: 'asc' | 'desc';
  }>({ field: 'default', dir: 'asc' });
  const [detailsYearFilter, setDetailsYearFilter] = useState<string>('all');
  const [detailsMonthFilter, setDetailsMonthFilter] = useState<string>('all');
  const modalContentRef = useRef<HTMLDivElement>(null);
  const hasInitializedMonthRef = useRef(false);

  const exportPendingDetailsToPDF = async (ref: React.RefObject<HTMLDivElement>, fileName: string, action: 'save' | 'share' = 'save', shareText?: string) => {
    if (!ref.current) return;
    const element = ref.current;
    
    // Show preview first (PdfPreviewModal clones the element and applies its own cleaning)
    const pdfAction = await preview(element, 'Visualização do Extrato');
    if (!pdfAction) return;

    setIsGeneratingPdf(true);
    // Give a small delay for the preview modal to fully close
    await new Promise(resolve => setTimeout(resolve, 400));
    
    let container: HTMLDivElement | null = null;
    try {
      // Create a temporary container for the clone
      container = document.createElement('div');
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.top = '0';
      container.style.width = '1000px';
      container.style.backgroundColor = 'white';
      document.body.appendChild(container);

      // Clone the element for export
      const clone = element.cloneNode(true) as HTMLElement;
      clone.classList.add('report-view');
      
      // Force the clone to show all content without scrolling
      const scrollable = clone.querySelector('.report-container');
      if (scrollable) {
        (scrollable as HTMLElement).style.height = 'auto';
        (scrollable as HTMLElement).style.maxHeight = 'none';
        (scrollable as HTMLElement).style.overflow = 'visible';
      }
      
      clone.style.height = 'auto';
      clone.style.maxHeight = 'none';
      clone.style.overflow = 'visible';
      
      // Remove interactive elements from clone
      const interactive = clone.querySelectorAll('button, .action-exclude, .no-export');
      interactive.forEach(el => (el as HTMLElement).style.display = 'none');
      
      // Ensure "show-on-export" elements are visible
      const exportOnly = clone.querySelectorAll('.show-on-export');
      exportOnly.forEach(el => (el as HTMLElement).style.display = 'block');

      container.appendChild(clone);

      await PdfService.exportToPDF(clone, fileName, 'p', pdfAction, shareText);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      // Cleanup
      if (container && document.body.contains(container)) {
        document.body.removeChild(container);
      }
      // Ensure state is reset even if user navigated away or error occurred
      setTimeout(() => setIsGeneratingPdf(false), 100);
    }
  };

  const invoiceModalRef = useRef<HTMLDivElement>(null);

  const calculateBillCategories = (bill: ChacaraBill) => computeBillCategoryValues(bill);

  const [settingsForm, setSettingsForm] = useState<ChacaraSettings>(settings);

  const selectedUserForBill = users.find(u => u.id === Number(billForm.user_id));
  const showEnergy = selectedUserForBill ? (selectedUserForBill.has_energy !== false && selectedUserForBill.energy_active !== false) : true;
  const showWater = selectedUserForBill ? (selectedUserForBill.has_water !== false && selectedUserForBill.water_active !== false) : true;

  const filteredBills = bills.filter(bill => {
    if (filterMonth && bill.month_reference !== filterMonth) return false;
    
    if (statusFilter !== 'all' && bill.status !== statusFilter) return false;
    
    if (searchBill && searchBill.trim()) {
      const user = users.find(u => u.id === bill.chacara_user_id);
      
      const queryNorm = normalizeSearchText(searchBill);
      const queryTokens = queryNorm.split(/\s+/).filter(Boolean);
      if (queryTokens.length === 0) return true;

      // User attributes
      const userNameNorm = normalizeSearchText(user?.name);
      const userPhoneNorm = normalizeSearchText(user?.phone);
      const userPhoneDigits = extractDigits(user?.phone);
      const userStreetNorm = normalizeSearchText(user?.street || user?.rua);
      const userHouseNorm = normalizeSearchText(user?.house_number || user?.casa);
      const userHouseDigits = extractDigits(user?.house_number || user?.casa);
      const userCpfNorm = normalizeSearchText(user?.cpf);
      const userCpfDigits = extractDigits(user?.cpf);

      // Bill energy & water calculations
      const energyReadings = bill.energy_readings || [];
      const waterReadings = bill.water_readings || [];
      const energyConsumption = energyReadings.length > 0
        ? energyReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
        : (bill.curr_reading - bill.prev_reading) + ((bill.curr_reading_2 || 0) - (bill.prev_reading_2 || 0));
      const energyTotal = energyConsumption * bill.kwh_value;

      const waterConsumption = waterReadings.length > 0
        ? waterReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
        : (bill.water_curr_reading || 0) - (bill.water_prev_reading || 0) + ((bill.water_curr_reading_2 || 0) - (bill.water_prev_reading_2 || 0));
      const waterTotal = waterConsumption * (bill.water_value || 0);

      // Financial representations (dot, comma, integers, formatted)
      const billTotalFixed2 = bill.total.toFixed(2);
      const billTotalPtBr = bill.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const billTotalInt = Math.floor(bill.total).toString();

      const energyTotalPtBr = energyTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const waterTotalPtBr = waterTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      // Month info in pt-BR
      let monthName = '';
      let monthNumber = '';
      let yearNumber = '';
      if (bill.month_reference && bill.month_reference.includes('-')) {
        const [y, m] = bill.month_reference.split('-');
        yearNumber = y;
        monthNumber = m;
        try {
          monthName = normalizeSearchText(new Date(Number(y), Number(m) - 1).toLocaleString('pt-BR', { month: 'long' }));
        } catch (_) {}
      }

      const statusText = bill.status === 'paid' ? 'pago paga liquidado' : bill.status === 'partial' ? 'parcial' : 'pendente pendencia aberto receber';

      // Chacara & Address aliases
      const addressAliases = [
        userStreetNorm,
        userHouseNorm ? `casa ${userHouseNorm}` : '',
        userHouseNorm ? `chacara ${userHouseNorm}` : '',
        userHouseNorm ? `lote ${userHouseNorm}` : '',
        userHouseNorm ? `n ${userHouseNorm}` : '',
        userHouseNorm ? `num ${userHouseNorm}` : '',
        userHouseNorm ? 'casa' : '',
        userHouseNorm ? 'chacara' : '',
        userHouseNorm ? 'lote' : ''
      ].filter(Boolean).join(' ');

      const combinedSearchBlock = [
        userNameNorm,
        userPhoneNorm,
        userStreetNorm,
        userHouseNorm,
        userCpfNorm,
        addressAliases,
        billTotalFixed2,
        billTotalPtBr,
        `r$ ${billTotalPtBr}`,
        `r$${billTotalPtBr}`,
        billTotalInt,
        `energia ${energyTotalPtBr}`,
        `agua ${waterTotalPtBr}`,
        monthName,
        `${monthNumber}/${yearNumber}`,
        bill.month_reference,
        statusText,
        bill.id.toString(),
        user?.id ? `id ${user.id}` : ''
      ].join(' ');

      return queryTokens.every(token => {
        const cleanToken = token.replace(/^(r\$|rs|\$)/i, '').trim() || token;
        const tokenDigits = extractDigits(token);

        // Substring match in the full normalized bill block
        if (combinedSearchBlock.includes(token) || combinedSearchBlock.includes(cleanToken)) {
          return true;
        }

        // Match CPF digits (min 3 digits)
        if (tokenDigits.length >= 3 && userCpfDigits && userCpfDigits.includes(tokenDigits)) {
          return true;
        }

        // Match Phone digits (min 3 digits)
        if (tokenDigits.length >= 3 && userPhoneDigits && userPhoneDigits.includes(tokenDigits)) {
          return true;
        }

        // Match House / Chácara number
        if (userHouseDigits && userHouseDigits === tokenDigits) {
          return true;
        }

        // Match numerical amount (bill total, energy, or water)
        const parsedToken = parseFloat(cleanToken.replace(',', '.'));
        if (!isNaN(parsedToken) && parsedToken > 0) {
          if (Math.abs(bill.total - parsedToken) < 0.01) return true;
          if (!cleanToken.includes('.') && !cleanToken.includes(',') && Math.floor(bill.total) === Math.floor(parsedToken)) {
            return true;
          }
          if (Math.abs(energyTotal - parsedToken) < 0.01) return true;
          if (Math.abs(waterTotal - parsedToken) < 0.01) return true;
        }

        return false;
      });
    }
    return true;
  });

  const totalToPayCents = filteredBills.reduce((acc, bill) => acc + toCents(bill.total), 0);
  const totalPaidCents = filteredBills.reduce(
    (acc, bill) => acc + (bill.status === 'paid' ? toCents(bill.total) : Math.min(toCents(bill.total), toCents(bill.amount_paid || 0))),
    0
  );
  const totalToPay = fromCents(totalToPayCents);
  const totalPaid = fromCents(totalPaidCents);
  const totalPending = fromCents(Math.max(0, totalToPayCents - totalPaidCents));

  const filteredMonthExpenses = expenses.filter(e => !filterMonth || e.month_reference === filterMonth);
  const totalCompetenceExpensesCents = filteredMonthExpenses.reduce((sum, e) => sum + toCents(e.amount || 0), 0);
  const totalCompetenceExpenses = fromCents(totalCompetenceExpensesCents);
  const balanceAfterExpenses = fromCents(totalPaidCents - totalCompetenceExpensesCents);

  const statsBills = bills.filter(bill => !filterMonth || bill.month_reference === filterMonth);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [usersRes, billsRes, settingsRes, expensesRes] = await Promise.all([
        fetchWithAuth('/api/chacara/users'),
        fetchWithAuth('/api/chacara/bills'),
        fetchWithAuth('/api/chacara/settings'),
        fetchWithAuth('/api/chacara/expenses')
      ]);

      const processRes = async (res: Response, name: string) => {
        if (!res.ok) {
          console.error(`Error fetching ${name}:`, res.status);
          return null;
        }
        const text = await res.text();
        try {
          return JSON.parse(text);
        } catch (e) {
          console.error(`Error parsing JSON for ${name}. Status: ${res.status}. Text:`, text.substring(0, 100));
          return null;
        }
      };

      const usersData = await processRes(usersRes, 'users');
      if (usersData) setUsers(Array.isArray(usersData) ? usersData : []);

      const billsData = await processRes(billsRes, 'bills');
      if (billsData) setBills(Array.isArray(billsData) ? billsData : []);

      const expsData = await processRes(expensesRes, 'expenses');
      if (expsData) setExpenses(Array.isArray(expsData) ? expsData : []);

      const sData = await processRes(settingsRes, 'settings');
      if (sData) {
        setSettings(sData);
        setSettingsForm(sData);
        
        // Apply default month reference ONLY on initial mount so user's active filter never snaps back
        if (!hasInitializedMonthRef.current) {
          hasInitializedMonthRef.current = true;
          if (!editingBill && !billForm.user_id) {
            const initialMonthRef = sData.default_month_reference || getLocalTodayStr().slice(0, 7);
            const { monthReference, readingDate, dueDate } = computeChacaraBillDatesFromCompetence(
              initialMonthRef,
              sData.default_reading_day,
              sData.default_due_day
            );
            setBillForm(prev => ({
              ...prev,
              month_reference: monthReference,
              reading_date: readingDate,
              due_date: dueDate
            }));
          }
          if (sData.default_month_reference) {
            setFilterMonth(sData.default_month_reference);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching chacara data:', error);
    }
  };

  const handleUserPhoneChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 11);
    let formatted = digits;
    if (digits.length > 2) {
      formatted = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    if (digits.length > 7) {
      formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    setUserForm(prev => ({ ...prev, phone: formatted }));
  };

  const handleUserCpfChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 11);
    let formatted = digits;
    if (digits.length > 3) {
      formatted = `${digits.slice(0, 3)}.${digits.slice(3)}`;
    }
    if (digits.length > 6) {
      formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    }
    if (digits.length > 9) {
      formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
    }
    setUserForm(prev => ({ ...prev, cpf: formatted }));
  };

  const handleCancelEditUser = () => {
    setEditingUser(null);
    setShowUserForm(false);
    setUserForm({ 
      name: '', 
      street: '',
      house_number: '',
      cpf: '',
      phone: '', 
      has_energy: true, 
      has_water: true, 
      energy_meters_count: 1, 
      water_meters_count: 1,
      energy_active: true,
      water_active: true,
      energy_meter_statuses: [true],
      water_meter_statuses: [true]
    });
  };

  const handleSaveUser = async () => {
    if (!userForm.name.trim()) {
      dialogAlert('O nome do morador/usuário é obrigatório.');
      return;
    }
    if (!userForm.phone.trim()) {
      dialogAlert('O telefone/WhatsApp é obrigatório.');
      return;
    }

    setIsSavingUser(true);
    try {
      const method = editingUser ? 'PUT' : 'POST';
      const url = editingUser ? `/api/chacara/users/${editingUser.id}` : '/api/chacara/users';
      const res = await fetchWithAuth(url, {
        method,
        body: JSON.stringify({
          ...userForm,
          name: userForm.name.trim(),
          street: cleanAddressNumber(userForm.street),
          house_number: cleanAddressNumber(userForm.house_number),
          cpf: userForm.cpf.trim(),
          phone: userForm.phone.trim(),
          energy_meter_statuses: userForm.energy_meter_statuses,
          water_meter_statuses: userForm.water_meter_statuses
        })
      });

      if (res.ok) {
        setUserForm({ 
          name: '', 
          street: '',
          house_number: '',
          cpf: '',
          phone: '', 
          has_energy: true, 
          has_water: true, 
          energy_meters_count: 1, 
          water_meters_count: 1,
          energy_active: true,
          water_active: true,
          energy_meter_statuses: [true],
          water_meter_statuses: [true]
        });
        setEditingUser(null);
        setShowUserForm(false);
        await fetchData();
        if (onDataUpdate) onDataUpdate();
        dialogAlert(editingUser ? 'Morador atualizado com sucesso!' : 'Morador cadastrado com sucesso!');
      } else {
        const errorData = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar morador: ${errorData.message || JSON.stringify(errorData)}`);
      }
    } catch (error) {
      console.error('Error saving user:', error);
      dialogAlert('Erro ao salvar morador. Verifique o console para mais detalhes.');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleDeleteUser = async (id: number) => {
    if (!(await dialogConfirm('Deseja realmente excluir este usuário?'))) return;
    try {
      const res = await fetchWithAuth(`/api/chacara/users/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
        if (onDataUpdate) onDataUpdate();
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao excluir usuário: ${err.message || 'Erro desconhecido'}`);
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      dialogAlert('Erro de conexão ao excluir usuário.');
    }
  };

  const handleUserSelectForBill = (userId: string) => {
    const user = users.find(u => u.id === Number(userId));
    if (user) {
      const currentMonthRef = billForm.month_reference || getLocalTodayStr().slice(0, 7);
      const {
        monthReference: normalizedMonthRef,
        readingDate: computedReadingDate,
        dueDate: computedDueDate
      } = computeChacaraBillDatesFromCompetence(
        currentMonthRef,
        settings.default_reading_day,
        settings.default_due_day
      );

      // Initialize energy readings - ONLY ACTIVE METERS
      const energyReadings = [];
      const energyCount = user.energy_meters_count || 1;
      const energyStatuses = user.energy_meter_statuses || [];
      const isEnergyGlobalActive = user.has_energy !== false && user.energy_active !== false;

      if (isEnergyGlobalActive) {
        for (let i = 0; i < energyCount; i++) {
          const isMeterActive = energyStatuses[i] !== false;
          if (!isMeterActive) continue; // Skip deactivated meter

          let prev = 0;
          if (user.energy_readings && user.energy_readings[i]) {
            prev = user.energy_readings[i].curr;
          } else if (i === 0) {
            prev = user.last_reading || 0;
          } else if (i === 1) {
            prev = user.last_reading_2 || 0;
          }
          energyReadings.push({ meter_index: i, prev, curr: 0 });
        }
      }

      // Initialize water readings - ONLY ACTIVE METERS
      const waterReadings = [];
      const waterCount = user.water_meters_count || 1;
      const waterStatuses = user.water_meter_statuses || [];
      const isWaterGlobalActive = user.has_water !== false && user.water_active !== false;

      if (isWaterGlobalActive) {
        for (let i = 0; i < waterCount; i++) {
          const isMeterActive = waterStatuses[i] !== false;
          if (!isMeterActive) continue; // Skip deactivated meter

          let prev = 0;
          if (user.water_readings && user.water_readings[i]) {
            prev = user.water_readings[i].curr;
          } else if (i === 0) {
            prev = user.last_water_reading || 0;
          } else if (i === 1) {
            prev = user.last_water_reading_2 || 0;
          }
          waterReadings.push({ meter_index: i, prev, curr: 0 });
        }
      }

      setBillForm({
        ...billForm,
        user_id: userId,
        prev_reading: energyReadings[0]?.prev || 0,
        prev_reading_2: energyReadings[1]?.prev || 0,
        curr_reading: 0,
        curr_reading_2: 0,
        kwh_value: settings.default_kwh,
        water_prev_reading: waterReadings[0]?.prev || 0,
        water_prev_reading_2: waterReadings[1]?.prev || 0,
        water_curr_reading: 0,
        water_curr_reading_2: 0,
        water_value: settings.default_water_value,
        water_service_fee: settings.default_water_service_fee || 0,
        apportionment_value: settings.default_apportionment_value,
        include_apportionment: true,
        include_reserve_fund: true,
        reading_date: computedReadingDate,
        due_date: computedDueDate,
        month_reference: normalizedMonthRef,
        energy_readings: energyReadings,
        water_readings: waterReadings
      });
    } else {
      dialogAlert('Usuário não encontrado.');
    }
  };

  const handleClearBillForm = () => {
    const { monthReference, readingDate, dueDate } = computeChacaraBillDatesFromCompetence(
      settings.default_month_reference || getLocalTodayStr().slice(0, 7),
      settings.default_reading_day,
      settings.default_due_day
    );
    setBillForm({
      user_id: '',
      month_reference: monthReference,
      reading_date: readingDate,
      due_date: dueDate,
      prev_reading: 0,
      curr_reading: 0,
      prev_reading_2: 0,
      curr_reading_2: 0,
      kwh_value: settings.default_kwh,
      water_prev_reading: 0,
      water_curr_reading: 0,
      water_prev_reading_2: 0,
      water_curr_reading_2: 0,
      water_value: settings.default_water_value,
      water_service_fee: settings.default_water_service_fee || 0,
      apportionment_value: settings.default_apportionment_value,
      include_apportionment: true,
      include_reserve_fund: true,
      status: 'pending',
      payment_date: '',
      energy_readings: [],
      water_readings: [],
      observations: ''
    });
    setEditingBill(null);
  };

  const handleSaveBill = async () => {
    console.log('DEBUG: handleSaveBill - users:', users);
    console.log('DEBUG: handleSaveBill - billForm.user_id:', billForm.user_id);
    const user = users.find(u => u.id === Number(billForm.user_id));
    console.log('DEBUG: handleSaveBill - found user:', user);
    const hasEnergy = user ? (user.has_energy !== false && user.energy_active !== false) : true;
    const hasWater = user ? (user.has_water !== false && user.water_active !== false) : true;

    if (!billForm.user_id) {
      dialogAlert('Selecione um usuário.');
      return;
    }

    if (hasEnergy && (!billForm.energy_readings || billForm.energy_readings.length === 0 || billForm.energy_readings[0].curr === undefined || billForm.energy_readings[0].curr === null)) {
      dialogAlert('Leitura atual de energia é obrigatória.');
      return;
    }

    if (hasWater && (!billForm.water_readings || billForm.water_readings.length === 0 || billForm.water_readings[0].curr === undefined || billForm.water_readings[0].curr === null)) {
      dialogAlert('Leitura atual de água é obrigatória.');
      return;
    }

    const consumption = billForm.energy_readings.reduce((acc, r) => acc + (r.curr - r.prev), 0);
    const waterConsumption = billForm.water_readings.reduce((acc, r) => acc + (r.curr - r.prev), 0);

    // Validation
    for (let i = 0; i < billForm.energy_readings.length; i++) {
      if (hasEnergy && billForm.energy_readings[i].curr < billForm.energy_readings[i].prev) {
        dialogAlert(`A leitura atual de energia (Padrão ${i + 1}) não pode ser menor que a anterior.`);
        return;
      }
    }
    for (let i = 0; i < billForm.water_readings.length; i++) {
      if (hasWater && billForm.water_readings[i].curr < billForm.water_readings[i].prev) {
        dialogAlert(`A leitura atual de água (Hidrômetro ${i + 1}) não pode ser menor que a anterior.`);
        return;
      }
    }

    const saveTotals = computeBillSaveTotals({
      energyKwh: consumption,
      kwhValue: billForm.kwh_value,
      hasEnergy,
      waterM3: waterConsumption,
      waterValue: billForm.water_value,
      hasWater,
      waterServiceFee: billForm.water_service_fee || 0,
      apportionmentValue: billForm.apportionment_value,
      includeApportionment: billForm.include_apportionment,
      reserveFundValue: settings.reserve_fund_value,
      includeReserveFund: billForm.include_reserve_fund,
    });
    const apportionment = saveTotals.apportionment;
    const reserveFund = saveTotals.reserveFund;
    const waterServiceFee = saveTotals.waterServiceFee;
    const total = saveTotals.total;

    const fallbackDates = computeChacaraBillDatesFromCompetence(
      billForm.month_reference || getLocalTodayStr().slice(0, 7),
      settings.default_reading_day,
      settings.default_due_day
    );

    const payload = {
      ...billForm,
      month_reference: billForm.month_reference || fallbackDates.monthReference,
      reading_date: billForm.reading_date || fallbackDates.readingDate,
      due_date: billForm.due_date || fallbackDates.dueDate,
      chacara_user_id: Number(billForm.user_id),
      reserve_fund: reserveFund,
      water_service_fee: waterServiceFee,
      total: total,
      // Fallback for old columns
      prev_reading: billForm.energy_readings[0]?.prev || 0,
      curr_reading: billForm.energy_readings[0]?.curr || 0,
      prev_reading_2: billForm.energy_readings[1]?.prev || 0,
      curr_reading_2: billForm.energy_readings[1]?.curr || 0,
      water_prev_reading: billForm.water_readings[0]?.prev || 0,
      water_curr_reading: billForm.water_readings[0]?.curr || 0,
      water_prev_reading_2: billForm.water_readings[1]?.prev || 0,
      water_curr_reading_2: billForm.water_readings[1]?.curr || 0
    };

    try {
      const method = editingBill ? 'PUT' : 'POST';
      const url = editingBill ? `/api/chacara/bills/${editingBill.id}` : '/api/chacara/bills';
      const res = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const savedBill = await res.json();
        const wasEditing = !!editingBill;
        const targetId = savedBill.id;
        
        handleClearBillForm();
        // Update filter to show the month of the newly saved bill
        setFilterMonth(payload.month_reference);
        fetchData();
        if (onDataUpdate) onDataUpdate();
        
        sendWhatsApp(savedBill);
        setHighlightedBillId(targetId);
      } else {
        const errorData = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar conta: ${errorData.message || JSON.stringify(errorData)}`);
      }
    } catch (error) {
      console.error('Error saving bill:', error);
      dialogAlert('Erro ao salvar conta. Verifique o console para mais detalhes.');
    }
  };

  const handleDeleteBill = async (id: number) => {
    if (!(await dialogConfirm('Deseja realmente excluir este lançamento?'))) return;
    try {
      const res = await fetchWithAuth(`/api/chacara/bills/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
        if (onDataUpdate) onDataUpdate();
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao excluir lançamento: ${err.message || 'Erro desconhecido'}`);
      }
    } catch (error) {
      console.error('Error deleting bill:', error);
      dialogAlert('Erro de conexão ao excluir lançamento.');
    }
  };

  const handleSaveExpense = async () => {
    if (!expenseForm.description || !expenseForm.amount) {
      dialogAlert('Preencha a descrição e o valor da despesa.');
      return;
    }

    try {
      const url = editingExpense ? `/api/chacara/expenses/${editingExpense.id}` : '/api/chacara/expenses';
      const method = editingExpense ? 'PUT' : 'POST';
      
      const res = await fetchWithAuth(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expenseForm)
      });
      
      if (res.ok) {
        setExpenseForm({
          month_reference: filterMonth || getLocalTodayStr().slice(0, 7),
          description: '',
          category: 'manutencao',
          amount: 0,
          date: getLocalTodayStr(),
          receipt_url: ''
        });
        setEditingExpense(null);
        fetchData();
        if (onDataUpdate) onDataUpdate();
        toast('Despesa salva!');
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar despesa: ${err.message || 'Erro desconhecido'}`);
      }
    } catch (error) {
      console.error('Error saving expense:', error);
      dialogAlert('Erro de conexão ao salvar despesa.');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!(await dialogConfirm('Tem certeza que deseja excluir esta despesa?'))) return;
    try {
      const res = await fetchWithAuth(`/api/chacara/expenses/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
        if (onDataUpdate) onDataUpdate();
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao excluir despesa: ${err.message || 'Erro desconhecido'}`);
      }
    } catch (error) {
      console.error('Error deleting expense:', error);
      dialogAlert('Erro de conexão ao excluir despesa.');
    }
  };

  const handleEditExpense = (expense: any) => {
    setEditingExpense(expense);
    setExpenseForm({
      month_reference: expense.month_reference || getLocalTodayStr().slice(0, 7),
      description: expense.description,
      category: expense.category,
      amount: expense.amount,
      date: normalizeDateStr(expense.date),
      receipt_url: expense.receipt_url || ''
    });
    if (setActiveTab) {
      setActiveTab('chacara_expenses');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      dialogAlert('O arquivo deve ter no máximo 50MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64String = event.target?.result as string;
      setExpenseForm(prev => ({ ...prev, receipt_url: base64String }));
    };
    reader.readAsDataURL(file);
  };

  const handleEditBill = (bill: ChacaraBill) => {
    setEditingBill(bill);
    
    const user = users.find(u => u.id === bill.chacara_user_id);
    const energyCount = user?.energy_meters_count || 1;
    const waterCount = user?.water_meters_count || 1;

    let energyReadings = [];
    try {
      energyReadings = typeof bill.energy_readings === 'string' ? JSON.parse(bill.energy_readings) : (bill.energy_readings || []);
    } catch (e) {
      energyReadings = [];
    }
    
    if (!Array.isArray(energyReadings) || energyReadings.length === 0) {
      energyReadings = [{ prev: bill.prev_reading || 0, curr: bill.curr_reading || 0 }];
      if (bill.curr_reading_2 || bill.prev_reading_2) {
        energyReadings.push({ prev: bill.prev_reading_2 || 0, curr: bill.curr_reading_2 || 0 });
      }
    }

    while (energyReadings.length < energyCount) {
      energyReadings.push({ prev: 0, curr: 0 });
    }

    let waterReadings = [];
    try {
      waterReadings = typeof bill.water_readings === 'string' ? JSON.parse(bill.water_readings) : (bill.water_readings || []);
    } catch (e) {
      waterReadings = [];
    }
    
    if (!Array.isArray(waterReadings) || waterReadings.length === 0) {
      waterReadings = [{ prev: bill.water_prev_reading || 0, curr: bill.water_curr_reading || 0 }];
      if (bill.water_curr_reading_2 || bill.water_prev_reading_2) {
        waterReadings.push({ prev: bill.water_prev_reading_2 || 0, curr: bill.water_curr_reading_2 || 0 });
      }
    }

    while (waterReadings.length < waterCount) {
      waterReadings.push({ prev: 0, curr: 0 });
    }

    setBillForm({
      user_id: String(bill.chacara_user_id),
      month_reference: bill.month_reference || '',
      reading_date: bill.reading_date ? String(bill.reading_date).split('T')[0].split(' ')[0] : '',
      due_date: bill.due_date ? String(bill.due_date).split('T')[0].split(' ')[0] : '',
      prev_reading: bill.prev_reading || 0,
      curr_reading: bill.curr_reading || 0,
      prev_reading_2: bill.prev_reading_2 || 0,
      curr_reading_2: bill.curr_reading_2 || 0,
      kwh_value: bill.kwh_value || 0,
      water_prev_reading: bill.water_prev_reading || 0,
      water_curr_reading: bill.water_curr_reading || 0,
      water_prev_reading_2: bill.water_prev_reading_2 || 0,
      water_curr_reading_2: bill.water_curr_reading_2 || 0,
      water_value: bill.water_value || 0,
      water_service_fee: bill.water_service_fee || 0,
      apportionment_value: bill.apportionment_value || 0,
      include_apportionment: bill.include_apportionment ?? true,
      include_reserve_fund: bill.include_reserve_fund ?? true,
      status: bill.status || 'pending',
      payment_date: bill.payment_date ? String(bill.payment_date).split('T')[0].split(' ')[0] : '',
      energy_readings: energyReadings,
      water_readings: waterReadings,
      observations: bill.observations || ''
    });
    // Change tab to main to show the form
    if (setActiveTab) {
      setActiveTab('chacara_main');
    }
    // Scroll to top of form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleStatusClick = (bill: ChacaraBill) => {
    const defaultCategories = {
      reserve_fund: true,
      water_service_fee: true,
      water_total: true,
      energy_total: true,
      apportionment: true
    };
    
    const initialCategories = bill.paid_categories && Object.keys(bill.paid_categories).length > 0 
      ? bill.paid_categories 
      : defaultCategories;

    const cats = calculateBillCategories(bill);
    const items = [
      { key: 'reserve_fund', value: cats.reserve_fund },
      { key: 'water_service_fee', value: cats.water_service_fee },
      { key: 'water_total', value: cats.water_total },
      { key: 'energy_total', value: cats.energy_total },
      { key: 'apportionment', value: cats.apportionment }
    ];
    
    const initialAmount = items.reduce((sum, item) => sum + (initialCategories[item.key] ? item.value : 0), 0);

    setPaymentDateModal({ 
      isOpen: true, 
      bill, 
      date: bill.payment_date ? String(bill.payment_date).split('T')[0].split(' ')[0] : getLocalTodayStr(),
      amountPaid: initialAmount,
      paidCategories: initialCategories,
      isDivergent: false
    });
  };

  const handleConfirmToggleStatus = async (bill: ChacaraBill, newStatus: 'pending' | 'paid' | 'partial', paymentDate: string | null, amountPaid: number = 0, paidCategories: Record<string, boolean> = {}, isDivergent: boolean = false) => {
    try {
      const finalStatus = amountPaid === 0 ? 'pending' : (amountPaid >= bill.total - 0.01 ? 'paid' : 'partial');
      const res = await fetchWithAuth(`/api/chacara/bills/${bill.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...bill,
          status: finalStatus,
          payment_date: paymentDate,
          amount_paid: amountPaid,
          paid_categories: paidCategories,
          is_divergent: isDivergent
        })
      });
      if (res.ok) {
        fetchData();
        if (onDataUpdate) onDataUpdate();
        setPaymentDateModal({ isOpen: false, bill: null, date: '', amountPaid: 0, paidCategories: {}, isDivergent: false });
        toast('Pagamento atualizado!');
      } else {
        const errorData = await res.json().catch(() => ({}));
        console.error('API Error:', errorData);
        dialogAlert(`Erro ao salvar o pagamento. Se você ainda não executou o comando SQL no Supabase, por favor execute:\n\nALTER TABLE chacara_bills ADD COLUMN IF NOT EXISTS amount_paid NUMERIC DEFAULT 0;\n\nDetalhes do erro: ${errorData.message || errorData.details || 'Erro desconhecido'}`);
      }
    } catch (error) {
      console.error('Error toggling status:', error);
      dialogAlert('Erro de conexão ao tentar salvar o pagamento.');
    }
  };

  const exportToPDF = async () => {
    const orientation = await askOptions({
      title: 'Formato do PDF',
      message: 'Como você deseja gerar este arquivo PDF?',
      options: [
        { label: 'Vertical (Retrato)', value: 'p' },
        { label: 'Horizontal (Paisagem)', value: 'l' }
      ]
    });
    if (!orientation) return;
    
    const tableData = filteredBills.map(bill => {
      const user = users.find(u => u.id === bill.chacara_user_id);
      const energyReadings = bill.energy_readings || [];
      const waterReadings = bill.water_readings || [];

      const consumption = energyReadings.length > 0
        ? energyReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
        : (bill.curr_reading - bill.prev_reading) + ((bill.curr_reading_2 || 0) - (bill.prev_reading_2 || 0));
      const energyTotal = consumption * bill.kwh_value;
      
      const waterConsumption = waterReadings.length > 0
        ? waterReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
        : (bill.water_curr_reading || 0) - (bill.water_prev_reading || 0) + ((bill.water_curr_reading_2 || 0) - (bill.water_prev_reading_2 || 0));
      const waterValueTotal = waterConsumption * (bill.water_value || 0);
      const waterServiceFee = bill.water_service_fee || 0;
      
      const apportionment = bill.include_apportionment ? (bill.apportionment_value || 0) : 0;
      const reserveFund = bill.include_reserve_fund ? (bill.reserve_fund || 0) : 0;
      
      const isPaid = bill.status === 'paid';
      const isPartial = bill.status === 'partial' || (!isPaid && (bill.amount_paid || 0) > 0);
      const amountPaid = isPaid ? bill.total : (bill.amount_paid || 0);
      const pendingAmount = isPaid ? 0 : (bill.total - amountPaid);
      
      return [
        user?.name || 'N/I',
        `R$ ${energyTotal.toFixed(2)}`,
        `R$ ${waterValueTotal.toFixed(2)}`,
        `R$ ${apportionment.toFixed(2)}`,
        `R$ ${reserveFund.toFixed(2)}`,
        `R$ ${waterServiceFee.toFixed(2)}`,
        `R$ ${bill.total.toFixed(2)}`,
        `R$ ${amountPaid.toFixed(2)}`,
        `R$ ${pendingAmount.toFixed(2)}`,
        isPaid ? 'PAGO' : isPartial ? 'PARCIAL' : 'PENDENTE',
        bill.payment_date ? new Date(bill.payment_date + 'T12:00:00').toLocaleDateString('pt-BR') : '-'
      ];
    });

    const rowStatuses = filteredBills.map(bill => {
      const isPaid = bill.status === 'paid';
      const isPartial = bill.status === 'partial' || (!isPaid && (bill.amount_paid || 0) > 0);
      return isPaid ? 'PAGO' : isPartial ? 'PARCIAL' : 'PENDENTE';
    });

    const pdfTotalToPay = filteredBills.reduce((acc, b) => acc + b.total, 0);
    const pdfTotalPaid = filteredBills.reduce((acc, b) => {
      const isPaid = b.status === 'paid';
      const amt = isPaid ? b.total : (b.amount_paid || 0);
      return acc + amt;
    }, 0);
    const pdfTotalPending = pdfTotalToPay - pdfTotalPaid;

    const summaryCards = [
      {
        label: 'TOTAL A PAGAR',
        value: `R$ ${pdfTotalToPay.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        textColor: '#1e293b'
      },
      {
        label: 'TOTAL PAGO',
        value: `R$ ${pdfTotalPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        textColor: '#16a34a'
      },
      {
        label: 'TOTAL PENDENTE',
        value: `R$ ${pdfTotalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        textColor: '#dc2626'
      }
    ];

    const totalMonth = filteredBills.reduce((acc, curr) => acc + curr.total, 0);

    await PdfService.exportTableToPDF(
      'Relatório de Energia - Chácara Vivendas da Serra',
      `Mês de Referência: ${filterMonth}`,
      ['Usuário', 'Energia', 'Água', 'Pag. Adv. e Cont.', 'Fundo Res.', 'Taxas', 'Total', 'Pago', 'Pendente', 'Status', 'Data Pag.'],
      tableData as string[][],
      `Total Geral do Mês: R$ ${totalMonth.toFixed(2)}`,
      orientation as 'p'|'l',
      `relatorio-energia-${filterMonth}`,
      'save',
      undefined,
      rowStatuses,
      summaryCards
    );
  };

  useEffect(() => {
    const handleExport = () => {
      if (activeTab === 'chacara_history') {
        exportToPDF();
      }
    };
    window.addEventListener('export-chacara-history', handleExport);
    return () => window.removeEventListener('export-chacara-history', handleExport);
  }, [activeTab, exportToPDF]);

  useEffect(() => {
    if (activeTab === 'chacara_history' && highlightedBillId) {
      setTimeout(() => {
        const element = document.getElementById(`bill-${highlightedBillId}`) || document.getElementById(`bill-mob-${highlightedBillId}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // Optional: clear the highlight after some time
          setTimeout(() => setHighlightedBillId(null), 5000);
        }
      }, 300);
    }
  }, [activeTab, highlightedBillId]);

  const handleSaveSettings = async () => {
    try {
      const res = await fetchWithAuth('/api/chacara/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm)
      });

      if (res.ok) {
        setSettings(settingsForm);
        if (!editingBill && !billForm.user_id) {
          const nextMonthRef =
            settingsForm.default_month_reference || billForm.month_reference || getLocalTodayStr().slice(0, 7);
          const { monthReference, readingDate, dueDate } = computeChacaraBillDatesFromCompetence(
            nextMonthRef,
            settingsForm.default_reading_day,
            settingsForm.default_due_day
          );
          setBillForm(prev => ({
            ...prev,
            month_reference: monthReference,
            reading_date: readingDate,
            due_date: dueDate,
          }));
        }
        toast('Configurações salvas!');
      } else {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        dialogAlert(`Erro ao salvar configurações: ${err.message || 'Erro desconhecido'}`);
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      dialogAlert('Erro de conexão ao salvar configurações.');
    }
  };

  const openWhatsAppForBill = (
    bill: ChacaraBill,
    user: ChacaraUser,
    selectedDebits: PriorPendingDebit[] = []
  ) => {
    const msg = getBillWhatsAppMessage(bill, user, settings, selectedDebits);
    const encodedMessage = encodeURIComponent(msg);
    const phone = formatWAPhone(user.phone || '');
    window.open(`https://wa.me/${phone}?text=${encodedMessage}`, '_blank');
  };

  const sendWhatsApp = (bill: ChacaraBill) => {
    const user = users.find(u => u.id === Number(bill.chacara_user_id));
    if (!user) {
      dialogAlert(`Usuário não encontrado para este lançamento. ID procurado: ${bill.chacara_user_id}`);
      return;
    }

    const priorDebits = getResidentPriorPendingDebits(bill, bills);
    if (priorDebits.length === 0) {
      openWhatsAppForBill(bill, user, []);
      return;
    }

    setWhatsappDebitsModal({
      isOpen: true,
      bill,
      user,
      debits: priorDebits,
      selectedBillIds: [],
    });
  };

  const getBillWhatsAppMessage = (
    bill: ChacaraBill,
    user: ChacaraUser,
    settings: ChacaraSettings,
    selectedDebits: PriorPendingDebit[] = []
  ) => {
    return buildChacaraBillWhatsAppMessage({
      bill,
      user,
      settings,
      greeting: getGreeting(),
      selectedDebits,
    });
  };

  const sendPendingSummaryWhatsApp = (user: ChacaraUser, pendingBills: ChacaraBill[]) => {
    if (!user.phone) {
      dialogAlert('Usuário não possui telefone cadastrado.');
      return;
    }

    const message = getPendingSummaryWhatsAppMessage(user, pendingBills, settings);
    const encodedMessage = encodeURIComponent(message);
    const phone = formatWAPhone(user.phone);
    window.open(`https://wa.me/${phone}?text=${encodedMessage}`, '_blank');
  };

  const getPendingSummaryWhatsAppMessage = (user: ChacaraUser, pendingBills: ChacaraBill[], settings: ChacaraSettings) => {
    const totalPending = pendingBills.reduce((acc, bill) => acc + (bill.total - (bill.amount_paid || 0)), 0);
    const greeting = getGreeting();
    const firstName = getFirstName(user.name) || user.name;
    
    let message = `${greeting}, ${firstName}!
Sou da Associação Comunitária Vivendas da Serra.
Verifiquei aqui que constam valores pendentes em seu nome acumulados.

*Resumo de Pendências:*
`;

    pendingBills.forEach(bill => {
      const [year, month] = bill.month_reference.split('-');
      const monthName = new Date(Number(year), Number(month) - 1).toLocaleString('pt-BR', { month: 'long' });
      const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
      const pendingPart = bill.total - (bill.amount_paid || 0);
      
      message += `\n• ${capitalizedMonth}/${year}: R$ ${pendingPart.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      if (bill.amount_paid && bill.amount_paid > 0) {
        message += ` (Pago: R$ ${bill.amount_paid.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`;
      }
    });

    message += `\n\n*Total Acumulado: R$ ${totalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}*`;
    message += `\n\nPor favor, entre em contato para regularizarmos esses valores. Caso já tenha realizado o pagamento, por favor envie o comprovante.`;

    if (settings.whatsapp_observation) {
      message += `\n\n${settings.whatsapp_observation}`;
    }
    
    return message;
  };

  const lancamentos = generateChacaraLancamentos(bills, users, expenses);

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">
        {activeTab === 'chacara_dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}
          >
            <StrictFinanceDashboard 
              lancamentos={lancamentos} 
              filterMonth={filterMonth}
              setFilterMonth={setFilterMonth}
              onRefresh={fetchData}
              bills={bills}
              users={users}
              expenses={expenses}
            />
          </motion.div>
        )}
        {activeTab === 'chacara_pending' && (
          <motion.div
            key="chacara_pending"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}
          >
            <Card title="Relatório de Pendências Acumuladas" icon={AlertCircle}>
              <div className="space-y-6">
                <div className="bg-gray-50/50 dark:bg-zinc-900/50 p-5 sm:p-6 rounded-2xl border border-gray-100 dark:border-zinc-800 mb-6 space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
                      {/* Search */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider px-1 block">Buscar Morador</label>
                        <div className="relative group">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors" size={16} />
                          <input 
                            type="text" 
                            placeholder="Nome ou telefone..."
                            value={pendingSearch}
                            onChange={(e) => setPendingSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-[#141416] border border-gray-200 dark:border-zinc-800 rounded-xl text-xs font-medium text-gray-900 dark:text-zinc-100 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none"
                          />
                        </div>
                      </div>

                      {/* Sort */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider px-1 block">Ordenar Lista</label>
                        <select
                          value={pendingSort}
                          onChange={(e) => setPendingSort(e.target.value as 'name' | 'balance')}
                          className="w-full px-4 py-2.5 bg-white dark:bg-[#141416] border border-gray-200 dark:border-zinc-800 rounded-xl text-xs font-medium text-gray-900 dark:text-zinc-100 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none"
                        >
                          <option value="name">Por Nome (A-Z)</option>
                          <option value="balance">Por Saldo (Maior)</option>
                        </select>
                      </div>

                      <div className="flex flex-col items-start lg:items-end gap-1.5">
                        <label className="text-[11px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wider px-1 block">Resumo Financeiro</label>
                        <div className="bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 px-5 py-2.5 rounded-xl text-xs font-bold border border-amber-200 dark:border-amber-500/30 shadow-sm whitespace-nowrap tabular-nums">
                          Total em Aberto: R$ {users.reduce((acc, user) => {
                            const userBills = bills.filter(b => {
                              if (b.chacara_user_id !== user.id || b.status === 'paid') return false;
                              const [y, m] = b.month_reference.split('-');
                              if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                              if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                              return true;
                            });
                            return acc + userBills.reduce((sum, b) => sum + (b.total - (b.amount_paid || 0)), 0);
                          }, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start border-t border-gray-100 dark:border-zinc-800 pt-6">
                    <div className="lg:col-span-12 space-y-2">
                       <label className="text-[10px] font-black text-gray-400 dark:text-zinc-400 uppercase tracking-widest px-1">Selecione o Período de Pendência</label>
                       <div className="flex flex-wrap gap-3">
                         <MonthYearPicker 
                           year={detailsYearFilter}
                           month={detailsMonthFilter}
                           onSelect={(y, m) => {
                             setDetailsYearFilter(y);
                             setDetailsMonthFilter(m);
                           }}
                         />
                       </div>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto -mx-5 md:mx-0">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-zinc-900/70 border-b border-gray-100 dark:border-zinc-800">
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Morador</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Meses Devendo</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider text-right">Total Pendente</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users
                        .filter(user => {
                          const pending = bills.filter(b => {
                            if (b.chacara_user_id !== user.id || b.status === 'paid') return false;
                            const [y, m] = b.month_reference.split('-');
                            if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                            if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                            return true;
                          });
                          if (pending.length === 0) return false;
                          if (pendingSearch) {
                            return user.name.toLowerCase().includes(pendingSearch.toLowerCase()) || 
                                   user.phone.includes(pendingSearch);
                          }
                          return true;
                        })
                        .sort((a, b) => {
                          if (pendingSort === 'name') return a.name.localeCompare(b.name);
                          const balanceA = bills.filter(b => {
                            if (b.chacara_user_id !== a.id || b.status === 'paid') return false;
                            const [y, m] = b.month_reference.split('-');
                            if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                            if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                            return true;
                          }).reduce((sum, b) => sum + (b.total - (b.amount_paid || 0)), 0);

                          const balanceB = bills.filter(b => {
                            if (b.chacara_user_id !== b.id || b.status === 'paid') return false;
                            const [y, m] = b.month_reference.split('-');
                            if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                            if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                            return true;
                          }).reduce((sum, b) => sum + (b.total - (b.amount_paid || 0)), 0);
                          
                          return balanceB - balanceA;
                        })
                        .length > 0 ? (
                        users
                          .filter(user => {
                            const pending = bills.filter(b => {
                              if (b.chacara_user_id !== user.id || b.status === 'paid') return false;
                              const [y, m] = b.month_reference.split('-');
                              if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                              if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                              return true;
                            });
                            if (pending.length === 0) return false;
                            if (pendingSearch) {
                              return user.name.toLowerCase().includes(pendingSearch.toLowerCase()) || 
                                     user.phone.includes(pendingSearch);
                            }
                            return true;
                          })
                          .sort((userA, userB) => {
                            if (pendingSort === 'name') return userA.name.localeCompare(userB.name);
                            const balanceA = bills.filter(b => {
                              if (b.chacara_user_id !== userA.id || b.status === 'paid') return false;
                              const [y, m] = b.month_reference.split('-');
                              if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                              if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                              return true;
                            }).reduce((sum, b) => sum + (b.total - (b.amount_paid || 0)), 0);

                            const balanceB = bills.filter(b => {
                              if (b.chacara_user_id !== userB.id || b.status === 'paid') return false;
                              const [y, m] = b.month_reference.split('-');
                              if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                              if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                              return true;
                            }).reduce((sum, b) => sum + (b.total - (b.amount_paid || 0)), 0);
                            
                            return balanceB - balanceA;
                          })
                          .map(user => {
                            const pendingBills = bills.filter(b => {
                              if (b.chacara_user_id !== user.id || b.status === 'paid') return false;
                              const [y, m] = b.month_reference.split('-');
                              if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                              if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                              return true;
                            }).sort((a, b) => a.month_reference.localeCompare(b.month_reference));
                            
                            const totalPending = pendingBills.reduce((acc, b) => acc + (b.total - (b.amount_paid || 0)), 0);

                            return (
                              <tr key={user.id} className="border-b border-gray-50 dark:border-zinc-800/70 hover:bg-gray-50/50 dark:hover:bg-zinc-800/40 transition-all">
                                <td className="px-6 py-4">
                                  <div className="font-bold text-gray-800 dark:text-zinc-100">{user.name}</div>
                                  <div className="text-xs text-gray-500 dark:text-zinc-400">{user.phone}</div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex flex-wrap gap-1">
                                    {pendingBills.map(b => {
                                      const [y, m] = b.month_reference.split('-');
                                      return (
                                        <button 
                                          key={b.id} 
                                          onClick={() => handleToggleStatusClick(b)}
                                          className="bg-red-50 dark:bg-rose-500/15 text-red-600 dark:text-rose-400 px-2 py-0.5 rounded-md text-[10px] font-bold border border-red-100 dark:border-rose-500/30 hover:bg-red-100 dark:hover:bg-rose-500/25 transition-all flex items-center gap-1 group"
                                          title="Dar baixa neste pagamento"
                                        >
                                          {m}/{y}
                                          <Check size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-right font-bold text-red-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                                  R$ {totalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex flex-col sm:flex-row items-center justify-end gap-2">
                                    <button
                                      onClick={() => setPendingDetailsModal({ isOpen: true, user })}
                                      className="inline-flex items-center gap-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 px-4 py-2 rounded-xl text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-all shadow-sm active:scale-95"
                                    >
                                      <Eye size={14} />
                                      Ver Detalhes
                                    </button>
                                    <button
                                      onClick={() => sendPendingSummaryWhatsApp(user, pendingBills)}
                                      className="inline-flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-green-600 transition-all shadow-sm active:scale-95"
                                    >
                                      <WhatsAppIcon size={14} />
                                      Enviar Resumo
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-gray-400 dark:text-zinc-500">
                            <CheckCircle size={48} className="mx-auto mb-2 opacity-20 text-emerald-500" />
                            <p className="font-medium text-gray-500 dark:text-zinc-400">Nenhuma pendência encontrada com esses filtros.</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        {activeTab === 'chacara_messages' && (
          <motion.div
            key="messages"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}
          >
            <Card title="Mensagem em Massa (WhatsApp)" icon={WhatsAppIcon}>
              <div className="space-y-4">
                <p className="text-sm text-gray-500 dark:text-zinc-400">
                  Crie uma mensagem padrão para enviar aos seus usuários da chácara. Use <span className="font-bold text-indigo-600 dark:text-indigo-400">{'{nome}'}</span> e <span className="font-bold text-indigo-600 dark:text-indigo-400">{'{observacoes}'}</span> para inserir as informações automaticamente.
                </p>
                
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700 dark:text-zinc-300">Mensagem</label>
                  <textarea
                    value={whatsappChacaraTemplate}
                    onChange={(e) => setWhatsappChacaraTemplate(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm text-gray-900 dark:text-zinc-100 resize-y min-h-[120px]"
                    placeholder="Olá {nome}, tudo bem?"
                  />
                  <button
                    onClick={() => {
                      localStorage.setItem('whatsappChacaraTemplate', whatsappChacaraTemplate);
                      toast('Mensagem salva como padrão!');
                    }}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800"
                  >
                    Salvar como padrão
                  </button>
                </div>

                <div className="pt-4 border-t border-gray-100 dark:border-zinc-800">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-bold text-gray-800 dark:text-zinc-100">Selecione os usuários para enviar:</h4>
                    {sentChacaraMessages.length > 0 && (
                      <button
                        onClick={() => setSentChacaraMessages([])}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 font-semibold"
                      >
                        Reiniciar Envios
                      </button>
                    )}
                  </div>
                  <div className="space-y-3">
                    {users.length > 0 ? (
                      users.map(user => {
                        const userBill = bills.find(b => Number(b.chacara_user_id) === user.id);
                        const firstName = getFirstName(user.name) || user.name;
                        const message = `${getGreeting()}! ` + whatsappChacaraTemplate
                          .replace(/{primeiro_nome}/g, firstName)
                          .replace(/{nome}/g, firstName)
                          .replace(/{nome_completo}/g, user.name)
                          .replace(/{observacoes}/g, userBill?.observations || '');
                        const whatsappLink = user.phone ? `https://wa.me/${formatWAPhone(user.phone)}?text=${encodeURIComponent(message)}` : '#';
                        const hasSent = sentChacaraMessages.includes(String(user.id));
                        
                        return (
                          <div key={user.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-gray-50 dark:bg-zinc-900/60 rounded-xl border border-gray-100 dark:border-zinc-800 gap-4">
                            <div>
                              <h5 className="font-bold text-gray-800 dark:text-zinc-100">{user.name}</h5>
                              <p className="text-xs text-gray-500 dark:text-zinc-400">{user.phone || 'Sem telefone'}</p>
                            </div>
                            <div className="flex-shrink-0">
                              <a
                                href={whatsappLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => {
                                  if (user.phone && !hasSent) {
                                    setSentChacaraMessages(prev => [...prev, String(user.id)]);
                                  }
                                }}
                                className={cn(
                                  "flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-colors",
                                  !user.phone 
                                    ? "bg-gray-100 dark:bg-zinc-800 text-gray-400 cursor-not-allowed pointer-events-none"
                                    : hasSent
                                      ? "bg-gray-200 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-300"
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
                        <p>Nenhum usuário cadastrado.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
        {activeTab === 'chacara_users' && (() => {
          const totalUsersCount = users.length;
          const activeEnergyUsersCount = users.filter(u => u.has_energy !== false && u.energy_active !== false).length;
          const totalEnergyMetersCount = users.reduce((acc, u) => acc + (u.has_energy !== false ? (u.energy_meters_count || 1) : 0), 0);
          const activeWaterUsersCount = users.filter(u => u.has_water !== false && u.water_active !== false).length;
          const totalWaterMetersCount = users.reduce((acc, u) => acc + (u.has_water !== false ? (u.water_meters_count || 1) : 0), 0);
          const inactiveServicesCount = users.filter(u => (u.has_energy !== false && u.energy_active === false) || (u.has_water !== false && u.water_active === false)).length;

          const filteredUsersList = users.filter(user => {
            const queryNorm = normalizeSearchText(userSearchTerm);
            if (queryNorm) {
              const queryTokens = queryNorm.split(/\s+/).filter(Boolean);
              const userNameNorm = normalizeSearchText(user.name);
              const userPhoneNorm = normalizeSearchText(user.phone);
              const userPhoneDigits = extractDigits(user.phone);
              const userStreetNorm = normalizeSearchText(user.street || user.rua);
              const userHouseNorm = normalizeSearchText(user.house_number || user.casa);
              const userHouseDigits = extractDigits(user.house_number || user.casa);
              const userCpfNorm = normalizeSearchText(user.cpf);
              const userCpfDigits = extractDigits(user.cpf);

              const addressAliases = [
                userStreetNorm,
                userHouseNorm ? `casa ${userHouseNorm}` : '',
                userHouseNorm ? `chacara ${userHouseNorm}` : '',
                userHouseNorm ? `lote ${userHouseNorm}` : '',
                userHouseNorm ? 'casa' : '',
                userHouseNorm ? 'chacara' : '',
                userHouseNorm ? 'lote' : ''
              ].filter(Boolean).join(' ');

              const combinedUserBlock = [
                userNameNorm,
                userPhoneNorm,
                userStreetNorm,
                userHouseNorm,
                userCpfNorm,
                addressAliases,
                user.id.toString()
              ].join(' ');

              const matchesSearch = queryTokens.every(token => {
                const tokenDigits = extractDigits(token);
                if (combinedUserBlock.includes(token)) return true;
                if (tokenDigits.length >= 3 && userCpfDigits && userCpfDigits.includes(tokenDigits)) return true;
                if (tokenDigits.length >= 3 && userPhoneDigits && userPhoneDigits.includes(tokenDigits)) return true;
                if (userHouseDigits && userHouseDigits === tokenDigits) return true;
                return false;
              });

              if (!matchesSearch) return false;
            }

            if (userServiceFilter === 'energy') {
              return user.has_energy !== false && user.energy_active !== false;
            }
            if (userServiceFilter === 'water') {
              return user.has_water !== false && user.water_active !== false;
            }
            if (userServiceFilter === 'inactive') {
              return (user.has_energy !== false && user.energy_active === false) || (user.has_water !== false && user.water_active === false);
            }
            return true;
          }).sort((a, b) => {
            if (userSortField === 'street') {
              const sA = (a.street || a.rua || '').toLowerCase();
              const sB = (b.street || b.rua || '').toLowerCase();
              return userSortOrder === 'asc' ? sA.localeCompare(sB) : sB.localeCompare(sA);
            }
            if (userSortField === 'house_number') {
              const hA = (a.house_number || a.casa || '').toLowerCase();
              const hB = (b.house_number || b.casa || '').toLowerCase();
              return userSortOrder === 'asc' ? hA.localeCompare(hB, undefined, { numeric: true }) : hB.localeCompare(hA, undefined, { numeric: true });
            }
            if (userSortField === 'cpf') {
              const cA = (a.cpf || '').toLowerCase();
              const cB = (b.cpf || '').toLowerCase();
              return userSortOrder === 'asc' ? cA.localeCompare(cB) : cB.localeCompare(cA);
            }
            if (userSortField === 'phone') {
              const pA = (a.phone || '').toLowerCase();
              const pB = (b.phone || '').toLowerCase();
              return userSortOrder === 'asc' ? pA.localeCompare(pB) : pB.localeCompare(pA);
            }
            const nA = a.name.toLowerCase();
            const nB = b.name.toLowerCase();
            return userSortOrder === 'asc' ? nA.localeCompare(nB) : nB.localeCompare(nA);
          });

          const effectivePageSize = userPageSize === 0 ? filteredUsersList.length : userPageSize;
          const totalUserPages = userPageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredUsersList.length / (userPageSize || 10)));
          const safeUserPage = Math.min(Math.max(1, userPage), totalUserPages);
          const paginatedUsersList = userPageSize === 0 ? filteredUsersList : filteredUsersList.slice((safeUserPage - 1) * effectivePageSize, safeUserPage * effectivePageSize);
          const startUserIdx = filteredUsersList.length === 0 ? 0 : (safeUserPage - 1) * effectivePageSize + 1;
          const endUserIdx = userPageSize === 0 ? filteredUsersList.length : Math.min(safeUserPage * effectivePageSize, filteredUsersList.length);

          return (
            <motion.div
              key="users"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }} 
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="space-y-6"
            >
              {/* Top Stats / KPI Cards - Minimalist & Modern */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#141416] rounded-2xl p-5 border border-gray-100 dark:border-zinc-800 shadow-xs">
                  <span className="text-[11px] font-semibold text-gray-400 dark:text-zinc-400 uppercase tracking-wider block mb-1">Total de Moradores</span>
                  <div className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-zinc-100 tracking-tight tabular-nums">{totalUsersCount}</div>
                  <span className="text-xs text-gray-500 dark:text-zinc-400 mt-1 block">titulares cadastrados</span>
                </div>

                <div className="bg-white dark:bg-[#141416] rounded-2xl p-5 border border-gray-100 dark:border-zinc-800 shadow-xs">
                  <span className="text-[11px] font-semibold text-gray-400 dark:text-zinc-400 uppercase tracking-wider block mb-1">Energia Elétrica</span>
                  <div className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-zinc-100 tracking-tight tabular-nums">
                    {activeEnergyUsersCount} <span className="text-sm font-normal text-gray-400 dark:text-zinc-500">ativos</span>
                  </div>
                  <span className="text-xs text-gray-500 dark:text-zinc-400 mt-1 block tabular-nums">{totalEnergyMetersCount} padrão(ões) totais</span>
                </div>

                <div className="bg-white dark:bg-[#141416] rounded-2xl p-5 border border-gray-100 dark:border-zinc-800 shadow-xs">
                  <span className="text-[11px] font-semibold text-gray-400 dark:text-zinc-400 uppercase tracking-wider block mb-1">Água Encanada</span>
                  <div className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-zinc-100 tracking-tight tabular-nums">
                    {activeWaterUsersCount} <span className="text-sm font-normal text-gray-400 dark:text-zinc-500">ativos</span>
                  </div>
                  <span className="text-xs text-gray-500 dark:text-zinc-400 mt-1 block tabular-nums">{totalWaterMetersCount} hidrômetro(s) totais</span>
                </div>

                <div className="bg-white dark:bg-[#141416] rounded-2xl p-5 border border-gray-100 dark:border-zinc-800 shadow-xs">
                  <span className="text-[11px] font-semibold text-gray-400 dark:text-zinc-400 uppercase tracking-wider block mb-1">Pontos Desligados</span>
                  <div className={`text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${inactiveServicesCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-gray-900 dark:text-zinc-100'}`}>
                    {inactiveServicesCount}
                  </div>
                  <span className="text-xs text-gray-500 dark:text-zinc-400 mt-1 block">
                    {inactiveServicesCount === 0 ? 'todas as ligações ativas' : 'pontos com corte/desligados'}
                  </span>
                </div>
              </div>

              {/* Main Content: Full-width Form (collapsible / on edit) + Full-width Table */}
              <div className="space-y-6">
                {/* FORM CADASTRO (Full width card when open or editing) */}
                {(showUserForm || editingUser) && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    ref={userFormRef} 
                    className="bg-white dark:bg-[#141416] rounded-2xl shadow-xs border border-indigo-100/80 dark:border-zinc-800 overflow-hidden"
                  >
                    <div className="px-6 py-4 bg-gradient-to-r from-indigo-50/50 to-white dark:from-zinc-900/80 dark:to-[#141416] border-b border-indigo-100/60 dark:border-zinc-800 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${editingUser ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'}`}>
                          {editingUser ? <Edit2 size={18} /> : <UserPlus size={18} />}
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900 dark:text-zinc-100 text-base flex items-center gap-2">
                            {editingUser ? 'Editar Morador' : 'Cadastrar Novo Morador'}
                            {editingUser && (
                              <span className="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-500/30">
                                #{editingUser.id}
                              </span>
                            )}
                          </h3>
                          <p className="text-xs text-gray-500 dark:text-zinc-400">
                            {editingUser ? `Atualizando informações de ${editingUser.name}` : 'Preencha os dados e configurações de fornecimento'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCancelEditUser}
                        className="text-xs text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-100 font-medium px-3 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1.5"
                      >
                        <X size={14} />
                        Fechar
                      </button>
                    </div>

                    <div className="p-6 space-y-5">
                      {/* Grid de Campos Principais */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
                        {/* Nome Completo */}
                        <div className="lg:col-span-4">
                          <label className="block text-xs font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                            Nome Completo <span className="text-rose-500">*</span>
                          </label>
                          <input 
                            type="text"
                            value={userForm.name}
                            onChange={e => setUserForm({ ...userForm, name: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] rounded-xl text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                            placeholder="Nome completo do morador"
                          />
                        </div>

                        {/* CPF */}
                        <div className="lg:col-span-2">
                          <label className="block text-xs font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                            CPF
                          </label>
                          <input 
                            type="text"
                            value={userForm.cpf}
                            onChange={e => handleUserCpfChange(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] rounded-xl text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-gray-400 dark:placeholder:text-zinc-500 font-mono"
                            placeholder="000.000.000-00"
                            maxLength={14}
                          />
                        </div>

                        {/* Telefone / WhatsApp */}
                        <div className="lg:col-span-2">
                          <label className="block text-xs font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                            Telefone / WhatsApp <span className="text-rose-500">*</span>
                          </label>
                          <input 
                            type="text"
                            value={userForm.phone}
                            onChange={e => handleUserPhoneChange(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] rounded-xl text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-gray-400 dark:placeholder:text-zinc-500 font-mono"
                            placeholder="(00) 00000-0000"
                            maxLength={15}
                          />
                        </div>

                        {/* Rua / Alameda */}
                        <div className="lg:col-span-2">
                          <label className="block text-xs font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                            Rua (Número)
                          </label>
                          <input 
                            type="text"
                            value={userForm.street}
                            onChange={e => setUserForm({ ...userForm, street: cleanAddressNumber(e.target.value) })}
                            className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] rounded-xl text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-gray-400 dark:placeholder:text-zinc-500 font-mono"
                            placeholder="Ex: 03"
                          />
                        </div>

                        {/* Casa / Lote */}
                        <div className="lg:col-span-2">
                          <label className="block text-xs font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                            Casa (Número)
                          </label>
                          <input 
                            type="text"
                            value={userForm.house_number}
                            onChange={e => setUserForm({ ...userForm, house_number: cleanAddressNumber(e.target.value) })}
                            className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] rounded-xl text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-gray-400 dark:placeholder:text-zinc-500 font-mono"
                            placeholder="Ex: 14"
                          />
                        </div>
                      </div>

                      {/* Serviços de Medição: Energia e Água */}
                      <div className="pt-3 border-t border-gray-100 dark:border-white/[0.06]">
                        <div className="text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
                          Pontos de Medição e Fornecimento
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Energia Elétrica */}
                          <div className="p-4 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-gray-50/50 dark:bg-white/[0.03]">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                                  <Zap size={16} />
                                </div>
                                <div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-zinc-100">Energia Elétrica</div>
                                  <div className="text-xs text-gray-500 dark:text-zinc-400">Controle de padrões e consumo</div>
                                </div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input 
                                  type="checkbox"
                                  checked={userForm.has_energy}
                                  onChange={e => setUserForm({ ...userForm, has_energy: e.target.checked })}
                                  className="sr-only peer"
                                />
                                <div className="w-9 h-5 bg-gray-200 dark:bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                              </label>
                            </div>

                            {userForm.has_energy && (
                              <div className="mt-3 pt-3 border-t border-gray-200/80 dark:border-white/[0.08] space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-gray-700 dark:text-zinc-300 font-semibold">Quantidade de Padrões:</span>
                                  <div className="flex items-center border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-zinc-900 rounded-lg overflow-hidden">
                                    <button
                                      type="button"
                                      disabled={(userForm.energy_meters_count || 1) <= 1}
                                      onClick={() => {
                                        const nextCount = Math.max(1, (userForm.energy_meters_count || 1) - 1);
                                        setUserForm({
                                          ...userForm,
                                          energy_meters_count: nextCount,
                                          energy_meter_statuses: (userForm.energy_meter_statuses || []).slice(0, nextCount)
                                        });
                                      }}
                                      className="px-2.5 py-1 text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 disabled:opacity-30 text-xs font-semibold"
                                    >
                                      -
                                    </button>
                                    <span className="px-3 py-1 text-xs font-semibold text-gray-800 dark:text-zinc-100 min-w-[40px] text-center bg-gray-50/50 dark:bg-zinc-800/50">
                                      {userForm.energy_meters_count || 1}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextCount = (userForm.energy_meters_count || 1) + 1;
                                        const currentStatuses = [...(userForm.energy_meter_statuses || [])];
                                        while (currentStatuses.length < nextCount) currentStatuses.push(true);
                                        setUserForm({
                                          ...userForm,
                                          energy_meters_count: nextCount,
                                          energy_meter_statuses: currentStatuses
                                        });
                                      }}
                                      className="px-2.5 py-1 text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 text-xs font-semibold"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-1.5 pt-1">
                                  <span className="text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider block">Status Individual dos Padrões:</span>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {Array.from({ length: userForm.energy_meters_count || 1 }).map((_, idx) => {
                                      const isLigado = (userForm.energy_meter_statuses || [])[idx] !== false;
                                      return (
                                        <div key={`meter-e-${idx}`} className="flex items-center justify-between bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-gray-200 dark:border-white/[0.08]">
                                          <span className="text-xs font-semibold text-gray-800 dark:text-zinc-200">Padrão {idx + 1}</span>
                                          <div className="inline-flex rounded-lg p-0.5 bg-gray-100 dark:bg-zinc-800 text-xs">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const st = [...(userForm.energy_meter_statuses || [])];
                                                while (st.length <= idx) st.push(true);
                                                st[idx] = true;
                                                setUserForm({ ...userForm, energy_meter_statuses: st });
                                              }}
                                              className={`px-2.5 py-0.5 rounded-md font-semibold transition-all ${
                                                isLigado ? 'bg-white dark:bg-zinc-700 text-emerald-700 dark:text-emerald-300 shadow-2xs' : 'text-gray-400 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300'
                                              }`}
                                            >
                                              Ligado
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const st = [...(userForm.energy_meter_statuses || [])];
                                                while (st.length <= idx) st.push(true);
                                                st[idx] = false;
                                                setUserForm({ ...userForm, energy_meter_statuses: st });
                                              }}
                                              className={`px-2.5 py-0.5 rounded-md font-semibold transition-all ${
                                                !isLigado ? 'bg-white dark:bg-zinc-700 text-rose-600 dark:text-rose-400 shadow-2xs' : 'text-gray-400 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300'
                                              }`}
                                            >
                                              Desligado
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Água Encanada */}
                          <div className="p-4 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-gray-50/50 dark:bg-white/[0.03]">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                                  <Droplets size={16} />
                                </div>
                                <div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-zinc-100">Água Encanada</div>
                                  <div className="text-xs text-gray-500 dark:text-zinc-400">Controle de hidrômetros e consumo</div>
                                </div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input 
                                  type="checkbox"
                                  checked={userForm.has_water}
                                  onChange={e => setUserForm({ ...userForm, has_water: e.target.checked })}
                                  className="sr-only peer"
                                />
                                <div className="w-9 h-5 bg-gray-200 dark:bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-500"></div>
                              </label>
                            </div>

                            {userForm.has_water && (
                              <div className="mt-3 pt-3 border-t border-gray-200/80 dark:border-white/[0.08] space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-gray-700 dark:text-zinc-300 font-semibold">Quantidade de Hidrômetros:</span>
                                  <div className="flex items-center border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-zinc-900 rounded-lg overflow-hidden">
                                    <button
                                      type="button"
                                      disabled={(userForm.water_meters_count || 1) <= 1}
                                      onClick={() => {
                                        const nextCount = Math.max(1, (userForm.water_meters_count || 1) - 1);
                                        setUserForm({
                                          ...userForm,
                                          water_meters_count: nextCount,
                                          water_meter_statuses: (userForm.water_meter_statuses || []).slice(0, nextCount)
                                        });
                                      }}
                                      className="px-2.5 py-1 text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 disabled:opacity-30 text-xs font-semibold"
                                    >
                                      -
                                    </button>
                                    <span className="px-3 py-1 text-xs font-semibold text-gray-800 dark:text-zinc-100 min-w-[40px] text-center bg-gray-50/50 dark:bg-zinc-800/50">
                                      {userForm.water_meters_count || 1}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextCount = (userForm.water_meters_count || 1) + 1;
                                        const currentStatuses = [...(userForm.water_meter_statuses || [])];
                                        while (currentStatuses.length < nextCount) currentStatuses.push(true);
                                        setUserForm({
                                          ...userForm,
                                          water_meters_count: nextCount,
                                          water_meter_statuses: currentStatuses
                                        });
                                      }}
                                      className="px-2.5 py-1 text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 text-xs font-semibold"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-1.5 pt-1">
                                  <span className="text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider block">Status Individual dos Hidrômetros:</span>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {Array.from({ length: userForm.water_meters_count || 1 }).map((_, idx) => {
                                      const isLigado = (userForm.water_meter_statuses || [])[idx] !== false;
                                      return (
                                        <div key={`meter-w-${idx}`} className="flex items-center justify-between bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-gray-200 dark:border-white/[0.08]">
                                          <span className="text-xs font-semibold text-gray-800 dark:text-zinc-200">Hidrômetro {idx + 1}</span>
                                          <div className="inline-flex rounded-lg p-0.5 bg-gray-100 dark:bg-zinc-800 text-xs">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const st = [...(userForm.water_meter_statuses || [])];
                                                while (st.length <= idx) st.push(true);
                                                st[idx] = true;
                                                setUserForm({ ...userForm, water_meter_statuses: st });
                                              }}
                                              className={`px-2.5 py-0.5 rounded-md font-semibold transition-all ${
                                                isLigado ? 'bg-white dark:bg-zinc-700 text-emerald-700 dark:text-emerald-300 shadow-2xs' : 'text-gray-400 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300'
                                              }`}
                                            >
                                              Ligado
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const st = [...(userForm.water_meter_statuses || [])];
                                                while (st.length <= idx) st.push(true);
                                                st[idx] = false;
                                                setUserForm({ ...userForm, water_meter_statuses: st });
                                              }}
                                              className={`px-2.5 py-0.5 rounded-md font-semibold transition-all ${
                                                !isLigado ? 'bg-white dark:bg-zinc-700 text-rose-600 dark:text-rose-400 shadow-2xs' : 'text-gray-400 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300'
                                              }`}
                                            >
                                              Desligado
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Botões de Ação do Formulário */}
                      <div className="pt-3 border-t border-gray-100 dark:border-white/[0.06] flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={handleCancelEditUser}
                          className="px-4 py-2.5 text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-xl font-medium text-sm transition-colors"
                        >
                          Cancelar
                        </button>
                        <button 
                          onClick={handleSaveUser}
                          disabled={isSavingUser}
                          className={`px-6 py-2.5 text-white rounded-xl font-semibold text-sm transition-all shadow-sm ${
                            editingUser
                              ? 'bg-amber-600 hover:bg-amber-700'
                              : 'bg-indigo-600 hover:bg-indigo-700'
                          } ${isSavingUser ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                          {isSavingUser 
                            ? 'Salvando...' 
                            : editingUser 
                              ? 'Atualizar Morador' 
                              : 'Cadastrar Morador'
                          }
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* LISTAGEM DE MORADORES (Full width card) */}
                <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl shadow-xs border border-gray-200/80 dark:border-white/[0.08] overflow-hidden">
                  {/* Header da Listagem */}
                  <div className="px-6 py-5 border-b border-gray-100 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="font-bold text-gray-900 dark:text-zinc-100 text-lg">Moradores Cadastrados</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-500/25">
                          {filteredUsersList.length} {filteredUsersList.length === 1 ? 'morador' : 'moradores'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">Gestão completa de moradores, hidrômetros e padrões da chácara</p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {!showUserForm && !editingUser && (
                        <button
                          onClick={() => {
                            setShowUserForm(true);
                            userFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 rounded-xl transition-all shadow-xs"
                        >
                          <UserPlus size={16} />
                          <span>Cadastrar Novo Morador</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Toolbar com Filtros e Busca */}
                  <div className="p-4 border-b border-gray-100 dark:border-white/[0.06] bg-gray-50/40 dark:bg-white/[0.02] flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                    {/* Segmented Filter Tabs */}
                    <div className="inline-flex rounded-xl p-1 bg-gray-200/60 dark:bg-zinc-800/80 overflow-x-auto text-xs font-medium gap-1 shrink-0">
                      <button
                        onClick={() => { setUserServiceFilter('all'); setUserPage(1); }}
                        className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                          userServiceFilter === 'all'
                            ? 'bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 shadow-2xs font-semibold'
                            : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        Todos ({totalUsersCount})
                      </button>
                      <button
                        onClick={() => { setUserServiceFilter('energy'); setUserPage(1); }}
                        className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          userServiceFilter === 'energy'
                            ? 'bg-white dark:bg-zinc-900 text-amber-800 dark:text-amber-300 shadow-2xs font-semibold'
                            : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        <Zap size={13} className="text-amber-500" />
                        Energia ({activeEnergyUsersCount})
                      </button>
                      <button
                        onClick={() => { setUserServiceFilter('water'); setUserPage(1); }}
                        className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          userServiceFilter === 'water'
                            ? 'bg-white dark:bg-zinc-900 text-sky-800 dark:text-sky-300 shadow-2xs font-semibold'
                            : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        <Droplets size={13} className="text-sky-500" />
                        Água ({activeWaterUsersCount})
                      </button>
                      <button
                        onClick={() => { setUserServiceFilter('inactive'); setUserPage(1); }}
                        className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          userServiceFilter === 'inactive'
                            ? 'bg-white dark:bg-zinc-900 text-rose-700 dark:text-rose-400 shadow-2xs font-semibold'
                            : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        <AlertCircle size={13} className="text-rose-500" />
                        Desligados ({inactiveServicesCount})
                      </button>
                    </div>

                    {/* Campo de Busca */}
                    <div className="relative w-full md:w-80">
                      <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500" />
                      <input
                        type="text"
                        value={userSearchTerm}
                        onChange={e => { setUserSearchTerm(e.target.value); setUserPage(1); }}
                        placeholder="Buscar por nome, rua, casa, CPF..."
                        className="w-full pl-9 pr-8 py-2 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                      />
                      {userSearchTerm && (
                        <button
                          onClick={() => { setUserSearchTerm(''); setUserPage(1); }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-500 dark:text-zinc-400 text-xs"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tabela de Moradores com tipografia expandida e sem rolagem horizontal */}
                  <div className="w-full overflow-x-auto">
                    {filteredUsersList.length > 0 ? (
                      <>
                        <table className="w-full text-left border-collapse table-auto">
                          <thead>
                            <tr className="border-b border-gray-200 dark:border-white/[0.08] bg-gray-50/80 dark:bg-white/[0.03] text-xs font-bold text-gray-600 dark:text-zinc-400 uppercase tracking-wider">
                              <th className="px-5 py-3.5">
                                <button
                                  type="button"
                                  onClick={() => toggleUserSort('name')}
                                  className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors uppercase font-bold"
                                >
                                  Nome / Morador
                                  <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono">
                                    {userSortField === 'name' ? (userSortOrder === 'asc' ? '▲' : '▼') : '↕'}
                                  </span>
                                </button>
                              </th>
                              <th className="px-4 py-3.5">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => toggleUserSort('street')}
                                    className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors uppercase font-bold"
                                    title="Ordenar por Rua"
                                  >
                                    Rua
                                    <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono">
                                      {userSortField === 'street' ? (userSortOrder === 'asc' ? '▲' : '▼') : '↕'}
                                    </span>
                                  </button>
                                  <span className="text-gray-300 dark:text-zinc-600">/</span>
                                  <button
                                    type="button"
                                    onClick={() => toggleUserSort('house_number')}
                                    className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors uppercase font-bold"
                                    title="Ordenar por Casa"
                                  >
                                    Casa
                                    <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono">
                                      {userSortField === 'house_number' ? (userSortOrder === 'asc' ? '▲' : '▼') : '↕'}
                                    </span>
                                  </button>
                                </div>
                              </th>
                              <th className="px-4 py-3.5">
                                <button
                                  type="button"
                                  onClick={() => toggleUserSort('cpf')}
                                  className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors uppercase font-bold"
                                >
                                  CPF
                                  <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono">
                                    {userSortField === 'cpf' ? (userSortOrder === 'asc' ? '▲' : '▼') : '↕'}
                                  </span>
                                </button>
                              </th>
                              <th className="px-4 py-3.5">
                                <button
                                  type="button"
                                  onClick={() => toggleUserSort('phone')}
                                  className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors uppercase font-bold"
                                >
                                  WhatsApp / Contato
                                  <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono">
                                    {userSortField === 'phone' ? (userSortOrder === 'asc' ? '▲' : '▼') : '↕'}
                                  </span>
                                </button>
                              </th>
                              <th className="px-4 py-3.5 font-bold">Serviços / Padrões</th>
                              <th className="px-5 py-3.5 text-right font-bold">Ações</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06] text-sm">
                            {paginatedUsersList.map((user) => {
                              const isCurrentlyEditing = editingUser?.id === user.id;
                              const userStreet = cleanAddressNumber(user.street || user.rua);
                              const userHouse = cleanAddressNumber(user.house_number || user.casa);
                              const initials = user.name
                                ? user.name.split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
                                : 'M';

                              return (
                                <tr 
                                  key={user.id} 
                                  className={`transition-colors hover:bg-indigo-50/30 dark:hover:bg-white/[0.03] ${
                                    isCurrentlyEditing ? 'bg-amber-50/50 dark:bg-amber-500/10 border-l-4 border-amber-500' : ''
                                  }`}
                                >
                                  {/* Nome */}
                                  <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-100 dark:border-indigo-500/25 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                                        {initials}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="font-bold text-gray-900 dark:text-zinc-100 text-sm sm:text-base leading-tight truncate" title={user.name}>
                                            {user.name}
                                          </span>
                                          {isCurrentlyEditing && (
                                            <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 rounded-md text-[10px] font-bold uppercase tracking-wider">
                                              editando
                                            </span>
                                          )}
                                        </div>
                                        <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono block mt-0.5">ID #{user.id}</span>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Rua e Casa */}
                                  <td className="px-4 py-4">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {userStreet ? (
                                        <span className="text-sm font-bold text-gray-800 dark:text-zinc-200 font-mono" title={`Rua ${userStreet}`}>
                                          {userStreet}
                                        </span>
                                      ) : (
                                        <span className="text-gray-300 dark:text-zinc-600 font-normal text-xs">-</span>
                                      )}
                                      {userHouse && (
                                        <>
                                          <span className="text-gray-300 dark:text-zinc-600 font-light">/</span>
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-bold text-xs font-mono border border-slate-200/60 dark:border-white/[0.08]" title={`Casa ${userHouse}`}>
                                            {userHouse}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </td>

                                  {/* CPF */}
                                  <td className="px-4 py-4">
                                    {user.cpf ? (
                                      <span className="font-mono text-gray-700 dark:text-zinc-300 font-medium text-sm">
                                        {user.cpf}
                                      </span>
                                    ) : (
                                      <span className="text-gray-300 dark:text-zinc-600">-</span>
                                    )}
                                  </td>

                                  {/* Telefone / WhatsApp */}
                                  <td className="px-4 py-4">
                                    {user.phone ? (
                                      <a
                                        href={`https://wa.me/${formatWAPhone(user.phone)}?text=${encodeURIComponent(`${getGreeting()} ${getFirstName(user.name) || user.name}! Tudo bem? Entro em contato sobre a chácara.`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-sm text-emerald-800 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100/90 dark:hover:bg-emerald-500/25 border border-emerald-200/70 dark:border-emerald-500/25 px-3 py-1.5 rounded-lg font-mono font-medium transition-all"
                                        title="Conversar no WhatsApp"
                                      >
                                        <MessageCircle size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        <span>{user.phone}</span>
                                      </a>
                                    ) : (
                                      <span className="text-gray-400 dark:text-zinc-500 text-sm">Não informado</span>
                                    )}
                                  </td>

                                  {/* Serviços & Medidores */}
                                  <td className="px-4 py-4">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {user.has_energy !== false ? (
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                          user.energy_active !== false
                                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-500/25'
                                            : 'bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 line-through'
                                        }`} title={user.energy_active !== false ? 'Energia Ativa' : 'Energia Desligada'}>
                                          <Zap size={13} className={user.energy_active !== false ? 'text-amber-500 shrink-0' : 'text-gray-400 dark:text-zinc-500 shrink-0'} />
                                          {user.energy_meters_count || 1} {user.energy_meters_count === 1 ? 'padrão' : 'padrões'}
                                        </span>
                                      ) : null}

                                      {user.has_water !== false ? (
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                          user.water_active !== false
                                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-500/25'
                                            : 'bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 line-through'
                                        }`} title={user.water_active !== false ? 'Água Ativa' : 'Água Desligada'}>
                                          <Droplets size={13} className={user.water_active !== false ? 'text-sky-500 shrink-0' : 'text-gray-400 dark:text-zinc-500 shrink-0'} />
                                          {user.water_meters_count || 1} {user.water_meters_count === 1 ? 'hidrômetro' : 'hidrômetros'}
                                        </span>
                                      ) : null}

                                      {user.has_energy === false && user.has_water === false && (
                                        <span className="text-gray-400 dark:text-zinc-500 text-xs">Nenhum serviço</span>
                                      )}
                                    </div>
                                  </td>

                                  {/* Ações */}
                                  <td className="px-5 py-4 text-right">
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      <button 
                                        onClick={() => {
                                          const userBill = bills.find(b => Number(b.chacara_user_id) === user.id && b.month_reference === filterMonth);
                                          if (userBill) {
                                            setInvoiceDetailsModal({ isOpen: true, bill: userBill });
                                          } else {
                                            setPendingDetailsModal({ isOpen: true, user });
                                          }
                                        }}
                                        className="p-2 text-gray-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-colors"
                                        title="Ver Extrato / Fatura"
                                      >
                                        <FileText size={16} />
                                      </button>
                                       <button 
                                        onClick={() => { 
                                          setEditingUser(user); 
                                          setShowUserForm(true);
                                          const eCount = user.energy_meters_count || 1;
                                          const eStatuses = Array.isArray(user.energy_meter_statuses) && user.energy_meter_statuses.length === eCount
                                            ? [...user.energy_meter_statuses]
                                            : Array.from({ length: eCount }, () => user.energy_active !== false);

                                          const wCount = user.water_meters_count || 1;
                                          const wStatuses = Array.isArray(user.water_meter_statuses) && user.water_meter_statuses.length === wCount
                                            ? [...user.water_meter_statuses]
                                            : Array.from({ length: wCount }, () => user.water_active !== false);

                                          setUserForm({ 
                                            name: user.name, 
                                            street: cleanAddressNumber(user.street || user.rua),
                                            house_number: cleanAddressNumber(user.house_number || user.casa),
                                            cpf: user.cpf || '',
                                            phone: user.phone || '',
                                            has_energy: user.has_energy !== undefined ? user.has_energy : true,
                                            has_water: user.has_water !== undefined ? user.has_water : true,
                                            energy_meters_count: eCount,
                                            water_meters_count: wCount,
                                            energy_active: user.energy_active !== undefined ? user.energy_active : true,
                                            water_active: user.water_active !== undefined ? user.water_active : true,
                                            energy_meter_statuses: eStatuses,
                                            water_meter_statuses: wStatuses
                                          }); 
                                          userFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                        }}
                                        className="p-2 text-gray-500 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 rounded-lg transition-colors"
                                        title="Editar Morador"
                                      >
                                        <Edit2 size={16} />
                                      </button>
                                      <button 
                                        onClick={() => handleDeleteUser(user.id)}
                                        className="p-2 text-gray-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors"
                                        title="Excluir Morador"
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>

                        {/* Barra de Paginação */}
                        <div className="px-6 py-4 border-t border-gray-100 dark:border-white/[0.06] bg-gray-50/70 dark:bg-white/[0.02] flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
                          <div className="flex items-center gap-4 text-gray-600 dark:text-zinc-400">
                            <span>
                              Mostrando <strong className="text-gray-900 dark:text-zinc-100 font-bold">{startUserIdx}</strong>–<strong className="text-gray-900 dark:text-zinc-100 font-bold">{endUserIdx}</strong> de <strong className="text-gray-900 dark:text-zinc-100 font-bold">{filteredUsersList.length}</strong> moradores
                            </span>

                            <div className="flex items-center gap-2 pl-4 border-l border-gray-200 dark:border-white/[0.08]">
                              <span className="text-gray-500 dark:text-zinc-400 text-xs font-medium">Exibir por página:</span>
                              <select
                                value={userPageSize}
                                onChange={e => {
                                  setUserPageSize(Number(e.target.value));
                                  setUserPage(1);
                                }}
                                className="px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] rounded-lg text-xs text-gray-800 dark:text-zinc-100 font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                              >
                                <option value={10}>10 linhas</option>
                                <option value={20}>20 linhas</option>
                                <option value={50}>50 linhas</option>
                                <option value={100}>100 linhas</option>
                                <option value={0}>Todos ({filteredUsersList.length})</option>
                              </select>
                            </div>
                          </div>

                          {totalUserPages > 1 && userPageSize > 0 && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setUserPage(1)}
                                disabled={safeUserPage <= 1}
                                className="p-2 rounded-lg border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title="Primeira página"
                              >
                                <ChevronsLeft size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setUserPage(prev => Math.max(1, prev - 1))}
                                disabled={safeUserPage <= 1}
                                className="p-2 rounded-lg border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title="Página anterior"
                              >
                                <ChevronLeft size={15} />
                              </button>

                              {/* Botões numéricos de página */}
                              <div className="flex items-center gap-1 px-1">
                                {Array.from({ length: totalUserPages }, (_, i) => i + 1)
                                  .filter(pageNum => {
                                    if (totalUserPages <= 7) return true;
                                    if (pageNum === 1 || pageNum === totalUserPages) return true;
                                    if (Math.abs(pageNum - safeUserPage) <= 1) return true;
                                    return false;
                                  })
                                  .map((pageNum, idx, arr) => {
                                    const prevNum = arr[idx - 1];
                                    const showEllipsis = prevNum && pageNum - prevNum > 1;

                                    return (
                                      <React.Fragment key={pageNum}>
                                        {showEllipsis && (
                                          <span className="px-1 text-gray-400 dark:text-zinc-500 text-xs">...</span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => setUserPage(pageNum)}
                                          className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold transition-all ${
                                            safeUserPage === pageNum
                                              ? 'bg-indigo-600 text-white shadow-xs'
                                              : 'bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/[0.1] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800'
                                          }`}
                                        >
                                          {pageNum}
                                        </button>
                                      </React.Fragment>
                                    );
                                  })}
                              </div>

                              <button
                                type="button"
                                onClick={() => setUserPage(prev => Math.min(totalUserPages, prev + 1))}
                                disabled={safeUserPage >= totalUserPages}
                                className="p-2 rounded-lg border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title="Próxima página"
                              >
                                <ChevronRight size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setUserPage(totalUserPages)}
                                disabled={safeUserPage >= totalUserPages}
                                className="p-2 rounded-lg border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title="Última página"
                              >
                                <ChevronsRight size={15} />
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="p-12 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 flex items-center justify-center mx-auto mb-3">
                          <User size={24} />
                        </div>
                        <h4 className="font-bold text-gray-800 dark:text-zinc-200 text-base">Nenhum morador encontrado</h4>
                        <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                          {userSearchTerm 
                            ? `Nenhum resultado corresponde à busca "${userSearchTerm}".`
                            : 'Nenhum morador cadastrado. Clique no botão acima para cadastrar o primeiro morador.'}
                        </p>
                        {userSearchTerm ? (
                          <button
                            onClick={() => { setUserSearchTerm(''); setUserPage(1); }}
                            className="mt-4 px-4 py-2 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
                          >
                            Limpar Pesquisa
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setShowUserForm(true);
                              userFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition-all shadow-xs"
                          >
                            <UserPlus size={14} />
                            <span>Cadastrar Primeiro Morador</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}

        {activeTab === 'chacara_expenses' && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Header & Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight flex items-center gap-2">
                  <Banknote className="text-slate-800 dark:text-zinc-200" size={24} />
                  Despesas da Chácara
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">Gerenciamento de pagamentos, manutenções e comprovantes</p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 bg-white dark:bg-[#141416] px-3 py-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                  <Filter size={15} className="text-slate-400" />
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Mês:</span>
                  <input 
                    type="month" 
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    className="bg-transparent border-none text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none cursor-pointer"
                  />
                  {filterMonth && (
                    <button
                      onClick={() => setFilterMonth('')}
                      className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 px-1.5 py-0.5 bg-slate-100 dark:bg-zinc-800 rounded-md transition-colors"
                      title="Ver todos os meses"
                    >
                      Todos
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Form: Nova Despesa (Apple Compact Form) */}
            <div className="bg-white dark:bg-[#141416] rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs p-5 sm:p-6">
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100 dark:border-zinc-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  <PlusCircle size={17} className="text-indigo-600 dark:text-indigo-400" />
                  {editingExpense ? 'Editar Despesa' : 'Nova Despesa'}
                </h3>
                {editingExpense && (
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-200/60 dark:border-amber-500/30">
                    Modo Edição
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Competência */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                    Competência <span className="text-[10px] font-normal text-slate-400 dark:text-zinc-500 normal-case">(mês ref.)</span>
                  </label>
                  <input 
                    type="month"
                    value={expenseForm.month_reference}
                    onChange={e => setExpenseForm({ ...expenseForm, month_reference: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 dark:focus:border-indigo-500 transition-all text-xs font-semibold text-slate-800 dark:text-zinc-100"
                  />
                </div>

                {/* 2. Data do Pagamento */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                    Data do Pagamento <span className="text-[10px] font-normal text-slate-400 dark:text-zinc-500 normal-case">(efetivação)</span>
                  </label>
                  <input 
                    type="date"
                    value={expenseForm.date}
                    onChange={e => setExpenseForm({ ...expenseForm, date: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 dark:focus:border-indigo-500 transition-all text-xs font-semibold text-slate-800 dark:text-zinc-100"
                  />
                </div>

                {/* 3. Valor */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                    Valor (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">R$</span>
                    <input 
                      type="number"
                      step="0.01"
                      placeholder="0,00"
                      value={expenseForm.amount || ''}
                      onChange={e => setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })}
                      className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 dark:focus:border-indigo-500 transition-all text-xs font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                </div>

                {/* 4. Categoria */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                    Categoria
                  </label>
                  <select 
                    value={expenseForm.category}
                    onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 dark:focus:border-indigo-500 transition-all text-xs font-semibold text-slate-800 dark:text-zinc-100 cursor-pointer"
                  >
                    <option value="manutencao">Manutenção</option>
                    <option value="limpeza">Limpeza</option>
                    <option value="energia">Energia</option>
                    <option value="agua">Água</option>
                    <option value="prestador">Prestador</option>
                    <option value="advogado">Advogado & Contador</option>
                    <option value="outros">Outros</option>
                  </select>
                </div>

                {/* 5. Descrição */}
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                    Descrição Detalhada
                  </label>
                  <input 
                    type="text"
                    value={expenseForm.description}
                    onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 dark:focus:border-indigo-500 transition-all text-xs font-medium text-slate-800 dark:text-zinc-100"
                    placeholder="Ex: Manutenção da bomba d'água principal, roçagem dos lotes..."
                  />
                </div>

                {/* 6. Comprovante */}
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                    Comprovante
                  </label>
                  <input 
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFileUpload}
                    className="w-full text-xs text-slate-500 dark:text-zinc-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-slate-100 dark:file:bg-zinc-800 file:text-slate-700 dark:file:text-zinc-200 hover:file:bg-slate-200 cursor-pointer"
                  />
                  {expenseForm.receipt_url && (
                    <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 size={12} /> Comprovante anexado
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-end gap-3">
                {editingExpense && (
                  <button 
                    type="button"
                    onClick={() => {
                      setEditingExpense(null);
                      setExpenseForm({
                        month_reference: filterMonth || getLocalTodayStr().slice(0, 7),
                        description: '',
                        category: 'manutencao',
                        amount: 0,
                        date: getLocalTodayStr(),
                        receipt_url: ''
                      });
                    }}
                    className="px-4 py-2 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
                  >
                    Cancelar Edição
                  </button>
                )}
                <button 
                  type="button"
                  onClick={handleSaveExpense}
                  className="px-6 py-2.5 bg-slate-900 dark:bg-indigo-600 text-white rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-800 dark:hover:bg-indigo-500 shadow-xs transition-all cursor-pointer"
                >
                  <Save size={15} />
                  {editingExpense ? 'Atualizar Despesa' : 'Salvar Despesa'}
                </button>
              </div>
            </div>

            {/* Expenses Table */}
            <div className="bg-white dark:bg-[#141416] rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-zinc-900/50">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                    Despesas Registradas {filterMonth ? `(${filterMonth})` : '(Todas)'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    Total: <strong className="text-slate-900 dark:text-zinc-100 font-bold">R$ {filteredMonthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0).toFixed(2)}</strong> ({filteredMonthExpenses.length} registro{filteredMonthExpenses.length === 1 ? '' : 's'})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const filteredExps = expenses.filter(e => !filterMonth || e.month_reference === filterMonth);
                    const total = filteredExps.reduce((sum, e) => sum + Number(e.amount), 0);
                    
                    const bodyData = filteredExps.map(e => [
                      e.month_reference || '-',
                      new Date(normalizeDateStr(e.date) + 'T12:00:00').toLocaleDateString('pt-BR'),
                      e.description,
                      e.category,
                      `R$ ${Number(e.amount).toFixed(2)}`
                    ]);

                    await PdfService.exportTableToPDF(
                      `Relatório de Despesas - ${filterMonth || 'Geral'}`,
                      `Visão geral de despesas da chácara`,
                      ['Competência', 'Data Pgto', 'Descrição', 'Categoria', 'Valor (R$)'],
                      bodyData,
                      `Total: R$ ${total.toFixed(2)}`,
                      'p',
                      `despesas_${filterMonth || 'geral'}`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 border border-slate-200/80 dark:border-zinc-800 rounded-xl text-xs font-semibold hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors shadow-xs"
                >
                  <Download size={14} className="text-slate-500 dark:text-zinc-400" />
                  Exportar PDF
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-zinc-900/70 border-b border-slate-200/60 dark:border-zinc-800">
                      <th className="px-4 py-3 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Competência</th>
                      <th className="px-4 py-3 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Data Pgto</th>
                      <th className="px-4 py-3 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Descrição</th>
                      <th className="px-4 py-3 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Categoria</th>
                      <th className="px-4 py-3 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right">Valor</th>
                      <th className="px-4 py-3 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-center">Comprovante</th>
                      <th className="px-4 py-3 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                    {filteredMonthExpenses.map(expense => (
                      <tr key={expense.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-700 dark:text-zinc-200 whitespace-nowrap">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-md font-mono text-[11px]">
                            {expense.month_reference || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                          {new Date(normalizeDateStr(expense.date) + 'T12:00:00').toLocaleDateString('pt-BR')}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-zinc-100 max-w-xs truncate">
                          {expense.description}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                            {expense.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-rose-600 dark:text-rose-400 text-right whitespace-nowrap tabular-nums">
                          R$ {Number(expense.amount).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {expense.receipt_url ? (
                            <button 
                              onClick={() => setReceiptPreviewUrl(expense.receipt_url)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                              title="Ver Comprovante"
                            >
                              <FileText size={13} />
                              Ver
                            </button>
                          ) : (
                            <span className="text-slate-300 dark:text-zinc-600 text-[11px]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                          <button 
                            onClick={() => handleEditExpense(expense)}
                            className="p-1.5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button 
                            onClick={() => handleDeleteExpense(expense.id)}
                            className="p-1.5 text-rose-500 dark:text-rose-400 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors"
                            title="Excluir"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredMonthExpenses.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-400 dark:text-zinc-500">
                          Nenhuma despesa registrada para {filterMonth || 'o filtro selecionado'}.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'chacara_main' && (() => {
          const selectedBillUser = users.find(u => u.id === Number(billForm.user_id));
          const filteredBillUsers = users.filter(u => {
            if (!billUserSearch.trim()) return true;
            const q = billUserSearch.toLowerCase();
            return (
              (u.name || '').toLowerCase().includes(q) ||
              (u.house_number || u.casa || '').toLowerCase().includes(q) ||
              (u.street || u.rua || '').toLowerCase().includes(q) ||
              (u.cpf || '').includes(q)
            );
          });

          const energyConsumptionTotal = billForm.energy_readings.reduce((acc, r) => acc + Math.max(0, (r.curr || 0) - (r.prev || 0)), 0);
          const waterConsumptionTotal = billForm.water_readings.reduce((acc, r) => acc + Math.max(0, (r.curr || 0) - (r.prev || 0)), 0);
          
          const energySubtotal = showEnergy ? (energyConsumptionTotal * (billForm.kwh_value || 0)) : 0;
          const waterSubtotal = showWater ? ((waterConsumptionTotal * (billForm.water_value || 0)) + (billForm.water_service_fee || 0)) : 0;
          const reserveFundValue = billForm.include_reserve_fund ? (settings.reserve_fund_value || 0) : 0;
          const apportionmentVal = billForm.include_apportionment ? (settings.default_apportionment_value || billForm.apportionment_value || 0) : 0;
          const estimatedBillTotal = energySubtotal + waterSubtotal + reserveFundValue + apportionmentVal;

          return (
            <motion.div
              key="bills"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="space-y-6"
            >
              {/* Top Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#f5f5f7] tracking-tight flex items-center gap-2">
                    <PlusCircle className="text-slate-800 dark:text-zinc-200" size={24} />
                    {editingBill ? 'Editar Conta do Morador' : 'Lançar Nova Conta'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    Preencha as leituras e confira os valores em tempo real antes do envio direto
                  </p>
                </div>
                {editingBill && (
                  <button 
                    onClick={() => {
                      handleClearBillForm();
                      if (setActiveTab) setActiveTab('chacara_history');
                    }}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 px-3 py-1.5 bg-rose-50 dark:bg-rose-500/15 rounded-xl border border-rose-200/60 dark:border-rose-500/25 transition-colors self-start"
                  >
                    Cancelar Edição
                  </button>
                )}
              </div>

              {/* 1. SELEÇÃO DO MORADOR (PROMINENTE COM BUSCA) */}
              <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-white/[0.06]">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7] flex items-center gap-2">
                    <User size={16} className="text-slate-700 dark:text-zinc-300" />
                    1. Identificação do Morador
                  </h3>
                  {selectedBillUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setBillForm(prev => ({ ...prev, user_id: '' }));
                        setBillUserSearch('');
                      }}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 px-2 py-1 bg-indigo-50 dark:bg-indigo-500/15 rounded-lg transition-colors cursor-pointer"
                    >
                      Trocar Morador
                    </button>
                  )}
                </div>

                {!selectedBillUser ? (
                  <div className="space-y-3">
                    {/* Search Input */}
                    <div className="relative">
                      <Search size={16} className="text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input 
                        type="text"
                        placeholder="Digite o nome, rua, número da casa ou CPF do morador..."
                        value={billUserSearch}
                        onChange={(e) => setBillUserSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50/80 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl text-xs font-medium text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-800 dark:focus:border-white/25 transition-all"
                      />
                      {billUserSearch && (
                        <button
                          type="button"
                          onClick={() => setBillUserSearch('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Quick Selection Dropdown / Grid */}
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] rounded-xl bg-slate-50/40 dark:bg-zinc-900/50">
                      {filteredBillUsers.slice(0, 15).map(u => (
                        <div
                          key={u.id}
                          onClick={() => {
                            handleUserSelectForBill(u.id.toString());
                            setBillUserSearch('');
                          }}
                          className="p-3 hover:bg-white dark:hover:bg-white/[0.05] flex items-center justify-between cursor-pointer transition-colors group"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900 dark:text-[#f5f5f7] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                              {u.name}
                            </p>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              {[u.street || u.rua, (u.house_number || u.casa) ? `Casa ${u.house_number || u.casa}` : '', u.phone].filter(Boolean).join(' • ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {u.has_energy !== false && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-500/25 rounded">
                                ⚡ Energia
                              </span>
                            )}
                            {u.has_water !== false && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-500/25 rounded">
                                💧 Água
                              </span>
                            )}
                            <ChevronRight size={14} className="text-slate-300 dark:text-zinc-600 group-hover:text-slate-700 dark:group-hover:text-zinc-300" />
                          </div>
                        </div>
                      ))}
                      {filteredBillUsers.length === 0 && (
                        <div className="p-4 text-center text-xs text-slate-400 dark:text-zinc-500">
                          Nenhum morador encontrado para "{billUserSearch}".
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Morador Selecionado Card */
                  <div className="p-4 bg-slate-50 dark:bg-white/[0.04] rounded-xl border border-slate-200 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-900 font-bold flex items-center justify-center shrink-0 text-sm">
                        {selectedBillUser.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7]">{selectedBillUser.name}</h4>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 bg-slate-200/70 dark:bg-white/[0.08] text-slate-700 dark:text-zinc-300 rounded">
                            ID #{selectedBillUser.id}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                          {[selectedBillUser.street || selectedBillUser.rua, (selectedBillUser.house_number || selectedBillUser.casa) ? `Casa ${selectedBillUser.house_number || selectedBillUser.casa}` : '', selectedBillUser.phone].filter(Boolean).join(' • ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedBillUser.has_energy !== false && (
                        <span className="text-xs font-semibold px-2 py-1 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/25 rounded-lg flex items-center gap-1">
                          ⚡ {selectedBillUser.energy_meters_count || 1} Padrão(ões)
                        </span>
                      )}
                      {selectedBillUser.has_water !== false && (
                        <span className="text-xs font-semibold px-2 py-1 bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/25 rounded-lg flex items-center gap-1">
                          💧 {selectedBillUser.water_meters_count || 1} Hidrômetro(s)
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. DADOS DA COMPETÊNCIA, LEITURA & VENCIMENTO */}
              <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7] flex items-center gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-white/[0.06]">
                  <Calendar size={16} className="text-slate-700 dark:text-zinc-300" />
                  2. Competência, Leitura & Vencimento
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                      Mês de Referência (Competência)
                    </label>
                    <input 
                      type="month"
                      value={billForm.month_reference}
                      onChange={e => {
                        const nextMonthRef = e.target.value;
                        setBillForm(prev => {
                          if (!/^\d{4}-\d{2}$/.test(nextMonthRef)) {
                            return { ...prev, month_reference: nextMonthRef };
                          }
                          const { readingDate, dueDate } = computeChacaraBillDatesFromCompetence(
                            nextMonthRef,
                            settings.default_reading_day,
                            settings.default_due_day
                          );
                          return {
                            ...prev,
                            month_reference: nextMonthRef,
                            reading_date: readingDate,
                            due_date: dueDate,
                          };
                        });
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-800 dark:focus:border-white/25 transition-all text-xs font-bold text-slate-800 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                      Data da Leitura
                    </label>
                    <input 
                      type="date"
                      value={billForm.reading_date}
                      onChange={e => setBillForm({ ...billForm, reading_date: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-800 dark:focus:border-white/25 transition-all text-xs font-semibold text-slate-800 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                      Data de Vencimento
                    </label>
                    <input 
                      type="date"
                      value={billForm.due_date}
                      onChange={e => setBillForm({ ...billForm, due_date: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-800 dark:focus:border-white/25 transition-all text-xs font-semibold text-slate-800 dark:text-zinc-100"
                    />
                  </div>
                </div>
              </div>

              {/* 3. PAINEL DE CONSUMO DE ENERGIA */}
              {showEnergy && (
                <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-amber-200/80 dark:border-amber-500/25 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between pb-3 mb-4 border-b border-amber-100 dark:border-amber-500/15">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7] flex items-center gap-2">
                      <Zap size={16} className="text-amber-500" />
                      3. Consumo de Energia Elétrica
                    </h3>
                    <div className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2.5 py-1 rounded-lg border border-amber-200/60 dark:border-amber-500/25">
                      Subtotal: R$ {energySubtotal.toFixed(2)}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {billForm.energy_readings.map((reading, index) => {
                      const consumption = Math.max(0, (reading.curr || 0) - (reading.prev || 0));
                      return (
                        <div key={`energy-${index}`} className="p-4 bg-amber-50/30 dark:bg-amber-500/[0.06] rounded-xl border border-amber-100/80 dark:border-amber-500/20">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                              Padrão {index + 1}
                            </span>
                            <span className="text-xs font-bold text-amber-800 dark:text-amber-300 bg-white dark:bg-zinc-900 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-500/25 shadow-2xs">
                              Consumo: {consumption.toFixed(2)} kWh
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                                Leitura Anterior (kWh)
                              </label>
                              <input 
                                type="number"
                                step="any"
                                value={reading.prev}
                                onChange={e => {
                                  const val = e.target.value === '' ? 0 : Number(e.target.value);
                                  setBillForm(prev => {
                                    const newReadings = prev.energy_readings.map((r, i) => 
                                      i === index ? { ...r, prev: val } : r
                                    );
                                    return { ...prev, energy_readings: newReadings };
                                  });
                                }}
                                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-lg text-xs font-semibold text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                                Leitura Atual (kWh)
                              </label>
                              <input 
                                type="number"
                                step="any"
                                placeholder="Informe o valor medido"
                                value={reading.curr || ''}
                                onChange={e => {
                                  const val = e.target.value === '' ? 0 : Number(e.target.value);
                                  setBillForm(prev => {
                                    const newReadings = prev.energy_readings.map((r, i) => 
                                      i === index ? { ...r, curr: val } : r
                                    );
                                    return { ...prev, energy_readings: newReadings };
                                  });
                                }}
                                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-lg text-xs font-bold text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                          Valor do kWh (R$)
                        </label>
                        <input 
                          type="number"
                          step="0.01"
                          value={billForm.kwh_value}
                          onChange={e => setBillForm({ ...billForm, kwh_value: Number(e.target.value) })}
                          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-white/[0.04] rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs">
                        <span className="text-slate-500 dark:text-zinc-400 font-medium">Consumo Total Energia:</span>
                        <strong className="text-slate-900 dark:text-[#f5f5f7] font-bold">{energyConsumptionTotal.toFixed(2)} kWh</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. PAINEL DE CONSUMO DE ÁGUA */}
              {showWater && (
                <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-blue-200/80 dark:border-blue-500/25 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between pb-3 mb-4 border-b border-blue-100 dark:border-blue-500/15">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7] flex items-center gap-2">
                      <Zap size={16} className="text-blue-500" />
                      4. Consumo de Água
                    </h3>
                    <div className="text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 px-2.5 py-1 rounded-lg border border-blue-200/60 dark:border-blue-500/25">
                      Subtotal: R$ {waterSubtotal.toFixed(2)}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {billForm.water_readings.map((reading, index) => {
                      const consumption = Math.max(0, (reading.curr || 0) - (reading.prev || 0));
                      return (
                        <div key={`water-${index}`} className="p-4 bg-blue-50/30 dark:bg-blue-500/[0.06] rounded-xl border border-blue-100/80 dark:border-blue-500/20">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                              Hidrômetro {index + 1}
                            </span>
                            <span className="text-xs font-bold text-blue-800 dark:text-blue-300 bg-white dark:bg-zinc-900 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-500/25 shadow-2xs">
                              Consumo: {consumption.toFixed(2)} m³
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                                Leitura Anterior (m³)
                              </label>
                              <input 
                                type="number"
                                step="any"
                                value={reading.prev}
                                onChange={e => {
                                  const val = e.target.value === '' ? 0 : Number(e.target.value);
                                  setBillForm(prev => {
                                    const newReadings = prev.water_readings.map((r, i) => 
                                      i === index ? { ...r, prev: val } : r
                                    );
                                    return { ...prev, water_readings: newReadings };
                                  });
                                }}
                                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-lg text-xs font-semibold text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                                Leitura Atual (m³)
                              </label>
                              <input 
                                type="number"
                                step="any"
                                placeholder="Informe o valor medido"
                                value={reading.curr || ''}
                                onChange={e => {
                                  const val = e.target.value === '' ? 0 : Number(e.target.value);
                                  setBillForm(prev => {
                                    const newReadings = prev.water_readings.map((r, i) => 
                                      i === index ? { ...r, curr: val } : r
                                    );
                                    return { ...prev, water_readings: newReadings };
                                  });
                                }}
                                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-lg text-xs font-bold text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                          Valor da Água (R$/m³)
                        </label>
                        <input 
                          type="number"
                          step="0.01"
                          value={billForm.water_value}
                          onChange={e => setBillForm({ ...billForm, water_value: Number(e.target.value) })}
                          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                          Taxa de Serviço (R$)
                        </label>
                        <input 
                          type="number"
                          step="0.01"
                          value={billForm.water_service_fee}
                          onChange={e => setBillForm({ ...billForm, water_service_fee: Number(e.target.value) })}
                          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
                        />
                      </div>

                      <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-white/[0.04] rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs">
                        <span className="text-slate-500 dark:text-zinc-400 font-medium">Consumo Água:</span>
                        <strong className="text-slate-900 dark:text-[#f5f5f7] font-bold">{waterConsumptionTotal.toFixed(2)} m³</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. COBRANÇAS ADICIONAIS / RATEIOS (APENAS SWITCHES COMPACTOS) */}
              <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7] flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                  <DollarSign size={16} className="text-slate-700 dark:text-zinc-300" />
                  5. Rateios e Cobranças Adicionais
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Switch Fundo de Reserva */}
                  <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.07] transition-colors cursor-pointer">
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block">Fundo de Reserva</span>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Valor fixado: <strong className="text-slate-700 dark:text-zinc-200">R$ {(settings.reserve_fund_value || 0).toFixed(2)}</strong>
                      </span>
                    </div>

                    <div className="relative inline-flex items-center">
                      <input 
                        type="checkbox"
                        checked={billForm.include_reserve_fund}
                        onChange={e => setBillForm({ ...billForm, include_reserve_fund: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-6 bg-slate-300 dark:bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </div>
                  </label>

                  {/* Switch Pag. Advogado e Contador */}
                  <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.07] transition-colors cursor-pointer">
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block">Pag. Advogado e Contador</span>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Valor fixado: <strong className="text-slate-700 dark:text-zinc-200">R$ {(settings.default_apportionment_value || billForm.apportionment_value || 0).toFixed(2)}</strong>
                      </span>
                    </div>

                    <div className="relative inline-flex items-center">
                      <input 
                        type="checkbox"
                        checked={billForm.include_apportionment}
                        onChange={e => setBillForm({ 
                          ...billForm, 
                          include_apportionment: e.target.checked,
                          apportionment_value: settings.default_apportionment_value || billForm.apportionment_value || 0 
                        })}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-6 bg-slate-300 dark:bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </div>
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                    Observações da Fatura (anexo à mensagem WhatsApp)
                  </label>
                  <textarea 
                    value={billForm.observations}
                    onChange={e => setBillForm({ ...billForm, observations: e.target.value })}
                    rows={2}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-800 dark:focus:border-white/25 transition-all text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500"
                    placeholder="Adicione qualquer observação ou detalhe relevante..."
                  />
                </div>
              </div>

              {/* 6. BARRA DE RESUMO & LANÇAMENTO (APPLE STYLE BAR) */}
              <div className="p-5 sm:p-6 bg-slate-900 dark:bg-[#1c1c1e] dark:border dark:border-white/[0.1] text-white rounded-2xl shadow-md flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="grid grid-cols-3 gap-4 sm:gap-8 w-full md:w-auto text-center md:text-left">
                  <div>
                    <span className="block text-[10px] font-bold text-slate-400 dark:text-zinc-400 uppercase tracking-wider">Energia</span>
                    <span className="text-base sm:text-xl font-bold text-amber-400 tabular-nums">
                      {energyConsumptionTotal.toFixed(2)} kWh
                    </span>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold text-slate-400 dark:text-zinc-400 uppercase tracking-wider">Água</span>
                    <span className="text-base sm:text-xl font-bold text-sky-400 tabular-nums">
                      {waterConsumptionTotal.toFixed(2)} m³
                    </span>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold text-slate-400 dark:text-zinc-400 uppercase tracking-wider">Total Estimado</span>
                    <span className="text-base sm:text-xl font-bold text-emerald-400 tabular-nums">
                      R$ {estimatedBillTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                  <button 
                    type="button"
                    onClick={() => handleClearBillForm()}
                    className="p-3 bg-slate-800 dark:bg-white/[0.08] hover:bg-slate-700 dark:hover:bg-white/[0.14] text-slate-300 hover:text-white rounded-xl transition-colors cursor-pointer"
                    title="Limpar Formulário"
                  >
                    <Trash2 size={17} />
                  </button>

                  <button 
                    type="button"
                    onClick={() => handleSaveBill()}
                    className="flex-1 md:flex-initial px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
                  >
                    <MessageSquare size={16} />
                    {editingBill ? 'Atualizar Conta & WhatsApp' : 'Lançar Conta & Abrir WhatsApp'}
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })()}

        {activeTab === 'chacara_history' && (
          <motion.div
            key="history"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}
            className="space-y-6"
          >
              {/* 1. CINCO INDICADORES FINANCEIROS NO TOPO (Apple Clean Cards) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {/* 1. Total Previsto a Receber */}
              <div className="bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col justify-between">
                <span className="text-slate-400 dark:text-zinc-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
                  Total Previsto
                </span>
                <div className="mt-2">
                  <span className="text-lg sm:text-xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight tabular-nums">
                    R$ {totalToPay.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">A faturar no período</p>
                </div>
              </div>

              {/* 2. Total Recebido */}
              <div className="bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/30 shadow-xs flex flex-col justify-between">
                <span className="text-emerald-700 dark:text-emerald-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Total Recebido
                </span>
                <div className="mt-2">
                  <span className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight tabular-nums">
                    R$ {totalPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/75 mt-0.5">Entradas confirmadas</p>
                </div>
              </div>

              {/* 3. Total de Despesas Pagas */}
              <div className="bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl border border-rose-200/80 dark:border-rose-500/30 shadow-xs flex flex-col justify-between">
                <span className="text-rose-700 dark:text-rose-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Despesas Pagas
                </span>
                <div className="mt-2">
                  <span className="text-lg sm:text-xl font-bold text-rose-600 dark:text-rose-400 tracking-tight tabular-nums">
                    R$ {totalCompetenceExpenses.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <p className="text-[11px] text-rose-600/80 dark:text-rose-400/75 mt-0.5 tabular-nums">{filteredMonthExpenses.length} pagamento(s)</p>
                </div>
              </div>

              {/* 4. Saldo Após Despesas (Recebido - Despesas Pagas) */}
              <div className={cn(
                "bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl border shadow-xs flex flex-col justify-between",
                balanceAfterExpenses >= 0 ? "border-slate-300 dark:border-zinc-700" : "border-rose-300 dark:border-rose-500/40"
              )}>
                <span className="text-slate-500 dark:text-zinc-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
                  Saldo após Despesas
                </span>
                <div className="mt-2">
                  <span className={cn(
                    "text-lg sm:text-xl font-bold tracking-tight tabular-nums",
                    balanceAfterExpenses >= 0 ? "text-slate-900 dark:text-zinc-100" : "text-rose-600 dark:text-rose-400"
                  )}>
                    R$ {balanceAfterExpenses.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">Recebido – Despesas pagas</p>
                </div>
              </div>

              {/* 5. Total Pendente */}
              <div className="col-span-2 sm:col-span-1 bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl border border-amber-200/80 dark:border-amber-500/30 shadow-xs flex flex-col justify-between">
                <span className="text-amber-700 dark:text-amber-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Total Pendente
                </span>
                <div className="mt-2">
                  <span className="text-lg sm:text-xl font-bold text-amber-600 dark:text-amber-400 tracking-tight tabular-nums">
                    R$ {totalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <p className="text-[11px] text-amber-600/80 dark:text-amber-400/75 mt-0.5">Aguardando quitação</p>
                </div>
              </div>
            </div>

            {/* 2. SEÇÃO EXCLUSIVA: DESPESAS DA COMPETÊNCIA */}
            <div className="bg-white dark:bg-[#141416] rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-zinc-900/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-zinc-800 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                    <Banknote size={15} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      Despesas da Competência {filterMonth ? `(${filterMonth})` : '(Todas)'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                      Total lançado para esta competência: <strong className="text-slate-900 dark:text-zinc-100 font-bold">R$ {totalCompetenceExpenses.toFixed(2)}</strong> ({filteredMonthExpenses.length} despesa{filteredMonthExpenses.length === 1 ? '' : 's'})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('chacara_expenses')}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 rounded-xl transition-colors cursor-pointer"
                  >
                    Gerenciar Despesas →
                  </button>
                </div>
              </div>

              {filteredMonthExpenses.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/80 dark:bg-zinc-900/70 border-b border-slate-200/60 dark:border-zinc-800">
                        <th className="px-4 py-2.5 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Data Pgto</th>
                        <th className="px-4 py-2.5 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Descrição</th>
                        <th className="px-4 py-2.5 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Categoria</th>
                        <th className="px-4 py-2.5 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right">Valor</th>
                        <th className="px-4 py-2.5 font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-center">Comprovante</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                      {filteredMonthExpenses.slice(0, 8).map(exp => (
                        <tr key={exp.id} className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors">
                          <td className="px-4 py-2.5 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                            {new Date(normalizeDateStr(exp.date) + 'T12:00:00').toLocaleDateString('pt-BR')}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-zinc-100 truncate max-w-xs">
                            {exp.description}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                              {exp.category}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-bold text-rose-600 dark:text-rose-400 text-right whitespace-nowrap tabular-nums">
                            R$ {Number(exp.amount).toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-center whitespace-nowrap">
                            {exp.receipt_url ? (
                              <button
                                onClick={() => setReceiptPreviewUrl(exp.receipt_url)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 rounded-md cursor-pointer"
                              >
                                <FileText size={12} /> Ver
                              </button>
                            ) : (
                              <span className="text-slate-300 dark:text-zinc-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredMonthExpenses.length > 8 && (
                    <div className="p-2.5 text-center bg-slate-50/50 dark:bg-zinc-900/50 border-t border-slate-100 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400">
                      Mostrando 8 de {filteredMonthExpenses.length} despesas. Clique em <strong>Gerenciar Despesas</strong> para ver todas.
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 dark:text-zinc-500">
                  Nenhuma despesa registrada para a competência {filterMonth || 'selecionada'}.
                </div>
              )}
            </div>

            {(() => {
              const toggleHistorySort = (field: 'name' | 'energy' | 'water' | 'total' | 'status') => {
                setHistorySort(prev => {
                  if (prev.field === field) {
                    return prev.dir === 'asc'
                      ? { field, dir: 'desc' }
                      : { field: 'default', dir: 'asc' };
                  }
                  return { field, dir: 'asc' };
                });
              };

              const renderSortIcon = (field: 'name' | 'energy' | 'water' | 'total' | 'status') => {
                if (historySort.field !== field) {
                  return <ArrowUpDown size={12} className="text-slate-300 dark:text-zinc-600 group-hover:text-slate-500 dark:group-hover:text-zinc-400 transition-colors shrink-0" />;
                }
                return historySort.dir === 'asc'
                  ? <ArrowUp size={12} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                  : <ArrowDown size={12} className="text-indigo-600 dark:text-indigo-400 shrink-0" />;
              };

              const todayStr = getLocalTodayStr();
              const usersMap = new Map<number, ChacaraUser>();
              users.forEach(u => usersMap.set(Number(u.id), u));

              const preparedRows = filteredBills.map(bill => {
                const user = usersMap.get(Number(bill.chacara_user_id));
                const isPaid = bill.status === 'paid';
                const paidAmt = isPaid ? bill.total : (bill.amount_paid || 0);
                const isPartial = !isPaid && (bill.status === 'partial' || paidAmt > 0);
                const remainingAmt = isPaid ? 0 : Math.max(0, fromCents(toCents(bill.total) - toCents(paidAmt)));

                const energyReadings = bill.energy_readings || [];
                const waterReadings = bill.water_readings || [];

                const energyConsumption = energyReadings.length > 0
                  ? energyReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
                  : (bill.curr_reading - bill.prev_reading) + ((bill.curr_reading_2 || 0) - (bill.prev_reading_2 || 0));
                const energyTotal = energyConsumption * bill.kwh_value;

                const waterConsumption = waterReadings.length > 0
                  ? waterReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
                  : (bill.water_curr_reading || 0) - (bill.water_prev_reading || 0) + ((bill.water_curr_reading_2 || 0) - (bill.water_prev_reading_2 || 0));
                const waterValueTotal = waterConsumption * (bill.water_value || 0);

                const apportionment = bill.include_apportionment ? (bill.apportionment_value || 0) : 0;
                const reserveFund = bill.include_reserve_fund ? (bill.reserve_fund || 0) : 0;
                const serviceFee = bill.water_service_fee || 0;

                const dueDateStr = normalizeDateStr(bill.due_date);
                const isOverdue = !isPaid && remainingAmt > 0 && Boolean(dueDateStr) && dueDateStr < todayStr;
                const statusRank = isPaid ? 2 : isPartial ? 1 : 0;

                return {
                  bill,
                  user,
                  isPaid,
                  isPartial,
                  isOverdue,
                  paidAmt,
                  remainingAmt,
                  energyConsumption,
                  energyTotal,
                  waterConsumption,
                  waterValueTotal,
                  apportionment,
                  reserveFund,
                  serviceFee,
                  dueDateStr,
                  statusRank,
                };
              });

              const sortedRows = historySort.field === 'default'
                ? preparedRows
                : [...preparedRows].sort((a, b) => {
                    const mult = historySort.dir === 'asc' ? 1 : -1;
                    switch (historySort.field) {
                      case 'name':
                        return (
                          (a.user?.name || '').localeCompare(b.user?.name || '', 'pt-BR') * mult ||
                          (b.bill.month_reference || '').localeCompare(a.bill.month_reference || '')
                        );
                      case 'energy':
                        return (toCents(a.energyTotal) - toCents(b.energyTotal)) * mult;
                      case 'water':
                        return (toCents(a.waterValueTotal) - toCents(b.waterValueTotal)) * mult;
                      case 'total':
                        return (toCents(a.bill.total) - toCents(b.bill.total)) * mult;
                      case 'status':
                        return (
                          (a.statusRank - b.statusRank) * mult ||
                          (a.user?.name || '').localeCompare(b.user?.name || '', 'pt-BR')
                        );
                      default:
                        return 0;
                    }
                  });

              const paidCount = preparedRows.filter(r => r.isPaid).length;
              const openCount = preparedRows.length - paidCount;
              const hasActiveFilters = Boolean(searchBill.trim() || filterMonth || statusFilter !== 'all');

              const colTotals = preparedRows.reduce(
                (acc, r) => {
                  acc.energyCents += toCents(r.energyTotal);
                  acc.waterCents += toCents(r.waterValueTotal);
                  acc.apportionmentCents += toCents(r.apportionment);
                  acc.reserveCents += toCents(r.reserveFund);
                  acc.serviceFeeCents += toCents(r.serviceFee);
                  acc.totalCents += toCents(r.bill.total);
                  return acc;
                },
                {
                  energyCents: 0,
                  waterCents: 0,
                  apportionmentCents: 0,
                  reserveCents: 0,
                  serviceFeeCents: 0,
                  totalCents: 0,
                }
              );

              const formatBRLValue = (value: number) =>
                `R$ ${fromCents(toCents(value)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

              return (
                <div className="bg-white dark:bg-[#141416] rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs overflow-hidden">
                  {/* Header & Filters Toolbar */}
                  <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-slate-50/40 dark:bg-zinc-900/40">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <History size={18} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                          Histórico de Lançamentos
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
                        {preparedRows.length === 0
                          ? 'Nenhum lançamento encontrado para os filtros atuais'
                          : `${preparedRows.length} ${preparedRows.length === 1 ? 'lançamento' : 'lançamentos'} · ${paidCount} ${paidCount === 1 ? 'pago' : 'pagos'} · ${openCount} em aberto`}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                      <div className="relative flex items-center gap-2 bg-white dark:bg-zinc-900 px-3 h-10 rounded-xl border border-slate-200/90 dark:border-zinc-800 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all w-full sm:w-64">
                        <Search size={15} className="text-slate-400 dark:text-zinc-500 shrink-0" />
                        <input
                          type="text"
                          placeholder="Buscar morador, valor, casa, CPF..."
                          value={searchBill}
                          onChange={(e) => setSearchBill(e.target.value)}
                          className="bg-transparent border-none focus:ring-0 text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 w-full outline-none"
                        />
                        {searchBill && (
                          <button
                            type="button"
                            onClick={() => setSearchBill('')}
                            className="text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-200 p-0.5 cursor-pointer"
                            title="Limpar busca"
                            aria-label="Limpar busca"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 bg-white dark:bg-zinc-900 px-3 h-10 rounded-xl border border-slate-200/90 dark:border-zinc-800 w-full sm:w-auto">
                        <Calendar size={15} className="text-slate-400 dark:text-zinc-500 shrink-0" />
                        <input
                          type="month"
                          value={filterMonth}
                          onChange={(e) => setFilterMonth(e.target.value)}
                          className="bg-transparent border-none focus:ring-0 text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-100 w-full outline-none"
                        />
                        {filterMonth && (
                          <button
                            type="button"
                            onClick={() => setFilterMonth('')}
                            className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 whitespace-nowrap font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 cursor-pointer shrink-0"
                            title="Ver todos os meses"
                          >
                            Todos
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 bg-white dark:bg-zinc-900 px-3 h-10 rounded-xl border border-slate-200/90 dark:border-zinc-800 w-full sm:w-auto">
                        <Filter size={15} className="text-slate-400 dark:text-zinc-500 shrink-0" />
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value as any)}
                          className="bg-transparent border-none focus:ring-0 text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-100 w-full outline-none cursor-pointer"
                        >
                          <option value="all" className="dark:bg-[#141416]">Todos Status</option>
                          <option value="pending" className="dark:bg-[#141416]">Pendente</option>
                          <option value="partial" className="dark:bg-[#141416]">Parcial</option>
                          <option value="paid" className="dark:bg-[#141416]">Pago</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={exportToPDF}
                        className="h-10 px-4 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-all flex items-center justify-center gap-2 font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download size={15} />
                        Exportar PDF
                      </button>
                    </div>
                  </div>

                  {/* Desktop Table View */}
                  <div className="overflow-x-auto hidden md:block">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/90 dark:bg-zinc-900/70 border-b border-slate-200/80 dark:border-zinc-800">
                          <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                            <button
                              type="button"
                              onClick={() => toggleHistorySort('name')}
                              className="group inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
                            >
                              Morador
                              {renderSortIcon('name')}
                            </button>
                          </th>
                          <th className="px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleHistorySort('energy')}
                              className="group inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer ml-auto"
                            >
                              Energia
                              {renderSortIcon('energy')}
                            </button>
                          </th>
                          <th className="px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleHistorySort('water')}
                              className="group inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer ml-auto"
                            >
                              Água
                              {renderSortIcon('water')}
                            </button>
                          </th>
                          <th className="px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right whitespace-nowrap">
                            Adv. / Cont.
                          </th>
                          <th className="px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right whitespace-nowrap">
                            F. Reserva
                          </th>
                          <th className="px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right whitespace-nowrap">
                            Taxa Serv.
                          </th>
                          <th className="px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleHistorySort('total')}
                              className="group inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer ml-auto"
                            >
                              Total
                              {renderSortIcon('total')}
                            </button>
                          </th>
                          <th className="px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleHistorySort('status')}
                              className="group inline-flex items-center justify-center gap-1.5 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer mx-auto"
                            >
                              Status
                              {renderSortIcon('status')}
                            </button>
                          </th>
                          <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-right whitespace-nowrap">
                            Ações
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                        {sortedRows.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-6 py-14 text-center">
                              <div className="max-w-sm mx-auto space-y-2">
                                <History size={36} className="mx-auto text-slate-300 dark:text-zinc-600" />
                                <p className="text-sm font-semibold text-slate-700 dark:text-zinc-200">
                                  Nenhum lançamento encontrado
                                </p>
                                <p className="text-xs text-slate-500 dark:text-zinc-400">
                                  Ajuste o mês de referência, o status ou o termo de busca para visualizar outros registros.
                                </p>
                                {hasActiveFilters && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSearchBill('');
                                      setFilterMonth('');
                                      setStatusFilter('all');
                                    }}
                                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors cursor-pointer"
                                  >
                                    Limpar filtros
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ) : (
                          sortedRows.map(({
                            bill,
                            user,
                            isPaid,
                            isPartial,
                            isOverdue,
                            paidAmt,
                            remainingAmt,
                            energyConsumption,
                            energyTotal,
                            waterConsumption,
                            waterValueTotal,
                            apportionment,
                            reserveFund,
                            serviceFee,
                            dueDateStr,
                          }) => {
                            const addressLabel = [
                              user?.street || user?.rua,
                              user?.house_number || user?.casa ? `Casa ${user?.house_number || user?.casa}` : ''
                            ].filter(Boolean).join(', ');

                            const dueDateLabel = dueDateStr
                              ? new Date(dueDateStr + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
                              : '';

                            return (
                              <tr
                                key={`desktop-${bill.id}`}
                                id={`bill-${bill.id}`}
                                className={cn(
                                  "group transition-colors",
                                  isPaid
                                    ? "bg-slate-50/40 dark:bg-white/[0.015] hover:bg-slate-50/90 dark:hover:bg-white/[0.03]"
                                    : "hover:bg-slate-50/70 dark:hover:bg-white/[0.03]",
                                  highlightedBillId === bill.id && "bg-indigo-50/90 dark:bg-indigo-500/15 ring-2 ring-indigo-500 ring-inset"
                                )}
                              >
                                <td className="px-4 py-3.5 min-w-[210px] max-w-[290px]">
                                  <div className="flex items-baseline gap-2 min-w-0">
                                    <span className={cn(
                                      "font-semibold text-sm truncate",
                                      isPaid ? "text-slate-600 dark:text-zinc-300" : "text-slate-900 dark:text-[#f5f5f7]"
                                    )}>
                                      {user?.name || 'Não Identificado'}
                                    </span>
                                    {!filterMonth && bill.month_reference && (
                                      <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 shrink-0 tabular-nums">
                                        · {formatMonthReferenceLabel(bill.month_reference)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                                    {user?.phone && <span className="tabular-nums">{user.phone}</span>}
                                    {addressLabel && (
                                      <span>{user?.phone ? '· ' : ''}{addressLabel}</span>
                                    )}
                                    {user?.cpf && (
                                      <span className="font-mono text-slate-400 dark:text-zinc-500">
                                        {(user?.phone || addressLabel) ? '· ' : ''}CPF {user.cpf}
                                      </span>
                                    )}
                                    {dueDateLabel && !isPaid && (
                                      <span className={cn(
                                        "tabular-nums",
                                        isOverdue ? "text-rose-600 dark:text-rose-400 font-semibold" : "text-slate-400 dark:text-zinc-500"
                                      )}>
                                        {(user?.phone || addressLabel || user?.cpf) ? '· ' : ''}
                                        {isOverdue ? `Vencida ${dueDateLabel}` : `Venc. ${dueDateLabel}`}
                                      </span>
                                    )}
                                  </div>
                                </td>

                                <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap align-middle">
                                  {energyTotal > 0 ? (
                                    <div>
                                      <span className={cn("text-sm font-medium", isPaid ? "text-slate-500 dark:text-zinc-400" : "text-slate-800 dark:text-zinc-200")}>
                                        {formatBRLValue(energyTotal)}
                                      </span>
                                      {energyConsumption > 0 && (
                                        <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                                          {Number(energyConsumption).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kWh
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-300 dark:text-zinc-600">—</span>
                                  )}
                                </td>

                                <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap align-middle">
                                  {waterValueTotal > 0 ? (
                                    <div>
                                      <span className={cn("text-sm font-medium", isPaid ? "text-slate-500 dark:text-zinc-400" : "text-slate-800 dark:text-zinc-200")}>
                                        {formatBRLValue(waterValueTotal)}
                                      </span>
                                      {waterConsumption > 0 && (
                                        <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                                          {Number(waterConsumption).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m³
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-300 dark:text-zinc-600">—</span>
                                  )}
                                </td>

                                <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap align-middle text-sm">
                                  {apportionment > 0 ? (
                                    <span className={isPaid ? "text-slate-500 dark:text-zinc-400" : "text-slate-700 dark:text-zinc-300"}>
                                      {formatBRLValue(apportionment)}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-slate-300 dark:text-zinc-600">—</span>
                                  )}
                                </td>

                                <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap align-middle text-sm">
                                  {reserveFund > 0 ? (
                                    <span className={isPaid ? "text-slate-500 dark:text-zinc-400" : "text-slate-700 dark:text-zinc-300"}>
                                      {formatBRLValue(reserveFund)}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-slate-300 dark:text-zinc-600">—</span>
                                  )}
                                </td>

                                <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap align-middle text-sm">
                                  {serviceFee > 0 ? (
                                    <span className={isPaid ? "text-slate-500 dark:text-zinc-400" : "text-slate-700 dark:text-zinc-300"}>
                                      {formatBRLValue(serviceFee)}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-slate-300 dark:text-zinc-600">—</span>
                                  )}
                                </td>

                                <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap align-middle">
                                  <span className={cn(
                                    "text-sm font-bold",
                                    isPaid
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : "text-slate-900 dark:text-zinc-100"
                                  )}>
                                    {formatBRLValue(bill.total)}
                                  </span>
                                  {isPartial && (
                                    <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                      Resta {formatBRLValue(remainingAmt)}
                                    </div>
                                  )}
                                </td>

                                <td className="px-3 py-3.5 text-center align-middle whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatusClick(bill)}
                                    className={cn(
                                      "px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 uppercase tracking-wider cursor-pointer",
                                      isPaid
                                        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25 hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                                        : isPartial
                                          ? "bg-amber-500 text-white hover:bg-amber-600 shadow-xs"
                                          : isOverdue
                                            ? "bg-rose-600 text-white hover:bg-rose-700 shadow-xs"
                                            : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs"
                                    )}
                                  >
                                    {isPaid ? <Check size={13} /> : isPartial ? <CheckCircle size={13} /> : <Check size={13} />}
                                    {isPaid ? 'Pago' : isPartial ? 'Parcial' : 'Receber'}
                                  </button>
                                  {(isPaid || isPartial) && bill.payment_date && (
                                    <div className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1 tabular-nums">
                                      Em {new Date(bill.payment_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                                    </div>
                                  )}
                                  {isPartial && (
                                    <div className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                                      Pago {formatBRLValue(paidAmt)}
                                    </div>
                                  )}
                                </td>

                                <td className="px-4 py-3.5 text-right align-middle whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setInvoiceDetailsModal({ isOpen: true, bill })}
                                      className="p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition-colors cursor-pointer"
                                      title="Ver Extrato / PDF"
                                    >
                                      <FileText size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => sendWhatsApp(bill)}
                                      className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 rounded-lg transition-colors cursor-pointer"
                                      title="Enviar WhatsApp"
                                    >
                                      <WhatsAppIcon size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleEditBill(bill)}
                                      className="p-2 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
                                      title="Editar Lançamento"
                                    >
                                      <Edit2 size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteBill(bill.id)}
                                      className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer"
                                      title="Excluir Lançamento"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                      {sortedRows.length > 0 && (
                        <tfoot>
                          <tr className="bg-slate-50/95 dark:bg-zinc-900/80 border-t border-slate-200/80 dark:border-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-200 tabular-nums">
                            <td className="px-4 py-3">
                              Totais ({sortedRows.length} {sortedRows.length === 1 ? 'conta' : 'contas'})
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              {formatBRLValue(fromCents(colTotals.energyCents))}
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              {formatBRLValue(fromCents(colTotals.waterCents))}
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              {formatBRLValue(fromCents(colTotals.apportionmentCents))}
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              {formatBRLValue(fromCents(colTotals.reserveCents))}
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              {formatBRLValue(fromCents(colTotals.serviceFeeCents))}
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap text-sm font-black text-slate-900 dark:text-white">
                              {formatBRLValue(fromCents(colTotals.totalCents))}
                            </td>
                            <td colSpan={2} className="px-4 py-3 text-right text-[11px] font-semibold text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                              Recebido: <span className="text-emerald-600 dark:text-emerald-400">{formatBRLValue(totalPaid)}</span>
                              {' · '}
                              Em aberto: <span className="text-amber-600 dark:text-amber-400">{formatBRLValue(totalPending)}</span>
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden divide-y divide-slate-100 dark:divide-zinc-800">
                    {sortedRows.length === 0 ? (
                      <div className="p-8 text-center text-slate-400 dark:text-zinc-500 space-y-2">
                        <History size={40} className="mx-auto opacity-30" />
                        <p className="text-sm font-semibold text-slate-600 dark:text-zinc-300">Nenhum lançamento encontrado.</p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchBill('');
                              setFilterMonth('');
                              setStatusFilter('all');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15"
                          >
                            Limpar filtros
                          </button>
                        )}
                      </div>
                    ) : (
                      sortedRows.map(({
                        bill,
                        user,
                        isPaid,
                        isPartial,
                        isOverdue,
                        paidAmt,
                        remainingAmt,
                        energyTotal,
                        waterValueTotal,
                        apportionment,
                        reserveFund,
                        serviceFee,
                        dueDateStr,
                      }) => {
                        const addressLabel = [
                          user?.street || user?.rua,
                          user?.house_number || user?.casa ? `Casa ${user?.house_number || user?.casa}` : ''
                        ].filter(Boolean).join(', ');

                        const dueDateLabel = dueDateStr
                          ? new Date(dueDateStr + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
                          : '';

                        const breakdownItems = [
                          energyTotal > 0 ? { label: 'Energia', value: energyTotal } : null,
                          waterValueTotal > 0 ? { label: 'Água', value: waterValueTotal } : null,
                          apportionment > 0 ? { label: 'Adv./Cont.', value: apportionment } : null,
                          reserveFund > 0 ? { label: 'F. Reserva', value: reserveFund } : null,
                          serviceFee > 0 ? { label: 'Taxa Serv.', value: serviceFee } : null,
                        ].filter(Boolean) as Array<{ label: string; value: number }>;

                        return (
                          <div
                            key={`mobile-${bill.id}`}
                            id={`bill-mob-${bill.id}`}
                            className={cn(
                              "p-4 space-y-3 transition-colors",
                              isPaid ? 'bg-slate-50/50 dark:bg-white/[0.015]' : 'bg-white dark:bg-[#141416]',
                              highlightedBillId === bill.id && "bg-indigo-50 dark:bg-indigo-500/15 ring-2 ring-indigo-500 ring-inset"
                            )}
                          >
                            <div className="flex justify-between items-start gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-baseline gap-1.5 min-w-0">
                                  <h4 className={cn(
                                    "font-bold text-sm truncate",
                                    isPaid ? "text-slate-600 dark:text-zinc-300" : "text-slate-900 dark:text-[#f5f5f7]"
                                  )}>
                                    {user?.name || 'Não Identificado'}
                                  </h4>
                                  {bill.month_reference && (
                                    <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 shrink-0">
                                      · {formatMonthReferenceLabel(bill.month_reference)}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                                  {user?.phone && <span className="tabular-nums">{user.phone}</span>}
                                  {addressLabel && <span>{user?.phone ? '· ' : ''}{addressLabel}</span>}
                                  {dueDateLabel && !isPaid && (
                                    <span className={isOverdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                                      {(user?.phone || addressLabel) ? '· ' : ''}
                                      {isOverdue ? `Vencida ${dueDateLabel}` : `Venc. ${dueDateLabel}`}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="text-right shrink-0 tabular-nums">
                                <p className={cn(
                                  "text-lg font-black",
                                  isPaid ? "text-emerald-700 dark:text-emerald-400" : "text-slate-900 dark:text-zinc-100"
                                )}>
                                  {formatBRLValue(bill.total)}
                                </p>
                                {isPartial && (
                                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                    Resta {formatBRLValue(remainingAmt)}
                                  </p>
                                )}
                              </div>
                            </div>

                            {breakdownItems.length > 0 && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                                {breakdownItems.map((item, idx) => (
                                  <span key={item.label}>
                                    {idx > 0 && <span className="mr-3 text-slate-300 dark:text-zinc-700">·</span>}
                                    <span>{item.label}: </span>
                                    <strong className="font-semibold text-slate-700 dark:text-zinc-200">{formatBRLValue(item.value)}</strong>
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleToggleStatusClick(bill)}
                                className={cn(
                                  "w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 uppercase tracking-wider cursor-pointer",
                                  isPaid
                                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25"
                                    : isPartial
                                      ? "bg-amber-500 text-white"
                                      : isOverdue
                                        ? "bg-rose-600 text-white"
                                        : "bg-indigo-600 text-white"
                                )}
                              >
                                {isPaid ? <Check size={16} /> : isPartial ? <CheckCircle size={16} /> : <Check size={16} />}
                                {isPaid ? 'Pago' : isPartial ? `Parcial (Pago ${formatBRLValue(paidAmt)})` : 'Receber'}
                              </button>

                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setInvoiceDetailsModal({ isOpen: true, bill })}
                                  className="py-2.5 px-3 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-500/25 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all active:scale-95"
                                  title="Ver Extrato"
                                >
                                  <FileText size={16} />
                                  Extrato PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => sendWhatsApp(bill)}
                                  className="py-2.5 px-3 bg-green-500 text-white rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all active:scale-95"
                                  title="WhatsApp"
                                >
                                  <WhatsAppIcon size={16} />
                                  WhatsApp
                                </button>
                              </div>
                            </div>

                            <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-zinc-800/70">
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleEditBill(bill)}
                                  className="p-2 bg-slate-50 dark:bg-white/[0.06] text-slate-600 dark:text-zinc-300 rounded-lg"
                                  title="Editar Lançamento"
                                >
                                  <Edit2 size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBill(bill.id)}
                                  className="p-2 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 rounded-lg"
                                  title="Excluir Lançamento"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                              {bill.payment_date && (
                                <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 tabular-nums">
                                  Pago em {new Date(bill.payment_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })()}
          </motion.div>
        )}

        {activeTab === 'chacara_settings' && (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}
            className="max-w-2xl mx-auto space-y-6"
          >
            {/* Aparência do Sistema */}
            <div className="bg-white dark:bg-[#141416] rounded-2xl shadow-xs border border-slate-200/80 dark:border-zinc-800 p-5 md:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">Aparência do Sistema</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">Escolha entre tema Claro, Escuro ou automático do dispositivo</p>
                </div>
                <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800">
                  {([
                    { id: 'light', label: 'Claro' },
                    { id: 'dark', label: 'Escuro' },
                    { id: 'system', label: 'Sistema' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setThemeMode(opt.id)}
                      className={cn(
                        'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                        themeMode === opt.id
                          ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#141416] rounded-2xl shadow-xs border border-slate-200/80 dark:border-zinc-800 p-5 md:p-8">
              <h3 className="text-xl font-bold text-slate-800 dark:text-zinc-100 mb-6 md:mb-8 flex items-center gap-2">
                <SettingsIcon size={24} className="text-indigo-600 dark:text-indigo-400" />
                Configurações Padrão
              </h3>
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Valor do kWh Padrão (R$)</label>
                    <input 
                      type="number"
                      step="0.01"
                      value={settingsForm.default_kwh}
                      onChange={e => setSettingsForm({ ...settingsForm, default_kwh: Number(e.target.value) })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Valor da Água Padrão (R$/m³)</label>
                    <input 
                      type="number"
                      step="0.01"
                      value={settingsForm.default_water_value}
                      onChange={e => setSettingsForm({ ...settingsForm, default_water_value: Number(e.target.value) })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Taxa de Serviço Água Padrão (R$)</label>
                    <input 
                      type="number"
                      step="0.01"
                      value={settingsForm.default_water_service_fee || 0}
                      onChange={e => setSettingsForm({ ...settingsForm, default_water_service_fee: Number(e.target.value) })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Valor do Pag. Adv. e Cont. Padrão (R$)</label>
                    <input 
                      type="number"
                      step="0.01"
                      value={settingsForm.default_apportionment_value}
                      onChange={e => setSettingsForm({ ...settingsForm, default_apportionment_value: Number(e.target.value) })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Valor Fundo de Reserva (R$)</label>
                    <input 
                      type="number"
                      step="0.01"
                      value={settingsForm.reserve_fund_value}
                      onChange={e => setSettingsForm({ ...settingsForm, reserve_fund_value: Number(e.target.value) })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Dia Padrão da Leitura</label>
                    <input 
                      type="number"
                      min="1"
                      max="31"
                      value={settingsForm.default_reading_day}
                      onChange={e => setSettingsForm({ ...settingsForm, default_reading_day: Number(e.target.value) })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Dia Padrão de Vencimento</label>
                    <input 
                      type="number"
                      min="1"
                      max="31"
                      value={settingsForm.default_due_day}
                      onChange={e => setSettingsForm({ ...settingsForm, default_due_day: Number(e.target.value) })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Mês de Referência Padrão (YYYY-MM)</label>
                    <input 
                      type="month"
                      value={settingsForm.default_month_reference || ''}
                      onChange={e => setSettingsForm({ ...settingsForm, default_month_reference: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase mb-1">Observação Padrão (WhatsApp)</label>
                    <textarea 
                      value={settingsForm.whatsapp_observation || ''}
                      onChange={e => setSettingsForm({ ...settingsForm, whatsapp_observation: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-medium text-slate-900 dark:text-zinc-100 min-h-[100px]"
                      placeholder="Mensagem adicional que será enviada no final do WhatsApp..."
                    />
                  </div>
                </div>
                <button 
                  onClick={handleSaveSettings}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 shadow-sm transition-all mt-4 cursor-pointer"
                >
                  <Save size={20} />
                  Salvar Configurações
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Payment Date Modal */}
      <AnimatePresence>
        {paymentDateModal.isOpen && paymentDateModal.bill && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }} transition={{ duration: 0.15, ease: "easeOut" }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[70] p-4"
          >
              <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }} transition={{ duration: 0.15, ease: "easeOut" }}
              className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 w-full max-w-md shadow-2xl"
            >
              <h3 className="text-xl font-black text-gray-900 dark:text-zinc-100 mb-4">Confirmar Pagamento</h3>
              <p className="text-gray-600 dark:text-zinc-400 mb-6">
                Selecione os itens que foram pagos.
              </p>
              
              <div className="mb-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase mb-2">Data de Pagamento</label>
                  <input 
                    type="date" 
                    value={paymentDateModal.date}
                    onChange={e => setPaymentDateModal({ ...paymentDateModal, date: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-gray-900 dark:text-zinc-100"
                  />
                </div>
                
                <div className="flex items-center gap-2 mb-4">
                  <input
                    type="checkbox"
                    id="isDivergent"
                    checked={paymentDateModal.isDivergent}
                    onChange={e => setPaymentDateModal({ ...paymentDateModal, isDivergent: e.target.checked })}
                    className="w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <label htmlFor="isDivergent" className="text-sm font-medium text-gray-700 dark:text-zinc-300">Pagamento Divergente</label>
                </div>

                <div className="space-y-2 border border-gray-100 dark:border-zinc-800 rounded-xl p-4 bg-gray-50/50 dark:bg-zinc-900/50">
                  <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase mb-3">Itens da Conta</label>
                  {paymentDateModal.bill && (() => {
                    const cats = calculateBillCategories(paymentDateModal.bill);
                    const items = [
                      { key: 'reserve_fund', label: 'Fundo de reserva', value: cats.reserve_fund },
                      { key: 'water_service_fee', label: 'Prestador de serviço', value: cats.water_service_fee },
                      { key: 'water_total', label: 'Conta de água', value: cats.water_total },
                      { key: 'energy_total', label: 'Conta de energia', value: cats.energy_total },
                      { key: 'apportionment', label: 'Pag. Adv. e Cont.', value: cats.apportionment }
                    ].filter(item => item.value > 0);

                    return items.map(item => (
                      <label key={item.key} className="flex items-center justify-between p-2 hover:bg-white dark:hover:bg-zinc-800 rounded-lg cursor-pointer transition-colors">
                        <div className="flex items-center gap-3">
                          <input 
                            type="checkbox" 
                            checked={!!paymentDateModal.paidCategories[item.key]}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              const newCategories = { ...paymentDateModal.paidCategories, [item.key]: checked };
                              const newAmount = items.reduce((sum, i) => sum + (newCategories[i.key] ? i.value : 0), 0);
                              setPaymentDateModal({ 
                                ...paymentDateModal, 
                                paidCategories: newCategories,
                                amountPaid: newAmount
                              });
                            }}
                            className="w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-sm font-medium text-gray-700 dark:text-zinc-200">{item.label}</span>
                        </div>
                        <span className="text-sm font-bold text-gray-900 dark:text-zinc-100 tabular-nums">R$ {item.value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </label>
                    ));
                  })()}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase mb-2">Valor Total Pago (R$)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={paymentDateModal.amountPaid}
                    onChange={e => setPaymentDateModal({ ...paymentDateModal, amountPaid: Number(e.target.value) })}
                    disabled={!paymentDateModal.isDivergent}
                    className={cn(
                      "w-full px-4 py-3 bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none font-bold text-gray-900 dark:text-zinc-100 transition-all",
                      !paymentDateModal.isDivergent && "opacity-50 cursor-not-allowed"
                    )}
                  />
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">Total da conta: R$ {paymentDateModal.bill?.total?.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0,00'}</p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex gap-3">
                  <button 
                    onClick={() => setPaymentDateModal({ isOpen: false, bill: null, date: '', amountPaid: 0, paidCategories: {}, isDivergent: false })}
                    className="flex-1 py-3 bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200 rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-zinc-700 transition-all"
                  >
                    Fechar
                  </button>
                  <button 
                    onClick={() => handleConfirmToggleStatus(paymentDateModal.bill!, 'paid', paymentDateModal.date, paymentDateModal.amountPaid, paymentDateModal.paidCategories, paymentDateModal.isDivergent)}
                    className="flex-1 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-all shadow-sm"
                  >
                    Confirmar
                  </button>
                </div>
                {paymentDateModal.bill?.status !== 'pending' && (
                  <button 
                    onClick={() => handleConfirmToggleStatus(paymentDateModal.bill!, 'pending', null, 0, {})}
                    className="w-full py-3 bg-red-50 dark:bg-rose-500/15 text-red-600 dark:text-rose-400 rounded-xl font-bold hover:bg-red-100 dark:hover:bg-rose-500/25 transition-all"
                  >
                    Cancelar Pagamento
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Receipt Preview Modal (avoids window.open popup blocking) */}
      {receiptPreviewUrl && createPortal(
        <div
          className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReceiptPreviewUrl(null)}
        >
          <div
            className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-zinc-800 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-zinc-100">Comprovante Anexado</span>
              <button
                type="button"
                onClick={() => setReceiptPreviewUrl(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-slate-50 dark:bg-zinc-950 flex items-center justify-center min-h-[300px]">
              {receiptPreviewUrl.startsWith('data:application/pdf') || receiptPreviewUrl.toLowerCase().includes('.pdf') ? (
                <iframe src={receiptPreviewUrl} className="w-full h-[70vh] rounded-lg border border-slate-200 dark:border-zinc-800" title="Comprovante PDF" />
              ) : (
                <img src={receiptPreviewUrl} alt="Comprovante" className="max-w-full max-h-[75vh] object-contain rounded-lg" />
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {pendingDetailsModal.isOpen && pendingDetailsModal.user && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center md:p-4 bg-black/60 backdrop-blur-sm shadow-2xl">
          {isGeneratingPdf && (
            <div className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-sm flex items-center justify-center">
              <div className="bg-white dark:bg-[#1c1c1e] dark:border dark:border-white/[0.1] p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="font-bold text-gray-800 dark:text-[#f5f5f7] text-sm uppercase tracking-widest">Gerando PDF...</p>
              </div>
            </div>
          )}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white dark:bg-[#1c1c1e] dark:border dark:border-white/[0.08] md:rounded-3xl shadow-2xl w-full h-full md:h-auto md:max-w-4xl md:max-h-[90vh] flex flex-col overflow-hidden overscroll-contain"
          >
            <div ref={modalContentRef} className="flex-1 min-h-0 overflow-hidden flex flex-col">
              <div className="px-6 py-5 border-b border-gray-100 dark:border-white/[0.08] bg-gray-50/80 dark:bg-white/[0.03] flex items-center justify-between">
                <div>
                  <h3 className="font-black text-gray-900 dark:text-[#f5f5f7] text-lg uppercase tracking-tight flex items-center gap-3">
                    <Eye className="text-indigo-600 dark:text-indigo-400" size={24} />
                    Extrato de Pendências
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 font-bold uppercase tracking-widest mt-1">
                    {pendingDetailsModal.user.name}
                    {((pendingDetailsModal.user.street || pendingDetailsModal.user.rua) || (pendingDetailsModal.user.house_number || pendingDetailsModal.user.casa)) && (
                      <span className="font-normal text-gray-400 dark:text-zinc-500 normal-case ml-2">
                        • {[cleanAddressNumber(pendingDetailsModal.user.street || pendingDetailsModal.user.rua), cleanAddressNumber(pendingDetailsModal.user.house_number || pendingDetailsModal.user.casa)].filter(Boolean).join(' / ')}
                      </span>
                    )}
                    {pendingDetailsModal.user.cpf && (
                      <span className="font-mono text-gray-400 dark:text-zinc-500 normal-case ml-2">
                        • CPF: {pendingDetailsModal.user.cpf}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 no-export">
                  <button 
                    onClick={() => exportPendingDetailsToPDF(modalContentRef, `extrato-${pendingDetailsModal.user?.name.toLowerCase().replace(/\s+/g, '-')}`, 'save')}
                    className="flex items-center gap-2 bg-white dark:bg-zinc-900 text-gray-700 dark:text-zinc-200 px-4 py-2 rounded-xl text-xs font-bold border border-gray-200 dark:border-white/[0.1] hover:bg-gray-50 dark:hover:bg-white/[0.08] transition-all shadow-sm"
                  >
                    <FileDown size={14} />
                    PDF
                  </button>
                  <button 
                    onClick={() => {
                      const user = pendingDetailsModal.user;
                      const pendingBills = bills.filter(b => b.chacara_user_id === user?.id && b.status !== 'paid');
                      const shareText = user ? getPendingSummaryWhatsAppMessage(user, pendingBills, settings) : undefined;
                      exportPendingDetailsToPDF(modalContentRef, `extrato-${pendingDetailsModal.user?.name.toLowerCase().replace(/\s+/g, '-')}`, 'share', shareText);
                    }}
                    className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-4 py-2 rounded-xl text-xs font-bold border border-indigo-100 dark:border-indigo-500/25 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-all shadow-sm"
                    title="Compartilhar PDF"
                  >
                    <Share2 size={14} />
                    Compartilhar
                  </button>
                  <button 
                    onClick={() => setPendingDetailsModal({ isOpen: false, user: null })}
                    className="p-2 hover:bg-gray-200 dark:hover:bg-white/[0.1] rounded-full transition-colors"
                  >
                    <XCircle size={24} className="text-gray-400 dark:text-zinc-500" />
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-y-auto flex-1 bg-gray-50/30 dark:bg-[#0b0b0c]/40 report-container">
                <div className="space-y-6">
                  {bills.filter(b => {
                    if (b.chacara_user_id !== pendingDetailsModal.user?.id || b.status === 'paid') return false;
                    const [y, m] = b.month_reference.split('-');
                    if (detailsYearFilter !== 'all' && y !== detailsYearFilter) return false;
                    if (detailsMonthFilter !== 'all' && m !== detailsMonthFilter) return false;
                    return true;
                  })
                    .sort((a, b) => a.month_reference.localeCompare(b.month_reference))
                    .map((bill) => {
                      const [year, month] = bill.month_reference.split('-');
                      const monthName = new Date(Number(year), Number(month) - 1).toLocaleString('pt-BR', { month: 'long' });
                      const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
                      
                      const energyReadings = bill.energy_readings || [];
                      const waterReadings = bill.water_readings || [];
                      const consumption = energyReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0);
                      const waterConsumption = waterReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0);
                      const energyTotal = consumption * bill.kwh_value;
                      const waterTotalDetail = (waterConsumption * (bill.water_value || 0)) + (bill.water_service_fee || 0);
                      const pendingAmount = bill.total - (bill.amount_paid || 0);

                      return (
                        <div key={bill.id} className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm overflow-hidden report-card">
                          <div className="bg-indigo-50/50 dark:bg-indigo-500/10 px-5 py-3 border-b border-indigo-100 dark:border-indigo-500/20 flex justify-between items-center report-section-header">
                            <div className="flex flex-col flex-shrink-0">
                              <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-0.5">{pendingDetailsModal.user?.name}</span>
                              <span className="font-black text-indigo-900 dark:text-indigo-200 uppercase tracking-tighter whitespace-nowrap min-w-fit">{capitalizedMonth} / {year}</span>
                              {bill.due_date && (
                                <span className="text-[10px] font-bold text-indigo-400 dark:text-indigo-300/80 uppercase tracking-widest">
                                  Vencimento: {new Date(bill.due_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 no-export">
                              <button
                                onClick={() => handleToggleStatusClick(bill)}
                                className="text-[11px] font-black bg-indigo-600 text-white px-6 py-2 rounded-xl hover:bg-indigo-700 transition-all flex items-center gap-2 uppercase tracking-wider shadow-sm active:scale-95"
                              >
                                <Check size={14} />
                                RECEBER
                              </button>
                              <span className="text-xs font-bold px-3 py-1 bg-red-100 dark:bg-rose-500/20 text-red-700 dark:text-rose-300 rounded-full uppercase">Pendente: R$ {pendingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="hidden show-on-export">
                              <span className="text-sm font-black text-rose-600">PENDENTE: R$ {pendingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          </div>
                          
                          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                              <div>
                                <h4 className="text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                  <Zap size={12} className="text-amber-500" /> Energia
                                </h4>
                                {energyReadings.length > 0 ? (
                                  <div className="space-y-2">
                                    {energyReadings.map((r, idx) => (
                                      <div key={idx} className="bg-gray-50 dark:bg-white/[0.04] p-2 rounded-lg text-xs">
                                        <div className="flex justify-between text-gray-500 dark:text-zinc-400">
                                          <span>Padrão {idx + 1}:</span>
                                          <span className="font-mono">{r.prev.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} → {r.curr.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</span>
                                        </div>
                                        <div className="flex justify-between font-bold text-gray-700 dark:text-zinc-200 mt-1">
                                          <span>Consumo:</span>
                                          <span>{Number(r.curr - r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kWh</span>
                                        </div>
                                      </div>
                                    ))}
                                    <div className="pt-2 border-t border-gray-100 dark:border-white/[0.06] flex justify-between text-xs font-bold text-gray-900 dark:text-[#f5f5f7]">
                                      <span>Subtotal Energia:</span>
                                      <span>R$ {energyTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                  </div>
                                ) : <p className="text-xs text-gray-400 dark:text-zinc-500 italic">Não aplicável</p>}
                              </div>
                            </div>

                            <div className="space-y-4">
                              <div>
                                <h4 className="text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                  <Droplets size={12} className="text-blue-500" /> Água
                                </h4>
                                {waterReadings.length > 0 ? (
                                  <div className="space-y-2">
                                    {waterReadings.map((r, idx) => (
                                      <div key={idx} className="bg-gray-50 dark:bg-white/[0.04] p-2 rounded-lg text-xs">
                                        <div className="flex justify-between text-gray-500 dark:text-zinc-400">
                                          <span>Mesa/Hidrômetro {idx + 1}:</span>
                                          <span className="font-mono">{r.prev.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} → {r.curr.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</span>
                                        </div>
                                        <div className="flex justify-between font-bold text-gray-700 dark:text-zinc-200 mt-1">
                                          <span>Consumo:</span>
                                          <span>{Number(r.curr - r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m³</span>
                                        </div>
                                      </div>
                                    ))}
                                    <div className="flex justify-between text-xs text-gray-600 dark:text-zinc-400 mt-1">
                                        <span>Taxa Prestador:</span>
                                        <span>R$ {(bill.water_service_fee || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                      </div>
                                    <div className="pt-2 border-t border-gray-100 dark:border-white/[0.06] flex justify-between text-xs font-bold text-gray-900 dark:text-[#f5f5f7]">
                                      <span>Subtotal Água:</span>
                                      <span>R$ {waterTotalDetail.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                  </div>
                                ) : <p className="text-xs text-gray-400 dark:text-zinc-500 italic">Não aplicável</p>}
                              </div>
                            </div>
                          </div>

                          <div className="bg-gray-50/50 dark:bg-white/[0.02] p-5 pt-0 grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-indigo-50/30 dark:bg-indigo-500/10 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-500/20">
                              <span className="text-[10px] block font-bold text-indigo-400 dark:text-indigo-300 uppercase">Fundo de Reserva</span>
                              <span className="text-sm font-bold text-indigo-900 dark:text-indigo-200">R$ {(bill.reserve_fund || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="bg-indigo-50/30 dark:bg-indigo-500/10 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-500/20">
                              <span className="text-[10px] block font-bold text-indigo-400 dark:text-indigo-300 uppercase">Rateio Adv/Cont</span>
                              <span className="text-sm font-bold text-indigo-900 dark:text-indigo-200">R$ {(bill.apportionment_value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="bg-indigo-900 p-3 rounded-xl shadow-lg">
                              <span className="text-[10px] block font-bold text-indigo-200 uppercase">Total do Mês</span>
                              <span className="text-sm font-black text-white">R$ {bill.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          </div>
                          
                          {bill.amount_paid > 0 && (
                            <div className="px-5 pb-5 flex justify-end">
                              <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-3 py-1 rounded-full border border-emerald-100 dark:border-emerald-500/25">
                                Pago: R$ {(bill.amount_paid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="px-6 py-5 bg-gray-50 dark:bg-white/[0.03] border-t border-gray-100 dark:border-white/[0.08] flex flex-wrap gap-4 justify-between items-center report-total-footer">
                <div className="text-gray-500 dark:text-zinc-400 text-xs font-bold">
                  Total Pendente Geral: <span className="text-red-600 dark:text-rose-400 font-black text-lg ml-2">R$ {
                    bills.filter(b => b.chacara_user_id === pendingDetailsModal.user?.id && b.status !== 'paid')
                      .reduce((acc, b) => acc + (b.total - (b.amount_paid || 0)), 0)
                      .toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                  }</span>
                </div>
                
                {settings.whatsapp_observation && (
                  <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-500/15 border border-amber-100 dark:border-amber-500/25 rounded-2xl text-xs text-amber-800 dark:text-amber-300 italic show-on-export w-full">
                    <p className="font-bold uppercase tracking-widest mb-1 not-italic text-amber-900 dark:text-amber-200">Observações:</p>
                    <div className="whitespace-pre-wrap">{settings.whatsapp_observation}</div>
                  </div>
                )}

                <div className="flex gap-3 no-export">
                  <button 
                    onClick={() => {
                      const user = pendingDetailsModal.user;
                      const pendingBills = bills.filter(b => b.chacara_user_id === user?.id && b.status !== 'paid');
                      const shareText = user ? getPendingSummaryWhatsAppMessage(user, pendingBills, settings) : undefined;
                      exportPendingDetailsToPDF(modalContentRef, `extrato-${pendingDetailsModal.user?.name.toLowerCase().replace(/\s+/g, '-')}`, 'share', shareText);
                    }}
                    className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-all shadow-sm active:scale-95 no-export"
                  >
                    <Share2 size={16} />
                    Compartilhar PDF
                  </button>
                  <button 
                    onClick={() => setPendingDetailsModal({ isOpen: false, user: null })}
                    className="bg-gray-200 dark:bg-white/[0.1] text-gray-700 dark:text-zinc-200 px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-300 dark:hover:bg-white/[0.16] transition-all shadow-md active:scale-95 no-export"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {invoiceDetailsModal.isOpen && invoiceDetailsModal.bill && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center md:p-4 bg-black/60 backdrop-blur-sm shadow-2xl">
          {isGeneratingPdf && (
            <div className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-sm flex items-center justify-center">
              <div className="bg-white dark:bg-[#1c1c1e] dark:border dark:border-white/[0.1] p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="font-bold text-gray-800 dark:text-[#f5f5f7] text-sm uppercase tracking-widest">Gerando PDF...</p>
              </div>
            </div>
          )}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white dark:bg-[#1c1c1e] dark:border dark:border-white/[0.08] md:rounded-3xl shadow-2xl w-full h-full md:h-auto md:max-w-4xl md:max-h-[90vh] flex flex-col overflow-hidden overscroll-contain"
          >
            <div ref={invoiceModalRef} className="flex-1 min-h-0 overflow-hidden flex flex-col">
              {(() => {
                const bill = invoiceDetailsModal.bill!;
                const user = users.find(u => u.id === bill.chacara_user_id);
                const [year, month] = bill.month_reference.split('-');
                const monthName = new Date(Number(year), Number(month) - 1).toLocaleString('pt-BR', { month: 'long' });
                const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
                
                const energyReadings = bill.energy_readings || [];
                const waterReadings = bill.water_readings || [];
                const consumption = energyReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0);
                const waterConsumption = waterReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0);
                const energyTotal = consumption * bill.kwh_value;
                const waterTotalDetail = (waterConsumption * (bill.water_value || 0)) + (bill.water_service_fee || 0);

                return (
                  <>
                    <div className="px-6 py-5 border-b border-gray-100 dark:border-white/[0.08] bg-gray-50/80 dark:bg-white/[0.03] flex items-center justify-between">
                      <div>
                        <h3 className="font-black text-gray-900 dark:text-[#f5f5f7] text-lg uppercase tracking-tight flex items-center gap-3">
                          <FileText className="text-indigo-600 dark:text-indigo-400" size={24} />
                          Extrato Mensal - {capitalizedMonth} / {year}
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-zinc-400 font-bold uppercase tracking-widest mt-1">
                          {user?.name || 'Usuário'}
                          {user && ((user.street || user.rua) || (user.house_number || user.casa)) && (
                            <span className="font-normal text-gray-400 dark:text-zinc-500 normal-case ml-2">
                              • {[cleanAddressNumber(user.street || user.rua), cleanAddressNumber(user.house_number || user.casa)].filter(Boolean).join(' / ')}
                            </span>
                          )}
                          {user?.cpf && (
                            <span className="font-mono text-gray-400 dark:text-zinc-500 normal-case ml-2">
                              • CPF: {user.cpf}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 no-export">
                        <button 
                          onClick={() => exportPendingDetailsToPDF(invoiceModalRef, `extrato-${user?.name.toLowerCase().replace(/\s+/g, '-') || 'conta'}-${bill.month_reference}`, 'save')}
                          className="flex items-center gap-2 bg-white dark:bg-zinc-900 text-gray-700 dark:text-zinc-200 px-4 py-2 rounded-xl text-xs font-bold border border-gray-200 dark:border-white/[0.1] hover:bg-gray-50 dark:hover:bg-white/[0.08] transition-all shadow-sm"
                          title="Gerar PDF"
                        >
                          <FileDown size={14} />
                          PDF
                        </button>
                        <button 
                          onClick={() => {
                            const shareText = user ? getBillWhatsAppMessage(bill, user, settings) : undefined;
                            exportPendingDetailsToPDF(invoiceModalRef, `extrato-${user?.name.toLowerCase().replace(/\s+/g, '-') || 'conta'}-${bill.month_reference}`, 'share', shareText);
                          }}
                          className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-4 py-2 rounded-xl text-xs font-bold border border-indigo-100 dark:border-indigo-500/25 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-all shadow-sm"
                          title="Compartilhar PDF"
                        >
                          <Share2 size={14} />
                          Compartilhar
                        </button>
                        {bill.status !== 'paid' && (
                          <button
                            onClick={() => {
                              setInvoiceDetailsModal({ isOpen: false, bill: null });
                              handleToggleStatusClick(bill);
                            }}
                            className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-indigo-700 transition-all shadow-sm"
                          >
                            <Check size={14} />
                            RECEBER
                          </button>
                        )}
                        <button
                          onClick={() => sendWhatsApp(bill)}
                          className="flex items-center gap-2 bg-green-500 text-white px-5 py-2 rounded-xl text-xs font-black hover:bg-green-600 transition-all shadow-sm"
                        >
                          <WhatsAppIcon size={14} />
                          WhatsApp
                        </button>
                        <button 
                          onClick={() => setInvoiceDetailsModal({ isOpen: false, bill: null })}
                          className="p-2 hover:bg-gray-200 dark:hover:bg-white/[0.1] rounded-full transition-colors ml-2"
                        >
                          <XCircle size={24} className="text-gray-400 dark:text-zinc-500" />
                        </button>
                      </div>
                    </div>

                    <div className="p-6 overflow-y-auto flex-1 bg-gray-50/30 dark:bg-[#0b0b0c]/40 report-container">
                      <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-gray-100 dark:border-white/[0.08] shadow-sm overflow-hidden report-card">
                        <div className="bg-indigo-50/50 dark:bg-indigo-500/10 px-5 py-3 border-b border-indigo-100 dark:border-indigo-500/20 flex justify-between items-center report-section-header">
                          <div className="flex flex-col flex-shrink-0">
                            <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-0.5">{user?.name}</span>
                            <span className="font-black text-indigo-900 dark:text-indigo-200 uppercase tracking-tighter whitespace-nowrap min-w-fit">{capitalizedMonth} / {year}</span>
                            {bill.due_date && (
                              <span className="text-[10px] font-bold text-indigo-400 dark:text-indigo-300/80 uppercase tracking-widest">
                                Vencimento: {new Date(bill.due_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-bold px-3 py-1 bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 rounded-full uppercase no-export">
                            Resumo da Conta
                          </span>
                        </div>
                        
                        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-4">
                            <div>
                              <h4 className="text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <Zap size={12} className="text-amber-500" /> Energia
                              </h4>
                              {energyReadings.length > 0 ? (
                                <div className="space-y-2">
                                  {energyReadings.map((r, idx) => (
                                    <div key={idx} className="bg-gray-50 dark:bg-white/[0.04] p-2 rounded-lg text-xs">
                                      <div className="flex justify-between text-gray-500 dark:text-zinc-400">
                                        <span>Padrão {idx + 1}:</span>
                                        <span className="font-mono">{r.prev.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} → {r.curr.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</span>
                                      </div>
                                      <div className="flex justify-between font-bold text-gray-700 dark:text-zinc-200 mt-1">
                                        <span>Consumo:</span>
                                        <span>{Number(r.curr - r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kWh</span>
                                      </div>
                                    </div>
                                  ))}
                                  <div className="pt-2 border-t border-gray-100 dark:border-white/[0.06] flex justify-between text-xs font-bold text-gray-900 dark:text-[#f5f5f7]">
                                    <span>Subtotal Energia:</span>
                                    <span>R$ {energyTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                  </div>
                                </div>
                              ) : <p className="text-xs text-gray-400 dark:text-zinc-500 italic">Não aplicável</p>}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <div>
                              <h4 className="text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <Briefcase size={12} className="text-blue-500" /> Água
                              </h4>
                              {waterReadings.length > 0 ? (
                                <div className="space-y-2">
                                  {waterReadings.map((r, idx) => (
                                    <div key={idx} className="bg-gray-50 dark:bg-white/[0.04] p-2 rounded-lg text-xs">
                                      <div className="flex justify-between text-gray-500 dark:text-zinc-400">
                                        <span>Mesa/Hidrômetro {idx + 1}:</span>
                                        <span className="font-mono">{r.prev.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} → {r.curr.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</span>
                                      </div>
                                      <div className="flex justify-between font-bold text-gray-700 dark:text-zinc-200 mt-1">
                                        <span>Consumo:</span>
                                        <span>{Number(r.curr - r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m³</span>
                                      </div>
                                    </div>
                                  ))}
                                  <div className="flex justify-between text-xs text-gray-600 dark:text-zinc-400 mt-1">
                                    <span>Taxa Prestador:</span>
                                    <span>R$ {(bill.water_service_fee || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                  </div>
                                  <div className="pt-2 border-t border-gray-100 dark:border-white/[0.06] flex justify-between text-xs font-bold text-gray-900 dark:text-[#f5f5f7]">
                                    <span>Subtotal Água:</span>
                                    <span>R$ {waterTotalDetail.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                  </div>
                                </div>
                              ) : <p className="text-xs text-gray-400 dark:text-zinc-500 italic">Não aplicável</p>}
                            </div>
                          </div>
                        </div>

                        <div className="bg-gray-50/50 dark:bg-white/[0.02] p-5 pt-0 grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="bg-indigo-50/30 dark:bg-indigo-500/10 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-500/20">
                            <span className="text-[10px] block font-bold text-indigo-400 dark:text-indigo-300 uppercase">Fundo de Reserva</span>
                            <span className="text-sm font-bold text-indigo-900 dark:text-indigo-200">R$ {(bill.reserve_fund || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          <div className="bg-indigo-50/30 dark:bg-indigo-500/10 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-500/20">
                            <span className="text-[10px] block font-bold text-indigo-400 dark:text-indigo-300 uppercase">Rateio Adv/Cont</span>
                            <span className="text-sm font-bold text-indigo-900 dark:text-indigo-200">R$ {(bill.apportionment_value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          <div className="bg-indigo-900 p-3 rounded-xl shadow-lg">
                            <span className="text-[10px] block font-bold text-indigo-200 uppercase">Total Geral</span>
                            <span className="text-lg font-black text-white">R$ {bill.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        </div>
                        
                        {settings.whatsapp_observation && (
                          <div className="mx-5 mb-5 p-4 bg-amber-50 dark:bg-amber-500/15 border border-amber-100 dark:border-amber-500/25 rounded-2xl text-xs text-amber-800 dark:text-amber-300 italic show-on-export">
                            <p className="font-bold uppercase tracking-widest mb-1 not-italic text-amber-900 dark:text-amber-200">Observações:</p>
                            <div className="whitespace-pre-wrap">{settings.whatsapp_observation}</div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-6 py-5 bg-gray-50 dark:bg-white/[0.03] border-t border-gray-100 dark:border-white/[0.08] flex flex-col gap-3 no-export">
                      <div className="flex flex-col sm:flex-row gap-3">
                        {bill.status !== 'paid' && (
                          <button
                            onClick={() => {
                              setInvoiceDetailsModal({ isOpen: false, bill: null });
                              handleToggleStatusClick(bill);
                            }}
                            className="flex-1 flex items-center justify-center gap-3 bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-indigo-700 transition-all shadow-lg active:scale-95"
                          >
                            <Check size={20} />
                            RECEBER
                          </button>
                        )}
                        <button
                          onClick={() => sendWhatsApp(bill)}
                          className="flex-1 flex items-center justify-center gap-3 bg-green-500 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-green-600 transition-all shadow-lg active:scale-95"
                        >
                          <WhatsAppIcon size={20} />
                          WhatsApp
                        </button>
                      </div>
                      <div className="flex gap-3 justify-end items-center mt-2">
                        <button 
                          onClick={() => {
                            const shareText = user ? getBillWhatsAppMessage(bill, user, settings) : undefined;
                            exportPendingDetailsToPDF(invoiceModalRef, `extrato-${user?.name.toLowerCase().replace(/\s+/g, '-') || 'conta'}-${bill.month_reference}`, 'share', shareText);
                          }}
                          className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-all shadow-sm active:scale-95"
                        >
                          <Share2 size={16} />
                          Compartilhar PDF
                        </button>
                        <button 
                          onClick={() => setInvoiceDetailsModal({ isOpen: false, bill: null })}
                          className="bg-gray-200 dark:bg-white/[0.1] text-gray-700 dark:text-zinc-200 px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-300 dark:hover:bg-white/[0.16] transition-all shadow-md active:scale-95"
                        >
                          Fechar
                        </button>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </motion.div>
        </div>,
        document.body
      )}
      {whatsappDebitsModal.isOpen && whatsappDebitsModal.bill && whatsappDebitsModal.user && createPortal(
        (() => {
          const modalBill = whatsappDebitsModal.bill!;
          const modalUser = whatsappDebitsModal.user!;
          const selectedDebits = whatsappDebitsModal.debits.filter(d =>
            whatsappDebitsModal.selectedBillIds.includes(d.billId)
          );
          const totals = calculateBillWithSelectedDebits(modalBill, selectedDebits);
          const allSelected =
            whatsappDebitsModal.debits.length > 0 &&
            whatsappDebitsModal.selectedBillIds.length === whatsappDebitsModal.debits.length;

          const toggleDebitSelection = (billId: number) => {
            setWhatsappDebitsModal(prev => {
              const exists = prev.selectedBillIds.includes(billId);
              return {
                ...prev,
                selectedBillIds: exists
                  ? prev.selectedBillIds.filter(id => id !== billId)
                  : [...prev.selectedBillIds, billId],
              };
            });
          };

          const toggleSelectAll = () => {
            setWhatsappDebitsModal(prev => ({
              ...prev,
              selectedBillIds: allSelected ? [] : prev.debits.map(d => d.billId),
            }));
          };

          const handleConfirmSendWhatsApp = () => {
            openWhatsAppForBill(modalBill, modalUser, selectedDebits);
            setWhatsappDebitsModal({
              isOpen: false,
              bill: null,
              user: null,
              debits: [],
              selectedBillIds: [],
            });
          };

          const handleCloseDebitsModal = () => {
            setWhatsappDebitsModal({
              isOpen: false,
              bill: null,
              user: null,
              debits: [],
              selectedBillIds: [],
            });
          };

          return (
            <div
              className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
              onClick={handleCloseDebitsModal}
            >
              <div
                className="bg-white dark:bg-[#1c1c1e] border border-gray-100 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="px-5 py-4 border-b border-gray-100 dark:border-white/[0.08] bg-gray-50/80 dark:bg-white/[0.03] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-gray-900 dark:text-[#f5f5f7] text-base flex items-center gap-2">
                      <WhatsAppIcon size={18} className="text-green-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">Incluir Débitos Anteriores</span>
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-zinc-400 truncate mt-0.5">
                      {modalUser.name} • {formatMonthReferenceLabel(modalBill.month_reference)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseDebitsModal}
                    className="p-2 rounded-full text-gray-400 hover:bg-gray-200 dark:hover:bg-white/[0.08] transition-colors shrink-0"
                    aria-label="Fechar"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto flex-1 space-y-4">
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block">
                        Conta Atual (obrigatória)
                      </span>
                      <span className="text-sm font-bold text-gray-900 dark:text-[#f5f5f7]">
                        {formatMonthReferenceLabel(modalBill.month_reference)}
                      </span>
                    </div>
                    <span className="text-sm font-black text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                      R$ {formatPtBrCurrencyValue(totals.currentBillAmount)}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                        Débitos pendentes ({whatsappDebitsModal.debits.length})
                      </span>
                      <button
                        type="button"
                        onClick={toggleSelectAll}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        {allSelected ? 'Limpar seleção' : 'Selecionar todos'}
                      </button>
                    </div>

                    <div className="space-y-2">
                      {whatsappDebitsModal.debits.map(debit => {
                        const isChecked = whatsappDebitsModal.selectedBillIds.includes(debit.billId);
                        const hasOriginalDifferent =
                          debit.status === 'partial' || debit.originalAmountCents !== debit.pendingAmountCents;

                        return (
                          <label
                            key={debit.billId}
                            className={cn(
                              'flex items-start justify-between gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all select-none',
                              isChecked
                                ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/40'
                                : 'bg-gray-50/60 dark:bg-zinc-900/60 border-gray-200/80 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700'
                            )}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleDebitSelection(debit.billId)}
                                className="mt-0.5 w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-bold text-gray-900 dark:text-zinc-100">
                                    {debit.monthLabel}
                                  </span>
                                  {debit.status === 'partial' && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300">
                                      Parcial
                                    </span>
                                  )}
                                </div>
                                {hasOriginalDifferent && (
                                  <div className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                                    Original: R$ {formatPtBrCurrencyValue(debit.originalAmount)} • Pago: R$ {formatPtBrCurrencyValue(debit.paidAmount)}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-sm font-black text-gray-900 dark:text-zinc-100 tabular-nums block">
                                R$ {formatPtBrCurrencyValue(debit.pendingAmount)}
                              </span>
                              <span className="text-[10px] text-gray-400 dark:text-zinc-500 uppercase font-semibold">
                                Pendente
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-gray-100 dark:border-white/[0.08] bg-gray-50/80 dark:bg-white/[0.03] space-y-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-gray-500 dark:text-zinc-400">
                      <span>Conta atual:</span>
                      <span className="font-semibold tabular-nums">R$ {formatPtBrCurrencyValue(totals.currentBillAmount)}</span>
                    </div>
                    <div className="flex justify-between text-gray-500 dark:text-zinc-400">
                      <span>Débitos selecionados ({selectedDebits.length}):</span>
                      <span className="font-semibold tabular-nums">R$ {formatPtBrCurrencyValue(totals.selectedDebitsAmount)}</span>
                    </div>
                    <div className="flex justify-between items-center pt-1.5 border-t border-gray-200/70 dark:border-zinc-800 text-sm">
                      <span className="font-bold text-gray-900 dark:text-zinc-100">Total a pagar:</span>
                      <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        R$ {formatPtBrCurrencyValue(totals.totalToPay)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={handleCloseDebitsModal}
                      className="sm:w-1/3 py-3 px-4 rounded-xl bg-gray-200 dark:bg-white/[0.1] text-gray-700 dark:text-zinc-200 font-bold text-xs uppercase tracking-wider hover:bg-gray-300 dark:hover:bg-white/[0.15] transition-all cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmSendWhatsApp}
                      className="sm:flex-1 py-3 px-4 rounded-xl bg-green-500 hover:bg-green-600 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer"
                    >
                      <WhatsAppIcon size={16} />
                      Enviar pelo WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })(),
        document.body
      )}
    </div>
  );
};
