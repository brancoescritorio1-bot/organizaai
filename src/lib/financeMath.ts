import {
  FinancialAccount,
  FinancialCategory,
  FinancialPaymentPart,
  FinancialPurchaseAllocation,
  FinancialTransaction,
  FinancialTransactionSplit,
  PaymentMethodType,
} from '../types';

export function round2(val: number): number {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

export function normalizeDateStr(dateStr?: string | null): string {
  if (!dateStr) return '';
  return String(dateStr).split('T')[0].split(' ')[0];
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

export function clampDayToMonth(year: number, month0: number, day: number): number {
  const maxDays = daysInMonth(year, month0);
  const cleanDay = Math.max(1, Math.floor(Number(day) || 1));
  return Math.min(cleanDay, maxDays);
}

export function shiftYearMonth(year: number, month0: number, monthsToAdd: number): { year: number; month: number } {
  const totalMonths = year * 12 + month0 + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  return { year: targetYear, month: targetMonth };
}

export function formatYearMonthDay(year: number, month0: number, day: number): string {
  const clamped = clampDayToMonth(year, month0, day);
  return `${year}-${String(month0 + 1).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function addMonthsPreservingDay(dateStr: string, monthsToAdd: number): string {
  if (!dateStr) return dateStr;
  const clean = normalizeDateStr(dateStr);
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return dateStr;

  const shifted = shiftYearMonth(y, m - 1, monthsToAdd);
  return formatYearMonthDay(shifted.year, shifted.month, d);
}

export interface CreditCardInvoiceInfo {
  closingYear: number;
  closingMonth: number; // 0-indexed
  closingDateStr: string;
  dueYear: number;
  dueMonth: number; // 0-indexed
  dueDateStr: string;
}

/**
 * Determines which invoice billing cycle and due date a credit card purchase (or installment) belongs to.
 * - Effective closing day in purchase month is clamped to calendar days in that month (28/29/30/31).
 * - Purchases BEFORE effective closing day enter the current cycle closing in purchase month.
 * - Purchases ON or AFTER effective closing day enter the NEXT billing cycle (closing day belongs to next cycle).
 * - If dueDay <= closingDay, due date shifts to the month after closing (e.g., closes 25th, due 5th of next month).
 * - installmentIndex (0-indexed) advances the due competence month while keeping the card's configured dueDay clamped per month.
 */
export function calculateCreditCardInvoiceDates(
  purchaseDateStr: string,
  closingDay: number,
  dueDay: number,
  installmentIndex: number = 0
): CreditCardInvoiceInfo {
  const clean = normalizeDateStr(purchaseDateStr);
  if (!clean) {
    const now = new Date();
    return {
      closingYear: now.getFullYear(),
      closingMonth: now.getMonth(),
      closingDateStr: '',
      dueYear: now.getFullYear(),
      dueMonth: now.getMonth(),
      dueDateStr: '',
    };
  }

  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) {
    const now = new Date();
    return {
      closingYear: now.getFullYear(),
      closingMonth: now.getMonth(),
      closingDateStr: '',
      dueYear: now.getFullYear(),
      dueMonth: now.getMonth(),
      dueDateStr: '',
    };
  }

  const cleanClosingDay = Math.max(1, Math.min(31, Math.floor(Number(closingDay) || 1)));
  const cleanDueDay = Math.max(1, Math.min(31, Math.floor(Number(dueDay) || 10)));
  const instOffset = Math.max(0, Math.floor(Number(installmentIndex) || 0));

  const effectiveClosingDayInPurchaseMonth = clampDayToMonth(y, m - 1, cleanClosingDay);
  // Closing day itself belongs to the NEXT billing cycle (e.g. closes 9th: 08 -> current cycle, 09 -> next cycle)
  const cycleShift = d >= effectiveClosingDayInPurchaseMonth ? 1 : 0;

  const baseClosing = shiftYearMonth(y, m - 1, cycleShift + instOffset);
  const closingDateStr = formatYearMonthDay(baseClosing.year, baseClosing.month, cleanClosingDay);

  const dueMonthOffset = cleanDueDay <= cleanClosingDay ? 1 : 0;
  const dueYM = shiftYearMonth(baseClosing.year, baseClosing.month, dueMonthOffset);
  const dueDateStr = formatYearMonthDay(dueYM.year, dueYM.month, cleanDueDay);

  return {
    closingYear: baseClosing.year,
    closingMonth: baseClosing.month,
    closingDateStr,
    dueYear: dueYM.year,
    dueMonth: dueYM.month,
    dueDateStr,
  };
}

/**
 * Computes the billing window [startDate, endDate] and actual dueDate for a card's invoice due in (targetYear, targetMonth 0-indexed).
 * Since closing day belongs to the NEXT cycle, a billing window runs from prevClosingDay (inclusive) through the day BEFORE currClosingDay (inclusive).
 */
export function getCreditCardInvoiceWindow(
  targetYear: number,
  targetMonth: number,
  closingDay: number,
  dueDay: number
): {
  startDate: Date;
  endDate: Date;
  dueDate: Date;
  startStr: string;
  endStr: string;
  dueStr: string;
} {
  const cleanClosingDay = Math.max(1, Math.min(31, Math.floor(Number(closingDay) || 1)));
  const cleanDueDay = Math.max(1, Math.min(31, Math.floor(Number(dueDay) || 10)));

  const closingShift = cleanDueDay <= cleanClosingDay ? -1 : 0;
  const closingYM = shiftYearMonth(targetYear, targetMonth, closingShift);
  const prevClosingYM = shiftYearMonth(closingYM.year, closingYM.month, -1);

  const clampedPrevClose = clampDayToMonth(prevClosingYM.year, prevClosingYM.month, cleanClosingDay);
  const startDate = new Date(prevClosingYM.year, prevClosingYM.month, clampedPrevClose, 12, 0, 0);

  const clampedCurrClose = clampDayToMonth(closingYM.year, closingYM.month, cleanClosingDay);
  const endDate = new Date(closingYM.year, closingYM.month, clampedCurrClose - 1, 12, 0, 0);

  const clampedDueDay = clampDayToMonth(targetYear, targetMonth, cleanDueDay);
  const dueDate = new Date(targetYear, targetMonth, clampedDueDay, 12, 0, 0);

  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  return {
    startDate,
    endDate,
    dueDate,
    startStr: fmt(startDate),
    endStr: fmt(endDate),
    dueStr: fmt(dueDate),
  };
}

export function isCardDueOnPurchaseDate(
  acc?: Pick<FinancialAccount, 'type' | 'closing_day' | 'due_day' | 'due_on_purchase'> | null
): boolean {
  if (!acc || acc.type !== 'credito') return false;
  if (acc.due_on_purchase === true) return true;
  if (acc.due_on_purchase === false) return false;
  return acc.closing_day == null && acc.due_day == null;
}

/**
 * Resolves the canonical competence year & 0-indexed month for ANY transaction.
 * - For credit cards: uses due_date (invoice competence month), falling back to purchase-date progression (if due_on_purchase) or calculateCreditCardInvoiceDates.
 * - For installment transactions on liquid accounts: uses due_date when present (preserving original purchase date in `date`), falling back to `date`.
 * - For single liquid transactions: uses transaction `date` (YYYY-MM-DD).
 */
export function getTransactionCompetence(
  tx: Pick<FinancialTransaction, 'date' | 'due_date' | 'account_id' | 'is_installment' | 'installment_number'>,
  account?: Pick<FinancialAccount, 'type' | 'closing_day' | 'due_day' | 'due_on_purchase'> | null
): { year: number; month: number } {
  if (account?.type === 'credito') {
    const cleanDue = normalizeDateStr(tx.due_date);
    if (cleanDue) {
      const [y, m] = cleanDue.split('-').map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const instOffset = tx.is_installment ? Math.max(0, Number(tx.installment_number || 1) - 1) : 0;
    if (isCardDueOnPurchaseDate(account)) {
      const cleanTxDate = normalizeDateStr(tx.date);
      if (cleanTxDate) {
        const dueOnPurchaseStr = addMonthsPreservingDay(cleanTxDate, instOffset);
        const [y, m] = dueOnPurchaseStr.split('-').map(Number);
        if (y && m) return { year: y, month: m - 1 };
      }
    }
    const info = calculateCreditCardInvoiceDates(
      tx.date,
      Number(account.closing_day || 1),
      Number(account.due_day || 10),
      instOffset
    );
    return { year: info.dueYear, month: info.dueMonth };
  }

  if (tx.is_installment) {
    const cleanDue = normalizeDateStr(tx.due_date);
    if (cleanDue) {
      const [y, m] = cleanDue.split('-').map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
  }

  const cleanDate = normalizeDateStr(tx.date);
  if (cleanDate) {
    const [y, m] = cleanDate.split('-').map(Number);
    if (y && m) return { year: y, month: m - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

export function doesTransactionBelongToCompetence(
  tx: Pick<FinancialTransaction, 'date' | 'due_date' | 'account_id' | 'is_installment' | 'installment_number'>,
  account: Pick<FinancialAccount, 'type' | 'closing_day' | 'due_day' | 'due_on_purchase'> | null | undefined,
  targetYear: number,
  targetMonth: number
): boolean {
  const comp = getTransactionCompetence(tx, account);
  return comp.year === targetYear && comp.month === targetMonth;
}

export function isTransactionBeforeCompetence(
  tx: Pick<FinancialTransaction, 'date' | 'due_date' | 'account_id' | 'is_installment' | 'installment_number'>,
  account: Pick<FinancialAccount, 'type' | 'closing_day' | 'due_day' | 'due_on_purchase'> | null | undefined,
  targetYear: number,
  targetMonth: number
): boolean {
  const comp = getTransactionCompetence(tx, account);
  return comp.year < targetYear || (comp.year === targetYear && comp.month < targetMonth);
}

export const COMPOSITE_PARENT_MARKER = '__COMPOSITE_PURCHASE__';
export const COMPOSITE_PART_PREFIX = '__COMPOSITE_PART__:';

export interface CompositePurchaseMeta {
  __meta: true;
  kind: 'composite_purchase';
  gross_amount?: number;
  discount_amount?: number;
  responsible_mode?: 'value' | 'percent';
  payment_parts?: Array<{
    part_id: string;
    payment_method: string;
    account_id: number | null;
    amount: number;
    installments: number;
    status?: 'pago' | 'pendente';
  }>;
  allocations?: FinancialPurchaseAllocation[];
}

function parseRawSplitsArray(rawSplits: unknown): any[] {
  let parsed: unknown = rawSplits;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  return Array.isArray(parsed) ? parsed : [];
}

export function extractCompositePurchaseMeta(
  tx: Pick<FinancialTransaction, 'splits' | 'gross_amount' | 'discount_amount' | 'payment_parts' | 'is_composite_parent' | 'responsavel_pagamento'>
): CompositePurchaseMeta | null {
  const arr = parseRawSplitsArray(tx.splits);
  const metaEntry = arr.find(
    (item) => item && typeof item === 'object' && item.__meta === true && item.kind === 'composite_purchase'
  );
  if (metaEntry) {
    return metaEntry as CompositePurchaseMeta;
  }
  if (
    tx.is_composite_parent ||
    tx.responsavel_pagamento === COMPOSITE_PARENT_MARKER ||
    (Array.isArray(tx.payment_parts) && tx.payment_parts.length > 1)
  ) {
    return {
      __meta: true,
      kind: 'composite_purchase',
      gross_amount: tx.gross_amount != null ? round2(Number(tx.gross_amount)) : undefined,
      discount_amount: tx.discount_amount != null ? round2(Number(tx.discount_amount)) : undefined,
      payment_parts: Array.isArray(tx.payment_parts)
        ? tx.payment_parts.map((p, i) => ({
            part_id: p.part_id || `part_${i + 1}`,
            payment_method: String(p.payment_method || 'outro'),
            account_id: p.account_id != null ? Number(p.account_id) : null,
            amount: round2(Number(p.amount || 0)),
            installments: Math.max(1, Math.floor(Number(p.installments || 1))),
            status: p.status === 'pago' ? 'pago' : 'pendente',
          }))
        : [],
    };
  }
  return null;
}

export function attachCompositeMetaToSplits(
  responsibles: FinancialTransactionSplit[],
  meta: Omit<CompositePurchaseMeta, '__meta' | 'kind'>
): any[] {
  const cleanResps = parseSplitsSafe(responsibles).map((s) => ({
    name: s.name,
    amount: round2(Number(s.amount || 0)),
    ...(s.percentage != null ? { percentage: Number(s.percentage) } : {}),
    ...(s.allocation_mode ? { allocation_mode: s.allocation_mode } : {}),
    status: s.status === 'pago' ? 'pago' : 'pendente',
  }));
  return [
    ...cleanResps,
    {
      __meta: true,
      kind: 'composite_purchase',
      ...meta,
    },
  ];
}

export function isCompositeParentTransaction(
  tx?: Pick<FinancialTransaction, 'is_composite_parent' | 'responsavel_pagamento' | 'splits'> | null
): boolean {
  if (!tx) return false;
  if (tx.is_composite_parent === true) return true;
  if (tx.responsavel_pagamento === COMPOSITE_PARENT_MARKER) return true;
  const arr = parseRawSplitsArray(tx.splits);
  return arr.some((item) => item && typeof item === 'object' && item.__meta === true && item.kind === 'composite_purchase');
}

export function isCompositeChildTransaction(
  tx?: Pick<FinancialTransaction, 'payment_part_id' | 'responsavel_pagamento'> | null
): boolean {
  if (!tx) return false;
  if (tx.payment_part_id) return true;
  return String(tx.responsavel_pagamento || '').startsWith(COMPOSITE_PART_PREFIX);
}

export function getCompositePartKey(
  tx?: Pick<FinancialTransaction, 'payment_part_id' | 'responsavel_pagamento'> | null
): string {
  if (!tx) return '';
  if (tx.payment_part_id) return String(tx.payment_part_id);
  const raw = String(tx.responsavel_pagamento || '');
  if (raw.startsWith(COMPOSITE_PART_PREFIX)) {
    return raw.slice(COMPOSITE_PART_PREFIX.length);
  }
  return '';
}

export function getPaymentMethodLabel(method?: string | null): string {
  switch (String(method || '').toLowerCase()) {
    case 'pix':
      return 'PIX';
    case 'dinheiro':
      return 'Dinheiro';
    case 'debito':
      return 'Débito / Conta';
    case 'credito':
      return 'Cartão de Crédito';
    case 'boleto':
      return 'Boleto';
    case 'transferencia':
      return 'Transferência';
    default:
      return method ? String(method) : 'Conta';
  }
}

export function inferDefaultPaymentMethod(
  account?: Pick<FinancialAccount, 'type'> | null
): PaymentMethodType {
  if (!account) return 'pix';
  if (account.type === 'credito') return 'credito';
  if (account.type === 'dinheiro') return 'dinheiro';
  return 'pix';
}

export function parseSplitsSafe(rawSplits: unknown): FinancialTransactionSplit[] {
  const arr = parseRawSplitsArray(rawSplits);
  return arr
    .filter((item): item is Record<string, any> => Boolean(item && typeof item === 'object' && !item.__meta))
    .map((s) => ({
      name: String(s.name || '').trim(),
      amount: round2(Number(s.amount || 0)),
      ...(s.percentage != null && Number.isFinite(Number(s.percentage))
        ? { percentage: Number(s.percentage) }
        : {}),
      ...(s.allocation_mode === 'percent' || s.allocation_mode === 'value'
        ? { allocation_mode: s.allocation_mode }
        : {}),
      status: s.status === 'pago' ? ('pago' as const) : ('pendente' as const),
    }))
    .filter((s) => s.name.length > 0);
}

/**
 * Distributes totalAmount across percentage items using largest-remainder cents allocation.
 * When percentages sum to ~100%, guarantees exact cent equality with totalAmount.
 */
export function distributeByPercentagesCents(
  totalAmount: number,
  percentages: number[]
): number[] {
  const totalCents = Math.round(Math.max(0, Number(totalAmount || 0)) * 100);
  if (percentages.length === 0) return [];
  const pctSum = percentages.reduce((s, p) => s + Math.max(0, Number(p) || 0), 0);
  const rawCents = percentages.map((p) => (totalCents * Math.max(0, Number(p) || 0)) / 100);
  const floors = rawCents.map((c) => Math.floor(c));

  if (Math.abs(pctSum - 100) <= 0.05) {
    let remaining = totalCents - floors.reduce((a, b) => a + b, 0);
    const ranked = rawCents
      .map((val, idx) => ({ idx, frac: val - floors[idx] }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < ranked.length && remaining > 0; i++) {
      floors[ranked[i].idx] += 1;
      remaining -= 1;
    }
    while (remaining < 0) {
      for (let i = ranked.length - 1; i >= 0 && remaining < 0; i--) {
        if (floors[ranked[i].idx] > 0) {
          floors[ranked[i].idx] -= 1;
          remaining += 1;
        }
      }
    }
    return floors.map((c) => Number((c / 100).toFixed(2)));
  }

  return rawCents.map((c) => Number((Math.round(c) / 100).toFixed(2)));
}

/**
 * Distributes (Responsible x PaymentPart) cross-matrix using exact integer cents so that:
 * - Every row sum equals responsible.amount exactly
 * - Every column sum equals paymentPart.amount exactly
 * Uses largest fractional remainder matching over remaining row/col deficits.
 */
export function distributeAllocationsMatrixCents(
  responsibles: Array<{ name: string; amount: number }>,
  paymentParts: Array<{ part_id?: string; payment_method?: string; account_id?: number | null; amount: number }>
): FinancialPurchaseAllocation[] {
  const cleanResps = responsibles.filter((r) => String(r.name || '').trim().length > 0);
  if (cleanResps.length === 0 || paymentParts.length === 0) return [];

  if (paymentParts.length === 1) {
    const onlyPart = paymentParts[0];
    const partId = onlyPart.part_id || 'part_1';
    return cleanResps.map((r) => ({
      responsible_name: String(r.name).trim(),
      part_id: partId,
      payment_method: onlyPart.payment_method,
      account_id: onlyPart.account_id ?? null,
      amount: round2(Math.max(0, Number(r.amount || 0))),
    }));
  }

  const rowCents = cleanResps.map((r) => Math.max(0, Math.round(Number(r.amount || 0) * 100)));
  const colCents = paymentParts.map((p) => Math.max(0, Math.round(Number(p.amount || 0) * 100)));
  const totalRowCents = rowCents.reduce((s, c) => s + c, 0);
  const totalColCents = colCents.reduce((s, c) => s + c, 0);
  const denom = Math.max(1, totalColCents || totalRowCents);

  const m = cleanResps.length;
  const n = paymentParts.length;
  const matrix: number[][] = Array.from({ length: m }, () => Array(n).fill(0));
  const candidates: Array<{ i: number; j: number; frac: number }> = [];

  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const exact = (rowCents[i] * colCents[j]) / denom;
      const floored = Math.floor(exact);
      matrix[i][j] = floored;
      candidates.push({ i, j, frac: exact - floored });
    }
  }

  if (totalRowCents === totalColCents && totalRowCents > 0) {
    const rowDef = rowCents.map((r, i) => r - matrix[i].reduce((s, v) => s + v, 0));
    const colDef = colCents.map((c, j) => c - matrix.reduce((s, row) => s + row[j], 0));
    candidates.sort((a, b) => b.frac - a.frac);

    for (const cand of candidates) {
      if (rowDef[cand.i] > 0 && colDef[cand.j] > 0) {
        matrix[cand.i][cand.j] += 1;
        rowDef[cand.i] -= 1;
        colDef[cand.j] -= 1;
      }
    }

    // Safety pass in case any unit deficit remains
    for (let i = 0; i < m; i++) {
      while (rowDef[i] > 0) {
        const j = colDef.findIndex((d) => d > 0);
        if (j === -1) break;
        matrix[i][j] += 1;
        rowDef[i] -= 1;
        colDef[j] -= 1;
      }
    }
  }

  const result: FinancialPurchaseAllocation[] = [];
  for (let i = 0; i < m; i++) {
    const rName = String(cleanResps[i].name).trim();
    for (let j = 0; j < n; j++) {
      const part = paymentParts[j];
      result.push({
        responsible_name: rName,
        part_id: part.part_id || `part_${j + 1}`,
        payment_method: part.payment_method,
        account_id: part.account_id ?? null,
        amount: Number((matrix[i][j] / 100).toFixed(2)),
      });
    }
  }
  return result;
}

export interface PurchaseDivisionValidationResult {
  valid: boolean;
  error?: string;
  netAmount: number;
  responsiblesSum: number;
  responsiblesRemaining: number;
  paymentsSum: number;
  paymentsRemaining: number;
  allocationsSum: number;
  allocationsRemaining: number;
  rowErrors: Record<string, string>;
  colErrors: Record<string, string>;
}

export function validatePurchaseDivisions(params: {
  netAmount: number;
  responsibles?: FinancialTransactionSplit[];
  paymentParts?: FinancialPaymentPart[];
  allocations?: FinancialPurchaseAllocation[];
  requirePayments?: boolean;
  requireAllocations?: boolean;
}): PurchaseDivisionValidationResult {
  const netAmount = round2(Number(params.netAmount || 0));
  const netCents = Math.round(netAmount * 100);
  const responsibles = Array.isArray(params.responsibles) ? params.responsibles : [];
  const paymentParts = Array.isArray(params.paymentParts) ? params.paymentParts : [];

  const respCents = responsibles.reduce((s, r) => s + Math.round((Number(r.amount) || 0) * 100), 0);
  const payCents = paymentParts.reduce((s, p) => s + Math.round((Number(p.amount) || 0) * 100), 0);

  const hasExplicitAllocations = Array.isArray(params.allocations);
  const effectiveAllocations: FinancialPurchaseAllocation[] = hasExplicitAllocations
    ? params.allocations!
    : responsibles.length > 0 && paymentParts.length === 1
    ? responsibles.map((r) => ({
        responsible_name: String(r.name || '').trim(),
        part_id: paymentParts[0].part_id || 'part_1',
        payment_method: paymentParts[0].payment_method,
        account_id: paymentParts[0].account_id ?? null,
        amount: round2(Number(r.amount || 0)),
      }))
    : [];

  const allocCents = effectiveAllocations.reduce(
    (s, a) => s + Math.round((Number(a.amount) || 0) * 100),
    0
  );

  const responsiblesSum = Number((respCents / 100).toFixed(2));
  const responsiblesRemaining = Number(((netCents - respCents) / 100).toFixed(2));
  const paymentsSum = Number((payCents / 100).toFixed(2));
  const paymentsRemaining = Number(((netCents - payCents) / 100).toFixed(2));
  const allocationsSum = Number((allocCents / 100).toFixed(2));
  const allocationsRemaining = Number(((netCents - allocCents) / 100).toFixed(2));
  const rowErrors: Record<string, string> = {};
  const colErrors: Record<string, string> = {};

  const fail = (error: string): PurchaseDivisionValidationResult => ({
    valid: false,
    error,
    netAmount,
    responsiblesSum,
    responsiblesRemaining,
    paymentsSum,
    paymentsRemaining,
    allocationsSum,
    allocationsRemaining,
    rowErrors,
    colErrors,
  });

  if (!Number.isFinite(netAmount) || netCents <= 0) {
    return fail('O valor líquido da compra deve ser maior que zero.');
  }

  for (const r of responsibles) {
    const rName = String(r.name || '').trim();
    const rAmt = Number(r.amount);
    const rPct = r.percentage != null ? Number(r.percentage) : null;
    if (!rName) {
      return fail('Selecione ou informe o nome de todos os responsáveis adicionados.');
    }
    if (!Number.isFinite(rAmt) || rAmt < 0) {
      return fail(`Valor inválido para o responsável "${rName}": não são permitidos valores negativos.`);
    }
    if (rPct !== null && (!Number.isFinite(rPct) || rPct < 0 || rPct > 100)) {
      return fail(`Percentual inválido para o responsável "${rName}".`);
    }
    if (Math.round(rAmt * 100) === 0) {
      return fail(`O valor atribuído a "${rName}" deve ser maior que zero.`);
    }
    if (Math.round(rAmt * 100) > netCents) {
      return fail(`O valor de "${rName}" (R$ ${rAmt.toFixed(2)}) excede o total da compra (R$ ${netAmount.toFixed(2)}).`);
    }
  }

  if (responsibles.length > 0 && respCents !== netCents) {
    return fail(
      `A soma dos responsáveis (R$ ${responsiblesSum.toFixed(2)}) deve ser igual ao valor total da compra (R$ ${netAmount.toFixed(2)}).`
    );
  }

  for (const p of paymentParts) {
    const pAmt = Number(p.amount);
    const inst = Number(p.installments || 1);
    if (p.account_id == null || p.account_id === ('' as any)) {
      return fail('Selecione a conta ou cartão para todas as formas de pagamento.');
    }
    if (!Number.isFinite(pAmt) || pAmt < 0) {
      return fail('Não são permitidos valores negativos nas formas de pagamento.');
    }
    if (Math.round(pAmt * 100) === 0) {
      return fail('Todas as formas de pagamento devem ter valor maior que zero.');
    }
    if (Math.round(pAmt * 100) > netCents) {
      return fail(`Uma forma de pagamento (R$ ${pAmt.toFixed(2)}) excede o total da compra (R$ ${netAmount.toFixed(2)}).`);
    }
    if (!Number.isFinite(inst) || inst < 1) {
      return fail('O número de parcelas deve ser no mínimo 1.');
    }
  }

  if ((params.requirePayments || paymentParts.length > 0) && payCents !== netCents) {
    return fail(
      `A soma das formas de pagamento (R$ ${paymentsSum.toFixed(2)}) deve ser igual ao valor total da compra (R$ ${netAmount.toFixed(2)}).`
    );
  }

  const shouldCheckMatrix =
    responsibles.length > 0 &&
    paymentParts.length > 0 &&
    (Boolean(params.requireAllocations) || hasExplicitAllocations || paymentParts.length >= 2);

  if (shouldCheckMatrix && (hasExplicitAllocations || params.requireAllocations)) {
    for (const a of effectiveAllocations) {
      const aAmt = Number(a.amount);
      if (!Number.isFinite(aAmt) || aAmt < 0) {
        return fail('Não são permitidos valores negativos na distribuição entre responsáveis e pagamentos.');
      }
    }

    // Check per-row sums against each responsible's total
    const rowSumCents = new Map<string, number>();
    const colSumCents = new Map<string, number>();
    for (const a of effectiveAllocations) {
      const rKey = String(a.responsible_name || '').trim().toLowerCase();
      const pKey = String(a.part_id || '');
      const c = Math.round((Number(a.amount) || 0) * 100);
      rowSumCents.set(rKey, (rowSumCents.get(rKey) || 0) + c);
      colSumCents.set(pKey, (colSumCents.get(pKey) || 0) + c);
    }

    let firstMatrixError: string | undefined;
    for (const r of responsibles) {
      const rKey = String(r.name || '').trim().toLowerCase();
      const targetCents = Math.round((Number(r.amount) || 0) * 100);
      const actualCents = rowSumCents.get(rKey) || 0;
      if (actualCents !== targetCents) {
        const msg = `${r.name}: matriz soma R$ ${(actualCents / 100).toFixed(2)} (esperado R$ ${(targetCents / 100).toFixed(2)})`;
        rowErrors[rKey] = msg;
        if (!firstMatrixError) firstMatrixError = `Divergência na matriz para ${msg}.`;
      }
    }

    paymentParts.forEach((p, idx) => {
      const pKey = String(p.part_id || `part_${idx + 1}`);
      const targetCents = Math.round((Number(p.amount) || 0) * 100);
      const actualCents = colSumCents.get(pKey) || 0;
      if (actualCents !== targetCents) {
        const msg = `Forma #${idx + 1}: matriz soma R$ ${(actualCents / 100).toFixed(2)} (esperado R$ ${(targetCents / 100).toFixed(2)})`;
        colErrors[pKey] = msg;
        if (!firstMatrixError) firstMatrixError = `Divergência na matriz em ${msg}.`;
      }
    });

    if (allocCents !== netCents) {
      return fail(
        firstMatrixError ||
          `A soma das interseções (${allocationsSum.toFixed(2)}) deve ser igual ao total da compra (R$ ${netAmount.toFixed(2)}).`
      );
    }
    if (firstMatrixError) {
      return fail(firstMatrixError);
    }
  }

  return {
    valid: true,
    netAmount,
    responsiblesSum,
    responsiblesRemaining,
    paymentsSum,
    paymentsRemaining,
    allocationsSum: shouldCheckMatrix ? allocationsSum : netAmount,
    allocationsRemaining: shouldCheckMatrix ? allocationsRemaining : 0,
    rowErrors,
    colErrors,
  };
}

export function getTransactionPaidAndPending(
  tx: Pick<FinancialTransaction, 'amount' | 'status' | 'splits'>
): {
  amount: number;
  paid: number;
  pending: number;
  isPartiallyPaid: boolean;
} {
  const amount = round2(Math.max(0, Number(tx.amount || 0)));
  if (tx.status === 'pago') {
    return { amount, paid: amount, pending: 0, isPartiallyPaid: false };
  }
  const splits = parseSplitsSafe(tx.splits);
  if (splits.length === 0) {
    return { amount, paid: 0, pending: amount, isPartiallyPaid: false };
  }
  const paidSplits = round2(
    splits.reduce((sum, s) => sum + (s.status === 'pago' ? Math.max(0, Number(s.amount || 0)) : 0), 0)
  );
  const paid = Math.min(amount, Math.max(0, paidSplits));
  const pending = round2(Math.max(0, amount - paid));
  return {
    amount,
    paid,
    pending,
    isPartiallyPaid: paid > 0 && pending > 0,
  };
}

export function distributeInstallmentsCents(totalAmount: number, totalInstallments: number): number[] {
  const totalCents = Math.round(Number(totalAmount || 0) * 100);
  const n = Math.max(1, Math.floor(totalInstallments));
  const baseCents = Math.floor(totalCents / n);
  const remainderCents = totalCents % n;

  const results: number[] = [];
  for (let i = 1; i <= n; i++) {
    const cents = baseCents + (i <= remainderCents ? 1 : 0);
    results.push(Number((cents / 100).toFixed(2)));
  }
  return results;
}

export function distributeSplitsCents(
  splits: FinancialTransactionSplit[],
  totalInstallments: number,
  existingPerInstallmentSplits?: Array<FinancialTransactionSplit[] | undefined>,
  forceInitialPending: boolean = false
): FinancialTransactionSplit[][] {
  const n = Math.max(1, Math.floor(totalInstallments));
  const cleanSplits = parseSplitsSafe(splits);
  if (cleanSplits.length === 0) {
    return Array.from({ length: n }, () => []);
  }

  const distributedPerPerson = cleanSplits.map((s) => {
    const amounts = distributeInstallmentsCents(Number(s.amount || 0), n);
    return {
      name: s.name,
      amounts,
      defaultStatus: forceInitialPending ? ('pendente' as const) : (s.status || 'pendente'),
    };
  });

  const result: FinancialTransactionSplit[][] = [];
  for (let i = 0; i < n; i++) {
    const existingForInst = parseSplitsSafe(existingPerInstallmentSplits?.[i]);
    result.push(
      distributedPerPerson.map((p) => {
        const matchedExisting = existingForInst.find(
          (es) => es.name.toLowerCase() === p.name.toLowerCase()
        );
        return {
          name: p.name,
          amount: p.amounts[i],
          status: forceInitialPending
            ? 'pendente'
            : matchedExisting?.status || p.defaultStatus,
        };
      })
    );
  }
  return result;
}

export type ConsolidatedPurchaseStatus = 'pendente' | 'parcial' | 'quitada';

export interface ResolvedPaymentPart extends FinancialPaymentPart {
  part_id: string;
  children: FinancialTransaction[];
  paidCount: number;
  pendingCount: number;
}

export interface ResolvedPurchaseGroup {
  parentId: number;
  anchor: FinancialTransaction;
  siblings: FinancialTransaction[];
  isInstallmentPurchase: boolean;
  isCompositePurchase: boolean;
  totalAmount: number;
  grossAmount: number;
  discountAmount: number;
  purchaseDate: string;
  totalInstallments: number;
  splits: FinancialTransactionSplit[];
  responsibleMode: 'value' | 'percent';
  paymentParts: ResolvedPaymentPart[];
  allocations: FinancialPurchaseAllocation[];
  paidCount: number;
  pendingCount: number;
  paidAmount: number;
  pendingAmount: number;
  consolidatedStatus: ConsolidatedPurchaseStatus;
}

/**
 * Reconstructs the original purchase record from ANY installment, payment child, or parent transaction.
 * Guarantees that editing always opens the true original purchase total, purchase date,
 * all responsibles, all payment methods/cards, and installment counts instead of a partial slice.
 */
export function resolvePurchaseGroup(
  tx: FinancialTransaction,
  allTransactions: FinancialTransaction[]
): ResolvedPurchaseGroup {
  const compositeParentFlag = isCompositeParentTransaction(tx);
  const compositeChildFlag = isCompositeChildTransaction(tx);

  if (compositeParentFlag || compositeChildFlag) {
    const parentId = compositeParentFlag ? Number(tx.id) : Number(tx.parent_transaction_id || tx.id);
    const parentTx = allTransactions.find((s) => Number(s.id) === parentId) || tx;
    const rawChildren = allTransactions
      .filter((s) => Number(s.parent_transaction_id) === parentId && Number(s.id) !== parentId)
      .sort((a, b) => {
        const keyCmp = getCompositePartKey(a).localeCompare(getCompositePartKey(b));
        if (keyCmp !== 0) return keyCmp;
        const instCmp = Number(a.installment_number || 1) - Number(b.installment_number || 1);
        if (instCmp !== 0) return instCmp;
        return Number(a.id) - Number(b.id);
      });

    const meta = extractCompositePurchaseMeta(parentTx);
    const safeChildren = rawChildren.length > 0 ? rawChildren : [tx];
    const totalAmount = rawChildren.length > 0
      ? round2(rawChildren.reduce((sum, s) => sum + Number(s.amount || 0), 0))
      : round2(Number(parentTx.amount || 0));
    const discountAmount = round2(
      Number(parentTx.discount_amount ?? meta?.discount_amount ?? 0)
    );
    const grossAmount =
      parentTx.gross_amount != null && Number(parentTx.gross_amount) > 0
        ? round2(Number(parentTx.gross_amount))
        : meta?.gross_amount != null && Number(meta.gross_amount) > 0
        ? round2(Number(meta.gross_amount))
        : round2(totalAmount + discountAmount);

    const splits = parseSplitsSafe(parentTx.splits);

    // Group children by part key
    const childrenByPart = new Map<string, FinancialTransaction[]>();
    rawChildren.forEach((ch) => {
      const key = getCompositePartKey(ch) || `acc_${ch.account_id ?? 'none'}`;
      const list = childrenByPart.get(key) || [];
      list.push(ch);
      childrenByPart.set(key, list);
    });

    const metaParts = meta?.payment_parts || [];
    const seenKeys = new Set<string>();
    const paymentParts: ResolvedPaymentPart[] = [];

    metaParts.forEach((mp, idx) => {
      const partKey = mp.part_id || `part_${idx + 1}`;
      seenKeys.add(partKey);
      const partChildren = childrenByPart.get(partKey) || [];
      const partAmt = partChildren.length > 0
        ? round2(partChildren.reduce((s, c) => s + Number(c.amount || 0), 0))
        : round2(Number(mp.amount || 0));
      const paidCnt = partChildren.filter((c) => c.status === 'pago').length;
      const pendCnt = partChildren.length - paidCnt;
      const instCount = partChildren.length > 0
        ? Math.max(partChildren.length, Number(partChildren[0]?.total_installments || partChildren.length))
        : Math.max(1, Number(mp.installments || 1));

      paymentParts.push({
        part_id: partKey,
        payment_method: mp.payment_method || partChildren[0]?.payment_method || 'outro',
        account_id: partChildren[0]?.account_id ?? mp.account_id ?? null,
        amount: partAmt,
        installments: instCount,
        status: partChildren.length > 0 ? (pendCnt === 0 ? 'pago' : 'pendente') : (mp.status || 'pendente'),
        children: partChildren,
        paidCount: paidCnt,
        pendingCount: pendCnt,
      });
    });

    childrenByPart.forEach((partChildren, key) => {
      if (seenKeys.has(key)) return;
      const paidCnt = partChildren.filter((c) => c.status === 'pago').length;
      const pendCnt = partChildren.length - paidCnt;
      paymentParts.push({
        part_id: key,
        payment_method: partChildren[0]?.payment_method || 'outro',
        account_id: partChildren[0]?.account_id ?? null,
        amount: round2(partChildren.reduce((s, c) => s + Number(c.amount || 0), 0)),
        installments: Math.max(partChildren.length, Number(partChildren[0]?.total_installments || partChildren.length)),
        status: pendCnt === 0 ? 'pago' : 'pendente',
        children: partChildren,
        paidCount: paidCnt,
        pendingCount: pendCnt,
      });
    });

    const paidCount = safeChildren.filter((s) => s.status === 'pago').length;
    const pendingCount = safeChildren.length - paidCount;
    const paidAmount = round2(
      safeChildren.reduce((sum, s) => sum + (s.status === 'pago' ? Number(s.amount || 0) : 0), 0)
    );
    const pendingAmount = round2(Math.max(0, totalAmount - paidAmount));
    const consolidatedStatus: ConsolidatedPurchaseStatus =
      pendingCount === 0 && safeChildren.length > 0 ? 'quitada' : paidCount > 0 || paidAmount > 0 ? 'parcial' : 'pendente';

    const maxInstallments = paymentParts.reduce((mx, p) => Math.max(mx, Number(p.installments || 1)), 1);

    // Reconstruct cross-allocations (Responsible x PaymentPart)
    let allocations: FinancialPurchaseAllocation[] = [];
    if (Array.isArray(meta?.allocations) && meta!.allocations!.length > 0) {
      allocations = meta!.allocations!.map((a) => ({
        responsible_name: String(a.responsible_name || '').trim(),
        part_id: String(a.part_id || ''),
        payment_method: a.payment_method,
        account_id: a.account_id ?? null,
        amount: round2(Number(a.amount || 0)),
      }));
    } else if (splits.length > 0 && paymentParts.length > 0) {
      const fromChildren: FinancialPurchaseAllocation[] = [];
      for (const part of paymentParts) {
        const partTotalsByPerson = new Map<string, { name: string; cents: number }>();
        for (const ch of part.children) {
          for (const sp of parseSplitsSafe(ch.splits)) {
            const key = sp.name.toLowerCase();
            const prev = partTotalsByPerson.get(key) || { name: sp.name, cents: 0 };
            prev.cents += Math.round(Number(sp.amount || 0) * 100);
            partTotalsByPerson.set(key, prev);
          }
        }
        if (partTotalsByPerson.size > 0) {
          for (const sp of splits) {
            const matched = partTotalsByPerson.get(sp.name.toLowerCase());
            fromChildren.push({
              responsible_name: sp.name,
              part_id: part.part_id,
              payment_method: part.payment_method,
              account_id: part.account_id ?? null,
              amount: matched ? Number((matched.cents / 100).toFixed(2)) : 0,
            });
          }
        }
      }
      if (fromChildren.length > 0) {
        allocations = fromChildren;
      } else {
        allocations = distributeAllocationsMatrixCents(splits, paymentParts);
      }
    }

    return {
      parentId,
      anchor: parentTx,
      siblings: rawChildren.length > 0 ? rawChildren : [parentTx],
      isInstallmentPurchase: maxInstallments > 1,
      isCompositePurchase: true,
      totalAmount,
      grossAmount,
      discountAmount,
      purchaseDate: normalizeDateStr(parentTx.date || safeChildren[0]?.date),
      totalInstallments: maxInstallments,
      splits,
      responsibleMode: meta?.responsible_mode || (splits.some((s) => s.allocation_mode === 'percent') ? 'percent' : 'value'),
      paymentParts,
      allocations,
      paidCount,
      pendingCount,
      paidAmount,
      pendingAmount,
      consolidatedStatus,
    };
  }

  const isInst = Boolean(tx.is_installment && Number(tx.total_installments || 1) > 1);
  if (!isInst) {
    const { amount: amt, paid, pending, isPartiallyPaid } = getTransactionPaidAndPending(tx);
    const discount = round2(Number(tx.discount_amount || 0));
    const gross = tx.gross_amount != null ? round2(Number(tx.gross_amount)) : round2(amt + discount);
    const isPaid = tx.status === 'pago';
    const splits = parseSplitsSafe(tx.splits);
    const singleParts: ResolvedPaymentPart[] = [
      {
        part_id: 'part_1',
        payment_method: tx.payment_method || 'outro',
        account_id: tx.account_id ?? null,
        amount: amt,
        installments: 1,
        status: isPaid ? 'pago' : 'pendente',
        children: [tx],
        paidCount: isPaid ? 1 : 0,
        pendingCount: isPaid ? 0 : 1,
      },
    ];
    return {
      parentId: tx.id,
      anchor: tx,
      siblings: [tx],
      isInstallmentPurchase: false,
      isCompositePurchase: false,
      totalAmount: amt,
      grossAmount: gross,
      discountAmount: discount,
      purchaseDate: normalizeDateStr(tx.date),
      totalInstallments: 1,
      splits,
      responsibleMode: splits.some((s) => s.allocation_mode === 'percent') ? 'percent' : 'value',
      paymentParts: singleParts,
      allocations: distributeAllocationsMatrixCents(splits, singleParts),
      paidCount: isPaid ? 1 : 0,
      pendingCount: isPaid ? 0 : 1,
      paidAmount: paid,
      pendingAmount: pending,
      consolidatedStatus: pending === 0 && isPaid ? 'quitada' : isPartiallyPaid ? 'parcial' : 'pendente',
    };
  }

  const parentId = Number(tx.parent_transaction_id || tx.id);
  const siblings = allTransactions
    .filter((s) => Number(s.id) === parentId || Number(s.parent_transaction_id) === parentId)
    .sort((a, b) => Number(a.installment_number || 1) - Number(b.installment_number || 1));

  const safeSiblings = siblings.length > 0 ? siblings : [tx];
  const anchor = safeSiblings[0];

  const totalAmount = round2(safeSiblings.reduce((sum, s) => sum + Number(s.amount || 0), 0));
  const discountAmount = round2(
    safeSiblings.reduce((sum, s) => sum + Number(s.discount_amount || 0), 0)
  );
  const grossAmount =
    anchor.gross_amount != null && Number(anchor.gross_amount) > 0 && safeSiblings.every((s) => s.gross_amount == null || s.id === anchor.id)
      ? round2(Number(anchor.gross_amount))
      : round2(totalAmount + discountAmount);

  const totalInstallments = Math.max(
    safeSiblings.length,
    Number(anchor.total_installments || safeSiblings.length)
  );

  // Aggregate splits across all siblings so the form receives the total purchase split per person
  const splitsMap = new Map<
    string,
    { name: string; amountCents: number; allPaid: boolean; anyPaid: boolean }
  >();
  safeSiblings.forEach((s) => {
    const parsedSplits = parseSplitsSafe(s.splits);
    parsedSplits.forEach((sp) => {
      const key = sp.name.toLowerCase();
      const existing = splitsMap.get(key);
      const spPaid = sp.status === 'pago' || s.status === 'pago';
      const cents = Math.round(Number(sp.amount || 0) * 100);
      if (existing) {
        existing.amountCents += cents;
        existing.allPaid = existing.allPaid && spPaid;
        existing.anyPaid = existing.anyPaid || spPaid;
      } else {
        splitsMap.set(key, {
          name: sp.name,
          amountCents: cents,
          allPaid: spPaid,
          anyPaid: spPaid,
        });
      }
    });
  });

  const splits: FinancialTransactionSplit[] = Array.from(splitsMap.values()).map((v) => ({
    name: v.name,
    amount: Number((v.amountCents / 100).toFixed(2)),
    status: v.allPaid ? 'pago' : 'pendente',
  }));

  const paidCount = safeSiblings.filter((s) => s.status === 'pago').length;
  const pendingCount = safeSiblings.length - paidCount;
  const paidAmount = round2(
    safeSiblings.reduce((sum, s) => sum + getTransactionPaidAndPending(s).paid, 0)
  );
  const pendingAmount = round2(Math.max(0, totalAmount - paidAmount));

  const consolidatedStatus: ConsolidatedPurchaseStatus =
    pendingCount === 0 ? 'quitada' : paidCount > 0 || paidAmount > 0 ? 'parcial' : 'pendente';

  const instParts: ResolvedPaymentPart[] = [
    {
      part_id: 'part_1',
      payment_method: anchor.payment_method || 'credito',
      account_id: anchor.account_id ?? null,
      amount: totalAmount,
      installments: totalInstallments,
      status: pendingCount === 0 ? 'pago' : 'pendente',
      children: safeSiblings,
      paidCount,
      pendingCount,
    },
  ];

  return {
    parentId,
    anchor,
    siblings: safeSiblings,
    isInstallmentPurchase: true,
    isCompositePurchase: false,
    totalAmount,
    grossAmount,
    discountAmount,
    purchaseDate: normalizeDateStr(anchor.date),
    totalInstallments,
    splits,
    responsibleMode: 'value',
    paymentParts: instParts,
    allocations: distributeAllocationsMatrixCents(splits, instParts),
    paidCount,
    pendingCount,
    paidAmount,
    pendingAmount,
    consolidatedStatus,
  };
}

/**
 * Builds an O(1) lookup map from any transaction ID to its consolidated purchase group info.
 */
export function buildPurchaseGroupSummaryMap(
  transactions: FinancialTransaction[]
): Map<number, ResolvedPurchaseGroup> {
  const map = new Map<number, ResolvedPurchaseGroup>();
  for (const tx of transactions) {
    if (map.has(Number(tx.id))) continue;
    const group = resolvePurchaseGroup(tx, transactions);
    map.set(Number(group.parentId), group);
    for (const sib of group.siblings) {
      map.set(Number(sib.id), group);
    }
  }
  return map;
}

export function getAccountCreditLimit(acc?: Pick<FinancialAccount, 'type' | 'credit_limit' | 'initial_balance'> | null): number {
  if (!acc || acc.type !== 'credito') return 0;
  const raw = acc.credit_limit != null ? Number(acc.credit_limit) : Number(acc.initial_balance || 0);
  return Number.isFinite(raw) && raw > 0 ? round2(raw) : 0;
}

export function isInvoicePaymentTransaction(
  tx: Pick<FinancialTransaction, 'description'>,
  categoryName: string = ''
): boolean {
  const cat = String(categoryName || '').toLowerCase();
  const desc = String(tx.description || '').toLowerCase();
  return cat.includes('fatura') || desc.includes('pagamento fatura');
}

export function isTransferTransaction(
  tx: Pick<FinancialTransaction, 'description' | 'is_transfer'>,
  categoryName: string = ''
): boolean {
  if (tx.is_transfer) return true;
  const cat = String(categoryName || '').toLowerCase();
  const desc = String(tx.description || '').toLowerCase();
  return (
    cat.includes('transferência') ||
    cat.includes('transferencia') ||
    desc.startsWith('transferência ') ||
    desc.startsWith('transferencia ')
  );
}

export interface AccountSummaryItem {
  id: number;
  name: string;
  type: FinancialAccount['type'];
  initial_balance: number;
  balance: number; // Realized cash balance up to filtered month (liquid) or negative invoice pending (credit card compat)
  projected_balance: number; // Liquid balance including pending items up to filtered month
  credit_limit: number;
  credit_used: number;
  credit_available: number | null;
  closing_day?: number | null;
  due_day?: number | null;
  due_on_purchase?: boolean | null;
  invoice_due_date?: string | null;
  invoice_total: number;
  invoice_paid: number;
  invoice_pending: number;
  responsibles: Record<string, number>;
}

export interface ResponsibleAccountBreakdown {
  account_id: number | null;
  account_name: string;
  account_type: string;
  total: number;
  paid: number;
  pending: number;
}

export interface ResponsibleMethodBreakdown {
  method: string;
  label: string;
  total: number;
  paid: number;
  pending: number;
}

export interface ResponsibleDetailItem {
  name: string;
  total: number;
  paid: number;
  pending: number;
  by_account?: Record<string, ResponsibleAccountBreakdown>;
  by_payment_method?: Record<string, ResponsibleMethodBreakdown>;
}

export interface PaymentMethodSummaryItem {
  method: string;
  label: string;
  total: number;
  paid: number;
  pending: number;
}

export interface CardResponsibilityMatrixItem {
  account_id: number;
  account_name: string;
  total: number;
  paid: number;
  pending: number;
  by_responsible: Record<string, { total: number; paid: number; pending: number }>;
}

export interface ComputedFinancialDashboard {
  total_balance: number; // Projected end-of-month balance across liquid accounts after pending items & unpaid CC bills
  cash_balance: number; // Realized cash balance across liquid accounts up to end of filtered month
  previous_balance: number; // Realized cash balance at end of previous month
  month_income: number;
  month_income_paid: number;
  month_income_pending: number;
  month_expense: number; // Total expenses of competence (liquid non-invoice/non-transfer + CC invoice items)
  month_expense_paid: number;
  month_expense_pending: number;
  month_liquid_expense: number;
  month_invoice_payments: number;
  month_net: number;
  pending_receivables: number;
  pending_payables: number;
  credit_card_total: number;
  credit_card_paid: number;
  credit_card_pending: number;
  expenses_by_category: Array<{ category_id: number | null; name: string; value: number }>;
  responsibility_summary: Record<string, number>;
  responsibility_details: ResponsibleDetailItem[];
  payment_method_summary: PaymentMethodSummaryItem[];
  card_responsibility_matrix: CardResponsibilityMatrixItem[];
  accounts_summary: AccountSummaryItem[];
  transactions: FinancialTransaction[];
  accounts: FinancialAccount[];
}

export function computeFinancialDashboard(params: {
  transactions: FinancialTransaction[];
  accounts: FinancialAccount[];
  categories: FinancialCategory[];
  month: number;
  year: number;
}): ComputedFinancialDashboard {
  const { transactions = [], accounts = [], categories = [], month: filterMonth, year: filterYear } = params;

  const accountMap = new Map<number, FinancialAccount>();
  accounts.forEach((acc) => accountMap.set(Number(acc.id), acc));

  const categoryMap = new Map<number, string>();
  categories.forEach((cat) => categoryMap.set(Number(cat.id), String(cat.name || '')));

  let liquidInitialBalance = 0;
  accounts.forEach((acc) => {
    if (acc.type !== 'credito') {
      liquidInitialBalance += Number(acc.initial_balance || 0);
    }
  });

  let previousRealizedBalance = liquidInitialBalance;
  let monthLiquidPaidIn = 0;
  let monthLiquidPaidOut = 0;
  let monthLiquidNetAll = 0; // all liquid flows in month (including pending & transfers & invoice payments)
  let monthLiquidExpense = 0;
  let monthLiquidInvoicePayments = 0;

  let monthIncome = 0;
  let monthIncomePaid = 0;
  let monthIncomePending = 0;

  let monthExpense = 0;
  let monthExpensePaid = 0;
  let monthExpensePending = 0;

  let pendingReceivablesMonth = 0;
  let pendingPayablesMonth = 0;

  let creditCardMonthTotal = 0;
  let creditCardMonthPaid = 0;
  let creditCardMonthPending = 0;

  const categoryExpensesMap = new Map<string, { category_id: number | null; name: string; value: number }>();
  const responsibilityMap = new Map<string, ResponsibleDetailItem>();
  const paymentMethodMap = new Map<string, PaymentMethodSummaryItem>();
  const cardMatrixMap = new Map<number, CardResponsibilityMatrixItem>();
  const accountsSummaryMap = new Map<number, AccountSummaryItem>();

  accounts.forEach((acc) => {
    const isCard = acc.type === 'credito';
    const dueOnPurchase = isCardDueOnPurchaseDate(acc);
    const closingDay = Number(acc.closing_day || 1);
    const dueDay = Number(acc.due_day || 10);
    const limit = getAccountCreditLimit(acc);

    accountsSummaryMap.set(Number(acc.id), {
      id: Number(acc.id),
      name: acc.name,
      type: acc.type,
      initial_balance: isCard ? 0 : Number(acc.initial_balance || 0),
      balance: isCard ? 0 : Number(acc.initial_balance || 0),
      projected_balance: isCard ? 0 : Number(acc.initial_balance || 0),
      credit_limit: limit,
      credit_used: 0,
      credit_available: isCard && limit > 0 ? limit : null,
      closing_day: acc.closing_day ?? null,
      due_day: acc.due_day ?? null,
      due_on_purchase: dueOnPurchase,
      invoice_due_date: isCard
        ? dueOnPurchase
          ? null
          : getCreditCardInvoiceWindow(filterYear, filterMonth, closingDay, dueDay).dueStr
        : null,
      invoice_total: 0,
      invoice_paid: 0,
      invoice_pending: 0,
      responsibles: {},
    });
  });

  transactions.forEach((t) => {
    if (!t.date) return;
    const isCompositeParent = isCompositeParentTransaction(t);
    const isCompositeChild = isCompositeChildTransaction(t);
    const amount = round2(Number(t.amount || 0));
    const acc = t.account_id != null ? accountMap.get(Number(t.account_id)) : undefined;
    const isCreditCard = acc?.type === 'credito';
    const isPaid = t.status === 'pago';
    const rawCatName = t.category_id != null ? categoryMap.get(Number(t.category_id)) || '' : '';
    const catLower = rawCatName.toLowerCase();

    const isInvPayment = isInvoicePaymentTransaction(t, catLower);
    const isTransfer = isTransferTransaction(t, catLower);

    const belongsToMonth = doesTransactionBelongToCompetence(t, acc, filterYear, filterMonth);
    const isBeforeMonth = isTransactionBeforeCompetence(t, acc, filterYear, filterMonth);
    const isUpToMonth = belongsToMonth || isBeforeMonth;

    const { paid: paidPortion, pending: pendingPortion } = getTransactionPaidAndPending(t);
    const parsedSplits = parseSplitsSafe(t.splits);

    // Composite parent rows ONLY contribute their responsibles (splits + cross-allocations) in their competence month;
    // actual cash/card/category/expense accounting is carried by their child payment/installment rows (zero duplication).
    if (isCompositeParent) {
      if (belongsToMonth && t.type === 'despesa' && !isTransfer && !isInvPayment && parsedSplits.length > 0) {
        const meta = extractCompositePurchaseMeta(t);
        const metaParts = meta?.payment_parts || [];
        const metaAllocs =
          Array.isArray(meta?.allocations) && meta!.allocations!.length > 0
            ? meta!.allocations!
            : metaParts.length > 0
            ? distributeAllocationsMatrixCents(parsedSplits, metaParts)
            : [];

        parsedSplits.forEach((s) => {
          const trimmedName = s.name || 'Outros';
          const key = trimmedName.toLowerCase();
          const sAmount = round2(Number(s.amount || 0));
          const sPaid = s.status === 'pago';

          const cur = responsibilityMap.get(key) || {
            name: trimmedName,
            total: 0,
            paid: 0,
            pending: 0,
            by_account: {},
            by_payment_method: {},
          };
          cur.total = round2(cur.total + sAmount);
          if (sPaid) {
            cur.paid = round2(cur.paid + sAmount);
          } else {
            cur.pending = round2(cur.pending + sAmount);
            pendingReceivablesMonth = round2(pendingReceivablesMonth + sAmount);
          }

          // Cross-allocation breakdown per account/card and payment method for this responsible
          const personAllocs = metaAllocs.filter(
            (a) => String(a.responsible_name || '').trim().toLowerCase() === key && Number(a.amount || 0) > 0
          );
          for (const alloc of personAllocs) {
            const matchedPart = metaParts.find((mp) => mp.part_id === alloc.part_id);
            const accId = alloc.account_id ?? matchedPart?.account_id ?? null;
            const partAcc = accId != null ? accountMap.get(Number(accId)) : undefined;
            const methodKey = String(alloc.payment_method || matchedPart?.payment_method || inferDefaultPaymentMethod(partAcc)).toLowerCase();
            const methodLabel = getPaymentMethodLabel(methodKey);
            const accKey = accId != null ? String(accId) : `method_${methodKey}`;
            const accName = partAcc?.name || methodLabel;
            const accType = partAcc?.type || (methodKey === 'credito' ? 'credito' : 'corrente');
            const aAmt = round2(Number(alloc.amount || 0));

            if (!cur.by_account) cur.by_account = {};
            const prevAcc = cur.by_account[accKey] || {
              account_id: accId,
              account_name: accName,
              account_type: accType,
              total: 0,
              paid: 0,
              pending: 0,
            };
            prevAcc.total = round2(prevAcc.total + aAmt);
            if (sPaid) prevAcc.paid = round2(prevAcc.paid + aAmt);
            else prevAcc.pending = round2(prevAcc.pending + aAmt);
            cur.by_account[accKey] = prevAcc;

            if (!cur.by_payment_method) cur.by_payment_method = {};
            const prevMethod = cur.by_payment_method[methodKey] || {
              method: methodKey,
              label: methodLabel,
              total: 0,
              paid: 0,
              pending: 0,
            };
            prevMethod.total = round2(prevMethod.total + aAmt);
            if (sPaid) prevMethod.paid = round2(prevMethod.paid + aAmt);
            else prevMethod.pending = round2(prevMethod.pending + aAmt);
            cur.by_payment_method[methodKey] = prevMethod;
          }

          responsibilityMap.set(key, cur);
        });
      }
      return;
    }

    const accSummary = t.account_id != null ? accountsSummaryMap.get(Number(t.account_id)) : undefined;

    // 1. Account balances & credit card limit usage
    if (accSummary) {
      if (!isCreditCard) {
        if (isUpToMonth) {
          const signed = t.type === 'receita' ? amount : -amount;
          accSummary.projected_balance = round2(accSummary.projected_balance + signed);
          if (isPaid) {
            accSummary.balance = round2(accSummary.balance + signed);
          } else if (t.type === 'despesa' && paidPortion > 0) {
            accSummary.balance = round2(accSummary.balance - paidPortion);
          }
        }
      } else {
        // Credit card used limit across ALL unpaid items (including future installments)
        if (!isPaid && !isTransfer) {
          const delta = t.type === 'despesa' ? pendingPortion : -amount;
          accSummary.credit_used = round2(accSummary.credit_used + delta);
        }
        if (belongsToMonth && !isTransfer) {
          if (t.type === 'despesa') {
            accSummary.invoice_total = round2(accSummary.invoice_total + amount);
            accSummary.invoice_paid = round2(accSummary.invoice_paid + paidPortion);
            accSummary.invoice_pending = round2(accSummary.invoice_pending + pendingPortion);
          } else {
            // Credit/refund on card reduces invoice total and pending
            accSummary.invoice_total = round2(accSummary.invoice_total - amount);
            if (isPaid) {
              accSummary.invoice_paid = round2(accSummary.invoice_paid - amount);
            } else {
              accSummary.invoice_pending = round2(accSummary.invoice_pending - amount);
            }
          }
        }
      }
    }

    // 2. Previous realized liquid cash balance
    if (isBeforeMonth && !isCreditCard) {
      if (isPaid) {
        if (t.type === 'receita') {
          previousRealizedBalance = round2(previousRealizedBalance + amount);
        } else {
          previousRealizedBalance = round2(previousRealizedBalance - amount);
        }
      } else if (t.type === 'despesa' && paidPortion > 0) {
        previousRealizedBalance = round2(previousRealizedBalance - paidPortion);
      }
    }

    // 3. Selected Month Flows & Competence Metrics
    if (belongsToMonth) {
      if (!isCreditCard) {
        const signed = t.type === 'receita' ? amount : -amount;
        monthLiquidNetAll = round2(monthLiquidNetAll + signed);
        if (isPaid) {
          if (t.type === 'receita') monthLiquidPaidIn = round2(monthLiquidPaidIn + amount);
          else monthLiquidPaidOut = round2(monthLiquidPaidOut + amount);
        } else if (t.type === 'despesa' && paidPortion > 0) {
          monthLiquidPaidOut = round2(monthLiquidPaidOut + paidPortion);
        }
      }

      if (t.type === 'receita') {
        if (!isTransfer) {
          if (isCreditCard) {
            // Refund on credit card lowers monthly expenses & CC total
            monthExpense = round2(monthExpense - amount);
            if (isPaid) monthExpensePaid = round2(monthExpensePaid - amount);
            else monthExpensePending = round2(monthExpensePending - amount);

            creditCardMonthTotal = round2(creditCardMonthTotal - amount);
            if (isPaid) creditCardMonthPaid = round2(creditCardMonthPaid - amount);
            else creditCardMonthPending = round2(creditCardMonthPending - amount);
          } else {
            monthIncome = round2(monthIncome + amount);
            if (isPaid) {
              monthIncomePaid = round2(monthIncomePaid + amount);
            } else {
              monthIncomePending = round2(monthIncomePending + amount);
              pendingReceivablesMonth = round2(pendingReceivablesMonth + amount);
            }
          }
        }
      } else {
        // Expense
        if (isInvPayment && !isCreditCard) {
          monthLiquidInvoicePayments = round2(monthLiquidInvoicePayments + amount);
        } else if (!isTransfer) {
          if (!isCreditCard) {
            monthLiquidExpense = round2(monthLiquidExpense + amount);
            if (pendingPortion > 0) {
              pendingPayablesMonth = round2(pendingPayablesMonth + pendingPortion);
            }
          } else {
            creditCardMonthTotal = round2(creditCardMonthTotal + amount);
            creditCardMonthPaid = round2(creditCardMonthPaid + paidPortion);
            creditCardMonthPending = round2(creditCardMonthPending + pendingPortion);
            pendingPayablesMonth = round2(pendingPayablesMonth + pendingPortion);
          }

          monthExpense = round2(monthExpense + amount);
          monthExpensePaid = round2(monthExpensePaid + paidPortion);
          monthExpensePending = round2(monthExpensePending + pendingPortion);

          const catDisplayName = rawCatName || 'Sem Categoria';
          const catKey = `${t.category_id ?? 'none'}::${catDisplayName}`;
          const prevCat = categoryExpensesMap.get(catKey);
          if (prevCat) {
            prevCat.value = round2(prevCat.value + amount);
          } else {
            categoryExpensesMap.set(catKey, {
              category_id: t.category_id ?? null,
              name: catDisplayName,
              value: amount,
            });
          }

          // Payment method report aggregation (zero duplication: skips composite parents & transfers/invoice payments)
          const methodKey = String(t.payment_method || inferDefaultPaymentMethod(acc)).toLowerCase();
          const methodLabel = getPaymentMethodLabel(methodKey);
          const prevPm = paymentMethodMap.get(methodKey) || {
            method: methodKey,
            label: methodLabel,
            total: 0,
            paid: 0,
            pending: 0,
          };
          prevPm.total = round2(prevPm.total + amount);
          prevPm.paid = round2(prevPm.paid + paidPortion);
          prevPm.pending = round2(prevPm.pending + pendingPortion);
          paymentMethodMap.set(methodKey, prevPm);

          // Card x Responsible report matrix for credit cards in this competence month
          if (isCreditCard && acc && accSummary) {
            const cardEntry = cardMatrixMap.get(Number(acc.id)) || {
              account_id: Number(acc.id),
              account_name: acc.name,
              total: 0,
              paid: 0,
              pending: 0,
              by_responsible: {},
            };
            cardEntry.total = round2(cardEntry.total + amount);
            cardEntry.paid = round2(cardEntry.paid + paidPortion);
            cardEntry.pending = round2(cardEntry.pending + pendingPortion);

            if (parsedSplits.length > 0) {
              parsedSplits.forEach((sp) => {
                const spName = sp.name || 'Outros';
                const spAmt = round2(Number(sp.amount || 0));
                const spPaid = isPaid || sp.status === 'pago';
                const prevPerson = cardEntry.by_responsible[spName] || { total: 0, paid: 0, pending: 0 };
                prevPerson.total = round2(prevPerson.total + spAmt);
                if (spPaid) prevPerson.paid = round2(prevPerson.paid + spAmt);
                else {
                  prevPerson.pending = round2(prevPerson.pending + spAmt);
                  if (isCompositeChild) {
                    accSummary.responsibles[spName] = round2((accSummary.responsibles[spName] || 0) + spAmt);
                  }
                }
                cardEntry.by_responsible[spName] = prevPerson;
              });
            }
            cardMatrixMap.set(Number(acc.id), cardEntry);
          }
        }

        // Splits / Responsibility Summary for the month (skip on composite children; parent already tracks responsibles)
        if (!isCompositeChild && !isTransfer && !isInvPayment && parsedSplits.length > 0) {
          const methodKey = String(t.payment_method || inferDefaultPaymentMethod(acc)).toLowerCase();
          const methodLabel = getPaymentMethodLabel(methodKey);
          const accId = acc ? Number(acc.id) : null;
          const accKey = accId != null ? String(accId) : `method_${methodKey}`;
          const accName = acc?.name || methodLabel;
          const accType = acc?.type || (methodKey === 'credito' ? 'credito' : 'corrente');

          parsedSplits.forEach((s) => {
            const trimmedName = s.name || 'Outros';
            const key = trimmedName.toLowerCase();
            const sAmount = round2(Number(s.amount || 0));
            const sPaid = isPaid || s.status === 'pago';

            const cur = responsibilityMap.get(key) || {
              name: trimmedName,
              total: 0,
              paid: 0,
              pending: 0,
              by_account: {},
              by_payment_method: {},
            };
            cur.total = round2(cur.total + sAmount);
            if (sPaid) {
              cur.paid = round2(cur.paid + sAmount);
            } else {
              cur.pending = round2(cur.pending + sAmount);
              pendingReceivablesMonth = round2(pendingReceivablesMonth + sAmount);
              if (accSummary) {
                accSummary.responsibles[cur.name] = round2(
                  (accSummary.responsibles[cur.name] || 0) + sAmount
                );
              }
            }

            if (!cur.by_account) cur.by_account = {};
            const prevAcc = cur.by_account[accKey] || {
              account_id: accId,
              account_name: accName,
              account_type: accType,
              total: 0,
              paid: 0,
              pending: 0,
            };
            prevAcc.total = round2(prevAcc.total + sAmount);
            if (sPaid) prevAcc.paid = round2(prevAcc.paid + sAmount);
            else prevAcc.pending = round2(prevAcc.pending + sAmount);
            cur.by_account[accKey] = prevAcc;

            if (!cur.by_payment_method) cur.by_payment_method = {};
            const prevMethod = cur.by_payment_method[methodKey] || {
              method: methodKey,
              label: methodLabel,
              total: 0,
              paid: 0,
              pending: 0,
            };
            prevMethod.total = round2(prevMethod.total + sAmount);
            if (sPaid) prevMethod.paid = round2(prevMethod.paid + sAmount);
            else prevMethod.pending = round2(prevMethod.pending + sAmount);
            cur.by_payment_method[methodKey] = prevMethod;

            responsibilityMap.set(key, cur);
          });
        }
      }
    }
  });

  // Finalize credit card limit availability & clean rounding
  accountsSummaryMap.forEach((acc) => {
    if (acc.type === 'credito') {
      acc.credit_used = Math.max(0, round2(acc.credit_used));
      acc.credit_available = acc.credit_limit > 0 ? round2(acc.credit_limit - acc.credit_used) : null;
      acc.balance = round2(-acc.invoice_pending);
      acc.projected_balance = round2(-acc.invoice_total);
    }
  });

  const cashRealizedBalance = round2(previousRealizedBalance + monthLiquidPaidIn - monthLiquidPaidOut);
  const projectedBalance = round2(
    previousRealizedBalance + monthLiquidNetAll - Math.max(0, creditCardMonthPending)
  );

  const responsibilitySummary: Record<string, number> = {};
  const responsibilityDetails = Array.from(responsibilityMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  responsibilityDetails.forEach((item) => {
    if (item.pending > 0) {
      responsibilitySummary[item.name] = item.pending;
    }
  });

  const expensesByCategory = Array.from(categoryExpensesMap.values())
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);

  const paymentMethodSummary = Array.from(paymentMethodMap.values()).sort((a, b) => b.total - a.total);
  const cardResponsibilityMatrix = Array.from(cardMatrixMap.values()).sort((a, b) =>
    a.account_name.localeCompare(b.account_name)
  );

  return {
    total_balance: projectedBalance,
    cash_balance: cashRealizedBalance,
    previous_balance: round2(previousRealizedBalance),
    month_income: round2(monthIncome),
    month_income_paid: round2(monthIncomePaid),
    month_income_pending: round2(monthIncomePending),
    month_expense: round2(monthExpense),
    month_expense_paid: round2(monthExpensePaid),
    month_expense_pending: round2(monthExpensePending),
    month_liquid_expense: round2(monthLiquidExpense),
    month_invoice_payments: round2(monthLiquidInvoicePayments),
    month_net: round2(monthIncome - monthExpense),
    pending_receivables: round2(pendingReceivablesMonth),
    pending_payables: round2(pendingPayablesMonth),
    credit_card_total: round2(creditCardMonthTotal),
    credit_card_paid: round2(creditCardMonthPaid),
    credit_card_pending: round2(creditCardMonthPending),
    expenses_by_category: expensesByCategory,
    responsibility_summary: responsibilitySummary,
    responsibility_details: responsibilityDetails,
    payment_method_summary: paymentMethodSummary,
    card_responsibility_matrix: cardResponsibilityMatrix,
    accounts_summary: Array.from(accountsSummaryMap.values()),
    transactions,
    accounts,
  };
}
