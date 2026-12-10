import { ChacaraBill, ChacaraSettings, ChacaraUser } from '../types';
import { computeBillBreakdown, fromCents, toCents } from './chacaraFinance';

export interface PriorPendingDebit {
  billId: number;
  monthReference: string;
  monthLabel: string;
  dueDate: string;
  originalAmountCents: number;
  paidAmountCents: number;
  pendingAmountCents: number;
  originalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  status: 'pending' | 'partial';
  bill: ChacaraBill;
}

export function getResidentFirstName(fullName: string | null | undefined): string {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const prefixes = ['sr.', 'sr', 'sra.', 'sra', 'dr.', 'dr', 'dra.', 'dra', 'dona', 'seu'];
  if (parts.length > 1 && prefixes.includes(parts[0].toLowerCase())) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

export function formatMonthReferenceLabel(monthReference: string): string {
  if (!monthReference || !monthReference.includes('-')) return monthReference || '';
  const [year, month] = monthReference.split('-');
  const monthNum = Number(month);
  const yearNum = Number(year);
  if (!Number.isFinite(monthNum) || !Number.isFinite(yearNum) || monthNum < 1 || monthNum > 12) {
    return monthReference;
  }
  const monthName = new Date(yearNum, monthNum - 1, 1).toLocaleString('pt-BR', { month: 'long' });
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  return `${capitalizedMonth}/${year}`;
}

export function formatPtBrCurrencyValue(amount: number): string {
  return Number(fromCents(toCents(amount))).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Computes default `reading_date` (same month as `monthReference`) and
 * `due_date` (month following `monthReference`) in `YYYY-MM-DD`.
 *
 * Ex.: `2026-11` com `defaultReadingDay = 15` e `defaultDueDay = 10`
 * resulta em `readingDate = '2026-11-15'` e `dueDate = '2026-12-10'`.
 */
export function computeChacaraBillDatesFromCompetence(
  monthReference: string,
  defaultReadingDay: number = 5,
  defaultDueDay: number = 10,
  fallbackMonthReference?: string
): { monthReference: string; readingDate: string; dueDate: string } {
  const raw = (monthReference || '').trim();
  const match = /^(\d{4})-(\d{2})$/.exec(raw);
  let refYear: number;
  let refMonth: number;

  if (match) {
    refYear = Number(match[1]);
    refMonth = Number(match[2]);
  } else {
    const fbMatch = /^(\d{4})-(\d{2})$/.exec((fallbackMonthReference || '').trim());
    if (fbMatch) {
      refYear = Number(fbMatch[1]);
      refMonth = Number(fbMatch[2]);
    } else {
      const now = new Date();
      refYear = now.getFullYear();
      refMonth = now.getMonth() + 1;
    }
  }

  if (!Number.isFinite(refYear) || !Number.isFinite(refMonth) || refMonth < 1 || refMonth > 12) {
    const now = new Date();
    refYear = now.getFullYear();
    refMonth = now.getMonth() + 1;
  }

  const daysInReadingMonth = new Date(refYear, refMonth, 0).getDate();
  const readingDayNum =
    Number.isFinite(Number(defaultReadingDay)) && Number(defaultReadingDay) > 0
      ? Math.trunc(Number(defaultReadingDay))
      : 5;
  const clampedReadingDay = Math.min(Math.max(1, readingDayNum), daysInReadingMonth);

  const dueYear = refMonth === 12 ? refYear + 1 : refYear;
  const dueMonth = refMonth === 12 ? 1 : refMonth + 1;
  const daysInDueMonth = new Date(dueYear, dueMonth, 0).getDate();
  const dueDayNum =
    Number.isFinite(Number(defaultDueDay)) && Number(defaultDueDay) > 0
      ? Math.trunc(Number(defaultDueDay))
      : 10;
  const clampedDueDay = Math.min(Math.max(1, dueDayNum), daysInDueMonth);

  const mm = String(refMonth).padStart(2, '0');
  const dueMm = String(dueMonth).padStart(2, '0');
  const normalizedRef = `${refYear}-${mm}`;
  return {
    monthReference: normalizedRef,
    readingDate: `${normalizedRef}-${String(clampedReadingDay).padStart(2, '0')}`,
    dueDate: `${dueYear}-${dueMm}-${String(clampedDueDay).padStart(2, '0')}`,
  };
}

function isPriorCompetency(candidate: ChacaraBill, currentBill: ChacaraBill): boolean {
  const candRef = (candidate.month_reference || '').trim();
  const currRef = (currentBill.month_reference || '').trim();
  if (/^\d{4}-\d{2}$/.test(candRef) && /^\d{4}-\d{2}$/.test(currRef)) {
    return candRef < currRef;
  }
  if (candRef && currRef) {
    return candRef !== currRef && candRef < currRef;
  }
  if (candidate.reading_date && currentBill.reading_date) {
    return String(candidate.reading_date).slice(0, 10) < String(currentBill.reading_date).slice(0, 10);
  }
  return false;
}

/**
 * Consulta o histórico do morador (somente leitura) e retorna todas as competências
 * anteriores à conta atual que possuem saldo efetivamente pendente (> R$ 0,00),
 * considerando pagamentos parciais e sem duplicidades.
 */
export function getResidentPriorPendingDebits(
  currentBill: ChacaraBill,
  allBills: ChacaraBill[]
): PriorPendingDebit[] {
  const residentId = Number(currentBill.chacara_user_id);
  const seenBillIds = new Set<number>();
  const debits: PriorPendingDebit[] = [];

  for (const candidate of allBills) {
    if (!candidate || candidate.id === currentBill.id) continue;
    if (Number(candidate.chacara_user_id) !== residentId) continue;
    if (seenBillIds.has(candidate.id)) continue;
    if (!isPriorCompetency(candidate, currentBill)) continue;
    if (candidate.status === 'paid') continue;

    const breakdown = computeBillBreakdown(candidate);
    if (breakdown.remainingCents <= 0) continue;

    seenBillIds.add(candidate.id);
    debits.push({
      billId: candidate.id,
      monthReference: candidate.month_reference,
      monthLabel: formatMonthReferenceLabel(candidate.month_reference),
      dueDate: candidate.due_date || '',
      originalAmountCents: breakdown.billTotalCents,
      paidAmountCents: breakdown.paidCents,
      pendingAmountCents: breakdown.remainingCents,
      originalAmount: fromCents(breakdown.billTotalCents),
      paidAmount: fromCents(breakdown.paidCents),
      pendingAmount: fromCents(breakdown.remainingCents),
      status: breakdown.paidCents > 0 ? 'partial' : 'pending',
      bill: candidate,
    });
  }

  debits.sort(
    (a, b) =>
      (b.monthReference || '').localeCompare(a.monthReference || '') || a.billId - b.billId
  );

  return debits;
}

export function calculateBillWithSelectedDebits(
  currentBill: ChacaraBill,
  selectedDebits: PriorPendingDebit[]
): {
  currentBillCents: number;
  selectedDebitsCents: number;
  totalToPayCents: number;
  currentBillAmount: number;
  selectedDebitsAmount: number;
  totalToPay: number;
} {
  const currentBillCents = toCents(currentBill.total || 0);
  const seenIds = new Set<number>();
  let selectedDebitsCents = 0;

  for (const debit of selectedDebits) {
    if (!debit || seenIds.has(debit.billId)) continue;
    if (debit.billId === currentBill.id) continue;
    seenIds.add(debit.billId);
    selectedDebitsCents += Math.max(0, debit.pendingAmountCents);
  }

  const totalToPayCents = currentBillCents + selectedDebitsCents;
  return {
    currentBillCents,
    selectedDebitsCents,
    totalToPayCents,
    currentBillAmount: fromCents(currentBillCents),
    selectedDebitsAmount: fromCents(selectedDebitsCents),
    totalToPay: fromCents(totalToPayCents),
  };
}

export function buildChacaraBillWhatsAppMessage(params: {
  bill: ChacaraBill;
  user: ChacaraUser;
  settings: ChacaraSettings;
  greeting: string;
  selectedDebits?: PriorPendingDebit[];
}): string {
  const { bill, user, settings, greeting, selectedDebits = [] } = params;

  const hasEnergy = user.has_energy !== false && user.energy_active !== false;
  const hasWater = user.has_water !== false && user.water_active !== false;

  const energyReadings = bill.energy_readings || [];
  const waterReadings = bill.water_readings || [];

  const consumption =
    energyReadings.length > 0
      ? energyReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
      : bill.curr_reading - bill.prev_reading + ((bill.curr_reading_2 || 0) - (bill.prev_reading_2 || 0));
  const energyTotal = consumption * bill.kwh_value;

  const waterConsumption =
    waterReadings.length > 0
      ? waterReadings.reduce((acc, r) => acc + (r.curr - r.prev), 0)
      : (bill.water_curr_reading || 0) -
        (bill.water_prev_reading || 0) +
        ((bill.water_curr_reading_2 || 0) - (bill.water_prev_reading_2 || 0));
  const waterServiceFee = bill.water_service_fee || 0;
  const waterTotal = waterConsumption * (bill.water_value || 0) + waterServiceFee;
  const apportionment = bill.include_apportionment ? bill.apportionment_value || 0 : 0;
  const reserveFund = bill.include_reserve_fund ? bill.reserve_fund || 0 : 0;

  const [year, month] = bill.month_reference.split('-');
  const monthName = new Date(Number(year), Number(month) - 1).toLocaleString('pt-BR', {
    month: 'long',
  });
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  const firstName = getResidentFirstName(user.name) || user.name;
  let message = `${greeting}, ${firstName}!
Segue a conta referente à Associação Comunitária Vivendas da Serra – ${capitalizedMonth}/${year}.

Data da leitura: ${new Date(bill.reading_date + 'T12:00:00').toLocaleDateString('pt-BR')}

*Energia*`;

  if (hasEnergy) {
    if (energyReadings.length > 1) {
      energyReadings.forEach((r, idx) => {
        message += `\n*Padrão ${idx + 1}*
Leitura anterior: ${Number(r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Leitura atual: ${Number(r.curr).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Consumo: ${Number(r.curr - r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kWh\n`;
      });
      message += `\nConsumo Total: ${Number(consumption).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kWh`;
    } else if (energyReadings.length === 1) {
      message += `
Leitura anterior: ${Number(energyReadings[0].prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Leitura atual: ${Number(energyReadings[0].curr).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Consumo: ${Number(consumption).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kWh`;
    }
    message += `\nValor do kWh: R$ ${Number(bill.kwh_value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Subtotal: R$ ${Number(energyTotal).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else {
    message += `\n(Não aplicável)`;
  }

  message += `\n\n*Água*`;
  if (hasWater) {
    if (waterReadings.length > 1) {
      waterReadings.forEach((r, idx) => {
        message += `\n*Hidrômetro ${idx + 1}*
Leitura anterior: ${Number(r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Leitura atual: ${Number(r.curr).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Consumo: ${Number(r.curr - r.prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m³\n`;
      });
      message += `\nConsumo Total: ${Number(waterConsumption).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m³`;
    } else if (waterReadings.length === 1) {
      message += `
Leitura anterior: ${Number(waterReadings[0].prev).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Leitura atual: ${Number(waterReadings[0].curr).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
Consumo: ${Number(waterConsumption).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m³`;
    }
    message += `
Valor do m³: R$ ${Number(bill.water_value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Prestador de serviço: R$ ${Number(waterServiceFee).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Subtotal: R$ ${Number(waterTotal).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else {
    message += `\n(Não aplicável)`;
  }

  message += `\n\nFundo de reserva: R$ ${reserveFund > 0 ? Number(reserveFund).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ' — '}`;
  message += `\nPag. Adv. e Contador: R$ ${Number(apportionment).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  message += `\n\n*Data de vencimento: ${new Date(bill.due_date + 'T12:00:00').toLocaleDateString('pt-BR')}*`;

  // Deduplicate & preserve descending chronological order for selected debits
  const seenDebitIds = new Set<number>();
  const uniqueSelectedDebits = selectedDebits
    .filter((d) => {
      if (!d || d.billId === bill.id || seenDebitIds.has(d.billId) || d.pendingAmountCents <= 0) {
        return false;
      }
      seenDebitIds.add(d.billId);
      return true;
    })
    .sort(
      (a, b) =>
        (b.monthReference || '').localeCompare(a.monthReference || '') || a.billId - b.billId
    );

  if (uniqueSelectedDebits.length > 0) {
    const debitLines = uniqueSelectedDebits.map(
      (d) => `${d.monthLabel} - R$ ${formatPtBrCurrencyValue(d.pendingAmount)}`
    );
    const { currentBillAmount, totalToPay } = calculateBillWithSelectedDebits(
      bill,
      uniqueSelectedDebits
    );
    message += `\n\nTotal da conta (${capitalizedMonth}/${year}): R$ ${formatPtBrCurrencyValue(currentBillAmount)}`;
    message += `\n\n*Débitos:*\n${debitLines.join('\n')}`;
    message += `\n\n*Total a pagar: R$ ${formatPtBrCurrencyValue(totalToPay)}*`;
  } else {
    message += `\n\n*Total a pagar: R$ ${formatPtBrCurrencyValue(bill.total)}*`;
  }

  if (bill.observations) {
    message += `\n\nObservações: ${bill.observations}`;
  }

  if (settings.whatsapp_observation) {
    message += `\n\n${settings.whatsapp_observation}`;
  }

  return message;
}
