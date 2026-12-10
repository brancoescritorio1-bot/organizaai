import test from 'node:test';
import assert from 'node:assert/strict';
import { ChacaraBill, ChacaraSettings, ChacaraUser } from '../../types';
import {
  buildChacaraBillWhatsAppMessage,
  calculateBillWithSelectedDebits,
  computeChacaraBillDatesFromCompetence,
  formatMonthReferenceLabel,
  getResidentPriorPendingDebits,
} from '../chacaraBillingWhatsApp';

const settings: ChacaraSettings = {
  id: 1,
  default_kwh: 1.0,
  default_water_value: 5.0,
  default_water_service_fee: 15.0,
  default_apportionment_value: 20.0,
  default_due_day: 10,
  default_reading_day: 5,
  reserve_fund_value: 50.0,
  whatsapp_observation: 'Chave PIX: 12.345.678/0001-99',
};

const resident: ChacaraUser = {
  id: 10,
  name: 'Maria Oliveira',
  phone: '62999991111',
  last_reading: 500,
  has_energy: true,
  has_water: true,
};

const otherResident: ChacaraUser = {
  id: 20,
  name: 'José Santos',
  phone: '62999992222',
  last_reading: 300,
  has_energy: true,
  has_water: true,
};

function makeBill(overrides: Partial<ChacaraBill>): ChacaraBill {
  return {
    id: 1,
    user_id: 'owner-1',
    chacara_user_id: resident.id,
    month_reference: '2026-12',
    reading_date: '2026-12-05',
    due_date: '2026-12-10',
    prev_reading: 100,
    curr_reading: 150,
    kwh_value: 1.0,
    water_prev_reading: 10,
    water_curr_reading: 16,
    water_value: 5.0,
    water_service_fee: 15.0,
    apportionment_value: 20.0,
    include_apportionment: true,
    reserve_fund: 35.0,
    include_reserve_fund: true,
    energy_readings: [{ prev: 100, curr: 150 }],
    water_readings: [{ prev: 10, curr: 16 }],
    total: 150.0,
    status: 'pending',
    amount_paid: 0,
    paid_categories: {},
    observations: '',
    ...overrides,
  };
}

test('1. Morador sem débitos anteriores: lista vazia e mensagem exatamente igual ao modelo original', () => {
  const currentBill = makeBill({ id: 100, month_reference: '2026-12', total: 150.0 });
  const paidPrior = makeBill({
    id: 99,
    month_reference: '2026-11',
    total: 35.0,
    status: 'paid',
    amount_paid: 35.0,
  });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, paidPrior]);
  assert.equal(debits.length, 0);

  const msg = buildChacaraBillWhatsAppMessage({
    bill: currentBill,
    user: resident,
    settings,
    greeting: 'Bom dia',
    selectedDebits: [],
  });

  assert.equal(msg.includes('*Débitos:*'), false);
  assert.equal(msg.includes('Bom dia, Maria!'), true);
  assert.equal(msg.includes('Dezembro/2026'), true);
  assert.equal(msg.includes('*Data de vencimento: 10/12/2026*'), true);
  assert.equal(msg.includes('*Total a pagar: R$ 150,00*'), true);
  assert.equal(msg.includes('Chave PIX: 12.345.678/0001-99'), true);
});

test('2. Morador com 1 débito anterior pendente', () => {
  const currentBill = makeBill({ id: 100, month_reference: '2026-12', total: 150.0 });
  const novDebit = makeBill({
    id: 99,
    month_reference: '2026-11',
    total: 35.0,
    status: 'pending',
    amount_paid: 0,
  });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, novDebit]);
  assert.equal(debits.length, 1);
  assert.equal(debits[0].monthLabel, 'Novembro/2026');
  assert.equal(debits[0].pendingAmount, 35.0);
  assert.equal(debits[0].originalAmount, 35.0);
});

test('3. Morador com múltiplos débitos anteriores (ordenados e sem duplicidade)', () => {
  const currentBill = makeBill({ id: 200, month_reference: '2026-12', total: 150.0 });
  const nov = makeBill({ id: 199, month_reference: '2026-11', total: 35.0, status: 'pending' });
  const out = makeBill({ id: 198, month_reference: '2026-10', total: 28.0, status: 'pending' });
  const sep = makeBill({ id: 197, month_reference: '2026-09', total: 42.0, status: 'pending' });

  // Passa registro repetido propositalmente para garantir ausência de duplicidade
  const debits = getResidentPriorPendingDebits(currentBill, [sep, currentBill, nov, out, nov]);
  assert.equal(debits.length, 3);
  assert.deepEqual(
    debits.map((d) => `${d.monthLabel} - ${d.pendingAmount.toFixed(2)}`),
    ['Novembro/2026 - 35.00', 'Outubro/2026 - 28.00', 'Setembro/2026 - 42.00']
  );
});

test('4. Seleção de apenas 1 mês atualiza total e inclui somente esse mês na mensagem', () => {
  const currentBill = makeBill({ id: 200, month_reference: '2026-12', total: 150.0 });
  const nov = makeBill({ id: 199, month_reference: '2026-11', total: 35.0 });
  const out = makeBill({ id: 198, month_reference: '2026-10', total: 28.0 });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, nov, out]);
  const selected = [debits[0]]; // Novembro/2026

  const totals = calculateBillWithSelectedDebits(currentBill, selected);
  assert.equal(totals.currentBillAmount, 150.0);
  assert.equal(totals.selectedDebitsAmount, 35.0);
  assert.equal(totals.totalToPay, 185.0);

  const msg = buildChacaraBillWhatsAppMessage({
    bill: currentBill,
    user: resident,
    settings,
    greeting: 'Boa tarde',
    selectedDebits: selected,
  });

  assert.equal(msg.includes('Total da conta (Dezembro/2026): R$ 150,00'), true);
  assert.equal(msg.includes('*Débitos:*\nNovembro/2026 - R$ 35,00'), true);
  assert.equal(msg.includes('Outubro/2026'), false);
  assert.equal(msg.includes('*Total a pagar: R$ 185,00*'), true);
});

test('5. Seleção de múltiplos meses (subconjunto)', () => {
  const currentBill = makeBill({ id: 200, month_reference: '2026-12', total: 150.0 });
  const nov = makeBill({ id: 199, month_reference: '2026-11', total: 35.0 });
  const out = makeBill({ id: 198, month_reference: '2026-10', total: 28.0 });
  const sep = makeBill({ id: 197, month_reference: '2026-09', total: 42.0 });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, nov, out, sep]);
  const selected = [debits[0], debits[2]]; // Novembro + Setembro

  const totals = calculateBillWithSelectedDebits(currentBill, selected);
  assert.equal(totals.selectedDebitsAmount, 77.0);
  assert.equal(totals.totalToPay, 227.0);

  const msg = buildChacaraBillWhatsAppMessage({
    bill: currentBill,
    user: resident,
    settings,
    greeting: 'Boa noite',
    selectedDebits: selected,
  });

  assert.equal(msg.includes('Total da conta (Dezembro/2026): R$ 150,00'), true);
  assert.equal(msg.includes('*Débitos:*\nNovembro/2026 - R$ 35,00\nSetembro/2026 - R$ 42,00'), true);
  assert.equal(msg.includes('Outubro/2026'), false);
  assert.equal(msg.includes('*Total a pagar: R$ 227,00*'), true);
});

test('6. Seleção de todos os meses pendentes', () => {
  const currentBill = makeBill({ id: 200, month_reference: '2026-12', total: 150.0 });
  const nov = makeBill({ id: 199, month_reference: '2026-11', total: 35.0 });
  const out = makeBill({ id: 198, month_reference: '2026-10', total: 28.0 });
  const sep = makeBill({ id: 197, month_reference: '2026-09', total: 42.0 });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, nov, out, sep]);
  const totals = calculateBillWithSelectedDebits(currentBill, debits);

  assert.equal(totals.selectedDebitsAmount, 105.0);
  assert.equal(totals.totalToPay, 255.0);

  const msg = buildChacaraBillWhatsAppMessage({
    bill: currentBill,
    user: resident,
    settings,
    greeting: 'Bom dia',
    selectedDebits: debits,
  });

  assert.equal(msg.includes('Total da conta (Dezembro/2026): R$ 150,00'), true);
  assert.equal(
    msg.includes('*Débitos:*\nNovembro/2026 - R$ 35,00\nOutubro/2026 - R$ 28,00\nSetembro/2026 - R$ 42,00'),
    true
  );
  assert.equal(msg.includes('*Total a pagar: R$ 255,00*'), true);
});

test('7. Desmarcar meses recalcula o total em tempo real subtraindo corretamente', () => {
  const currentBill = makeBill({ id: 200, month_reference: '2026-12', total: 150.15 });
  const nov = makeBill({ id: 199, month_reference: '2026-11', total: 35.1 });
  const out = makeBill({ id: 198, month_reference: '2026-10', total: 28.25 });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, nov, out]);

  const withAll = calculateBillWithSelectedDebits(currentBill, debits);
  assert.equal(withAll.totalToPay, 213.5);

  // Desmarca Novembro/2026
  const afterUncheckOne = calculateBillWithSelectedDebits(currentBill, [debits[1]]);
  assert.equal(afterUncheckOne.selectedDebitsAmount, 28.25);
  assert.equal(afterUncheckOne.totalToPay, 178.4);

  // Desmarca o último restante
  const afterUncheckAll = calculateBillWithSelectedDebits(currentBill, []);
  assert.equal(afterUncheckAll.selectedDebitsAmount, 0);
  assert.equal(afterUncheckAll.totalToPay, 150.15);
});

test('8. Morador com pagamento parcial: considera somente o saldo restante efetivamente pendente', () => {
  const currentBill = makeBill({ id: 300, month_reference: '2026-12', total: 150.0 });
  // Conta original R$ 100,00, já pagou R$ 65,00 -> pendente real R$ 35,00
  const partialBill = makeBill({
    id: 299,
    month_reference: '2026-11',
    total: 100.0,
    status: 'partial',
    amount_paid: 65.0,
    payment_date: '2026-11-12',
  });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, partialBill]);
  assert.equal(debits.length, 1);
  assert.equal(debits[0].status, 'partial');
  assert.equal(debits[0].originalAmount, 100.0);
  assert.equal(debits[0].paidAmount, 65.0);
  assert.equal(debits[0].pendingAmount, 35.0);

  const totals = calculateBillWithSelectedDebits(currentBill, debits);
  assert.equal(totals.totalToPay, 185.0);

  const msg = buildChacaraBillWhatsAppMessage({
    bill: currentBill,
    user: resident,
    settings,
    greeting: 'Bom dia',
    selectedDebits: debits,
  });

  assert.equal(msg.includes('Total da conta (Dezembro/2026): R$ 150,00'), true);
  assert.equal(msg.includes('*Débitos:*\nNovembro/2026 - R$ 35,00'), true);
  assert.equal(msg.includes('*Total a pagar: R$ 185,00*'), true);
});

test('9. Mistura de contas pagas, parciais, pendentes, futuras e de outros moradores', () => {
  const currentBill = makeBill({ id: 400, month_reference: '2026-11', total: 140.0 });
  const bills: ChacaraBill[] = [
    currentBill,
    // Futuro em relação à conta atual (Dezembro/2026) - NÃO deve aparecer como débito anterior
    makeBill({ id: 401, month_reference: '2026-12', total: 160.0, status: 'pending' }),
    // Paga integralmente em Outubro/2026 - NÃO deve aparecer
    makeBill({ id: 399, month_reference: '2026-10', total: 90.0, status: 'paid', amount_paid: 90.0 }),
    // Parcial em Setembro/2026 (original 80, pago 50 -> pendente 30) - DEVE aparecer
    makeBill({ id: 398, month_reference: '2026-09', total: 80.0, status: 'partial', amount_paid: 50.0 }),
    // Pendente integral em Agosto/2026 - DEVE aparecer
    makeBill({ id: 397, month_reference: '2026-08', total: 45.5, status: 'pending', amount_paid: 0 }),
    // Pendente de OUTRO morador - NÃO deve aparecer
    makeBill({
      id: 999,
      chacara_user_id: otherResident.id,
      month_reference: '2026-09',
      total: 300.0,
      status: 'pending',
    }),
  ];

  const debits = getResidentPriorPendingDebits(currentBill, bills);
  assert.equal(debits.length, 2);
  assert.deepEqual(
    debits.map((d) => ({ label: d.monthLabel, pending: d.pendingAmount })),
    [
      { label: 'Setembro/2026', pending: 30.0 },
      { label: 'Agosto/2026', pending: 45.5 },
    ]
  );

  const totals = calculateBillWithSelectedDebits(currentBill, debits);
  assert.equal(totals.totalToPay, 215.5);
});

test('10. Morador com débitos encontrados, mas 0 selecionados: envia apenas a conta atual no formato original', () => {
  const currentBill = makeBill({
    id: 500,
    month_reference: '2026-12',
    total: 150.0,
    observations: 'Leitura confirmada no local.',
  });
  const novDebit = makeBill({ id: 499, month_reference: '2026-11', total: 35.0, status: 'pending' });

  const debits = getResidentPriorPendingDebits(currentBill, [currentBill, novDebit]);
  assert.equal(debits.length, 1);

  // Usuário decide não marcar nenhum débito (selectedDebits = [])
  const msgNoSelection = buildChacaraBillWhatsAppMessage({
    bill: currentBill,
    user: resident,
    settings,
    greeting: 'Bom dia',
    selectedDebits: [],
  });

  const msgDefault = buildChacaraBillWhatsAppMessage({
    bill: currentBill,
    user: resident,
    settings,
    greeting: 'Bom dia',
  });

  assert.equal(msgNoSelection, msgDefault);
  assert.equal(msgNoSelection.includes('Total da conta'), false);
  assert.equal(msgNoSelection.includes('Débitos'), false);
  assert.equal(msgNoSelection.includes('Novembro/2026'), false);
  assert.equal(msgNoSelection.includes('*Total a pagar: R$ 150,00*'), true);
  assert.equal(msgNoSelection.includes('Observações: Leitura confirmada no local.'), true);
  assert.equal(formatMonthReferenceLabel('2026-02'), 'Fevereiro/2026');
});

test('11. Competência/referência define a leitura no mês da referência e o vencimento no mês seguinte (ex.: Novembro -> leitura 15/11, vencimento 10/12)', () => {
  assert.deepEqual(computeChacaraBillDatesFromCompetence('2026-11', 15, 10), {
    monthReference: '2026-11',
    readingDate: '2026-11-15',
    dueDate: '2026-12-10',
  });

  // Dezembro rola o vencimento para Janeiro do ano seguinte
  assert.deepEqual(computeChacaraBillDatesFromCompetence('2026-12', 15, 10), {
    monthReference: '2026-12',
    readingDate: '2026-12-15',
    dueDate: '2027-01-10',
  });

  // Janeiro -> leitura em Janeiro, vencimento em Fevereiro com ajuste de último dia
  assert.deepEqual(computeChacaraBillDatesFromCompetence('2026-01', 31, 31), {
    monthReference: '2026-01',
    readingDate: '2026-01-31',
    dueDate: '2026-02-28',
  });
  assert.deepEqual(computeChacaraBillDatesFromCompetence('2024-01', 31, 31), {
    monthReference: '2024-01',
    readingDate: '2024-01-31',
    dueDate: '2024-02-29',
  });

  // Outubro -> leitura em Outubro (31 dias), vencimento em Novembro (30 dias)
  assert.deepEqual(computeChacaraBillDatesFromCompetence('2026-10', 31, 31), {
    monthReference: '2026-10',
    readingDate: '2026-10-31',
    dueDate: '2026-11-30',
  });
});

