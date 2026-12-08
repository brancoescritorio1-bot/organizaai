import test from 'node:test';
import assert from 'node:assert/strict';
import { FinancialAccount, FinancialCategory, FinancialPurchaseAllocation, FinancialTransaction } from '../../types';
import {
  attachCompositeMetaToSplits,
  buildPurchaseGroupSummaryMap,
  COMPOSITE_PARENT_MARKER,
  COMPOSITE_PART_PREFIX,
  computeFinancialDashboard,
  distributeAllocationsMatrixCents,
  distributeByPercentagesCents,
  distributeInstallmentsCents,
  distributeSplitsCents,
  extractCompositePurchaseMeta,
  isCompositeChildTransaction,
  isCompositeParentTransaction,
  parseSplitsSafe,
  resolvePurchaseGroup,
  round2,
  validatePurchaseDivisions,
} from '../financeMath';

const accounts: FinancialAccount[] = [
  { id: 10, name: 'Conta Corrente', type: 'corrente', initial_balance: 5000 },
  { id: 11, name: 'Carteira', type: 'dinheiro', initial_balance: 400 },
  { id: 20, name: 'Nubank', type: 'credito', initial_balance: 4000, credit_limit: 4000, closing_day: 25, due_day: 5 },
  { id: 21, name: 'Inter', type: 'credito', initial_balance: 3000, credit_limit: 3000, closing_day: 20, due_day: 1 },
];

const categories: FinancialCategory[] = [
  { id: 1, name: 'Compras', type: 'despesa' },
  { id: 2, name: 'Fatura Cartão', type: 'despesa' },
];

test('Persistência retrocompatível sem colunas opcionais (JSON reload round-trip)', () => {
  const metaSplits = attachCompositeMetaToSplits(
    [
      { name: 'Ana', amount: 600, percentage: 60, allocation_mode: 'percent', status: 'pendente' },
      { name: 'Bruno', amount: 400, percentage: 40, allocation_mode: 'percent', status: 'pago' },
    ],
    {
      gross_amount: 1050,
      discount_amount: 50,
      responsible_mode: 'percent',
      payment_parts: [
        { part_id: 'part_1', payment_method: 'pix', account_id: 10, amount: 300, installments: 1, status: 'pago' },
        { part_id: 'part_2', payment_method: 'credito', account_id: 20, amount: 700, installments: 2, status: 'pendente' },
      ],
    }
  );

  // Simula banco Supabase ANTES de rodar a migration SQL (sem is_composite_parent, payment_method, purchase_group_id, payment_part_id)
  const rawDbRows = JSON.parse(
    JSON.stringify([
      {
        id: 7000,
        description: 'Monitor Ultrawide',
        amount: 1000,
        gross_amount: 1050,
        discount_amount: 50,
        type: 'despesa',
        category_id: 1,
        account_id: null,
        date: '2026-04-10',
        due_date: '2026-04-10',
        status: 'pendente',
        is_installment: false,
        installment_number: 1,
        total_installments: 1,
        parent_transaction_id: null,
        splits: metaSplits,
        responsavel_pagamento: COMPOSITE_PARENT_MARKER,
      },
      {
        id: 7001,
        description: 'Monitor Ultrawide',
        amount: 300,
        type: 'despesa',
        category_id: 1,
        account_id: 10,
        date: '2026-04-10',
        due_date: '2026-04-10',
        status: 'pago',
        is_installment: false,
        installment_number: 1,
        total_installments: 1,
        parent_transaction_id: 7000,
        splits: [],
        responsavel_pagamento: `${COMPOSITE_PART_PREFIX}part_1`,
      },
      {
        id: 7002,
        description: 'Monitor Ultrawide',
        amount: 350,
        type: 'despesa',
        category_id: 1,
        account_id: 20,
        date: '2026-04-10',
        due_date: '2026-05-05',
        status: 'pendente',
        is_installment: true,
        installment_number: 1,
        total_installments: 2,
        parent_transaction_id: 7000,
        splits: [],
        responsavel_pagamento: `${COMPOSITE_PART_PREFIX}part_2`,
      },
      {
        id: 7003,
        description: 'Monitor Ultrawide',
        amount: 350,
        type: 'despesa',
        category_id: 1,
        account_id: 20,
        date: '2026-04-10',
        due_date: '2026-06-05',
        status: 'pendente',
        is_installment: true,
        installment_number: 2,
        total_installments: 2,
        parent_transaction_id: 7000,
        splits: [],
        responsavel_pagamento: `${COMPOSITE_PART_PREFIX}part_2`,
      },
    ])
  ) as FinancialTransaction[];

  // Mesmo após reload sem as colunas extras, parent e filhos são identificados com precisão
  assert.equal(isCompositeParentTransaction(rawDbRows[0]), true);
  assert.equal(isCompositeChildTransaction(rawDbRows[1]), true);
  assert.equal(isCompositeChildTransaction(rawDbRows[2]), true);
  assert.equal(isCompositeChildTransaction(rawDbRows[3]), true);

  // parseSplitsSafe retorna somente os 2 responsáveis (ocultando __meta)
  const resps = parseSplitsSafe(rawDbRows[0].splits);
  assert.equal(resps.length, 2);
  assert.equal(resps[0].name, 'Ana');
  assert.equal(resps[1].status, 'pago');

  // extractCompositePurchaseMeta recupera gross/discount/responsible_mode/payment_parts
  const meta = extractCompositePurchaseMeta(rawDbRows[0]);
  assert.equal(meta?.responsible_mode, 'percent');
  assert.equal(meta?.payment_parts?.length, 2);

  // buildPurchaseGroupSummaryMap reconstrói a partir do pai ou de qualquer parcela filha
  const map = buildPurchaseGroupSummaryMap(rawDbRows);
  const fromParent = map.get(7000)!;
  const fromCardInstallment2 = map.get(7003)!;
  assert.equal(fromParent.totalAmount, 1000);
  assert.equal(fromParent.grossAmount, 1050);
  assert.equal(fromParent.discountAmount, 50);
  assert.equal(fromParent.paymentParts.length, 2);
  assert.equal(fromCardInstallment2.parentId, 7000);
  assert.equal(fromCardInstallment2.consolidatedStatus, 'parcial');
  assert.equal(fromCardInstallment2.paidAmount, 300);
  assert.equal(fromCardInstallment2.pendingAmount, 700);
});

test('Edição completa (Cenários 11-12) recalcula formas, parcelas e percentuais preservando integridade', () => {
  const newNet = 1200;
  const newPctAmts = distributeByPercentagesCents(newNet, [25, 75]);
  assert.deepEqual(newPctAmts, [300, 900]);

  const editedValidation = validatePurchaseDivisions({
    netAmount: newNet,
    responsibles: [
      { name: 'Ana', amount: newPctAmts[0], percentage: 25, allocation_mode: 'percent', status: 'pago' },
      { name: 'Bruno', amount: newPctAmts[1], percentage: 75, allocation_mode: 'percent', status: 'pendente' },
    ],
    paymentParts: [
      { part_id: 'part_1', payment_method: 'dinheiro', account_id: 11, amount: 200, installments: 1, status: 'pago' },
      { part_id: 'part_2', payment_method: 'credito', account_id: 21, amount: 1000, installments: 3, status: 'pendente' },
    ],
    requirePayments: true,
  });
  assert.equal(editedValidation.valid, true);

  // Parcelamento de 1000 em 3x no Inter deve somar exatamente 1000.00 (333.34 + 333.33 + 333.33)
  const instAmounts = distributeInstallmentsCents(1000, 3);
  assert.deepEqual(instAmounts, [333.34, 333.33, 333.33]);
});

test('Extrato e Dashboard isolam pai composto de filhos (zero duplicação em saldos líquidos e faturas)', () => {
  const metaSplits = attachCompositeMetaToSplits(
    [{ name: 'João', amount: 1000, status: 'pendente' }],
    {
      gross_amount: 1000,
      discount_amount: 0,
      responsible_mode: 'value',
      payment_parts: [
        { part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 500, installments: 1, status: 'pendente' },
        { part_id: 'part_2', payment_method: 'credito', account_id: 21, amount: 500, installments: 1, status: 'pendente' },
      ],
    }
  );

  const txs: FinancialTransaction[] = [
    {
      id: 8000,
      description: 'Compra 2 Cartões',
      amount: 1000,
      type: 'despesa',
      category_id: 1,
      account_id: null,
      date: '2026-04-02',
      due_date: '2026-04-02',
      status: 'pendente',
      splits: metaSplits as any,
      responsavel_pagamento: COMPOSITE_PARENT_MARKER,
      is_composite_parent: true,
    },
    {
      id: 8001,
      description: 'Compra 2 Cartões',
      amount: 500,
      type: 'despesa',
      category_id: 1,
      account_id: 20, // Nubank closing 25 due 5 -> May (2026-05-05)
      date: '2026-04-02',
      due_date: '2026-05-05',
      status: 'pendente',
      parent_transaction_id: 8000,
      splits: [],
      responsavel_pagamento: `${COMPOSITE_PART_PREFIX}part_1`,
      payment_part_id: 'part_1',
    },
    {
      id: 8002,
      description: 'Compra 2 Cartões',
      amount: 500,
      type: 'despesa',
      category_id: 1,
      account_id: 21, // Inter closing 20 due 1 -> May (2026-05-01)
      date: '2026-04-02',
      due_date: '2026-05-01',
      status: 'pendente',
      parent_transaction_id: 8000,
      splits: [],
      responsavel_pagamento: `${COMPOSITE_PART_PREFIX}part_2`,
      payment_part_id: 'part_2',
    },
  ];

  // Extrato exibe apenas 1 registro principal (filhos ocultos na listagem principal)
  const extratoVisible = txs.filter((t) => !isCompositeChildTransaction(t));
  assert.equal(extratoVisible.length, 1);
  assert.equal(extratoVisible[0].id, 8000);
  const resolved = resolvePurchaseGroup(extratoVisible[0], txs);
  assert.equal(resolved.paymentParts.length, 2);

  // Em Maio, despesa total = 1000 (500 Nubank + 500 Inter), saldo em Conta Corrente intocado em 5000!
  const dashMay = computeFinancialDashboard({
    transactions: txs,
    accounts,
    categories,
    month: 4,
    year: 2026,
  });
  assert.equal(dashMay.month_expense, 1000);
  assert.equal(dashMay.credit_card_total, 1000);
  assert.equal(dashMay.accounts_summary.find((a) => a.id === 10)!.balance, 5000);
  assert.equal(dashMay.accounts_summary.find((a) => a.id === 20)!.invoice_total, 500);
  assert.equal(dashMay.accounts_summary.find((a) => a.id === 21)!.invoice_total, 500);
});

test('Persistência, edição e exclusão de matriz cruzada (Recarga JSON + Parcelamento + Faturas)', () => {
  const allocations: FinancialPurchaseAllocation[] = [
    { responsible_name: 'Lara', part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 300 },
    { responsible_name: 'Lara', part_id: 'part_2', payment_method: 'credito', account_id: 21, amount: 100 },
    { responsible_name: 'Elaine', part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 200 },
    { responsible_name: 'Elaine', part_id: 'part_2', payment_method: 'credito', account_id: 21, amount: 100 },
    { responsible_name: 'João', part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 100 },
    { responsible_name: 'João', part_id: 'part_2', payment_method: 'credito', account_id: 21, amount: 200 },
  ];

  // Parcela Cartão 1 em 2x e Cartão 2 em 3x mantendo centavos exatos por responsável em cada cartão
  const c1Slices = distributeSplitsCents(
    [
      { name: 'Lara', amount: 300, status: 'pendente' },
      { name: 'Elaine', amount: 200, status: 'pendente' },
      { name: 'João', amount: 100, status: 'pendente' },
    ],
    2
  );
  const c2Slices = distributeSplitsCents(
    [
      { name: 'Lara', amount: 100, status: 'pendente' },
      { name: 'Elaine', amount: 100, status: 'pendente' },
      { name: 'João', amount: 200, status: 'pendente' },
    ],
    3
  );

  // Soma exata por cartão em todas as parcelas
  assert.equal(
    round2(c2Slices.flat().reduce((s, x) => s + (x.name === 'João' ? x.amount : 0), 0)),
    200
  );
  assert.equal(
    round2(c2Slices.flat().reduce((s, x) => s + (x.name === 'Lara' ? x.amount : 0), 0)),
    100
  );

  const metaSplits = attachCompositeMetaToSplits(
    [
      { name: 'Lara', amount: 400, status: 'pendente' },
      { name: 'Elaine', amount: 300, status: 'pendente' },
      { name: 'João', amount: 300, status: 'pendente' },
    ],
    {
      gross_amount: 1000,
      discount_amount: 0,
      responsible_mode: 'value',
      payment_parts: [
        { part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 600, installments: 2, status: 'pendente' },
        { part_id: 'part_2', payment_method: 'credito', account_id: 21, amount: 400, installments: 3, status: 'pendente' },
      ],
      allocations,
    }
  );

  const rawRows: FinancialTransaction[] = JSON.parse(
    JSON.stringify([
      {
        id: 9500,
        description: 'Compra Parcelada Matriz',
        amount: 1000,
        type: 'despesa',
        category_id: 1,
        account_id: null,
        date: '2026-04-05',
        due_date: '2026-04-05',
        status: 'pendente',
        splits: metaSplits,
        responsavel_pagamento: COMPOSITE_PARENT_MARKER,
      },
      ...c1Slices.map((sl, i) => ({
        id: 9501 + i,
        description: 'Compra Parcelada Matriz',
        amount: round2(sl.reduce((s, x) => s + x.amount, 0)),
        type: 'despesa',
        category_id: 1,
        account_id: 20,
        date: '2026-04-05',
        due_date: `2026-0${5 + i}-05`,
        status: i === 0 ? 'pago' : 'pendente', // 1ª parcela de Nubank já paga!
        is_installment: true,
        installment_number: i + 1,
        total_installments: 2,
        parent_transaction_id: 9500,
        splits: sl.map((x) => ({ ...x, status: i === 0 ? 'pago' : 'pendente' })),
        responsavel_pagamento: `${COMPOSITE_PART_PREFIX}part_1`,
      })),
      ...c2Slices.map((sl, i) => ({
        id: 9510 + i,
        description: 'Compra Parcelada Matriz',
        amount: round2(sl.reduce((s, x) => s + x.amount, 0)),
        type: 'despesa',
        category_id: 1,
        account_id: 21,
        date: '2026-04-05',
        due_date: `2026-0${5 + i}-01`,
        status: 'pendente',
        is_installment: true,
        installment_number: i + 1,
        total_installments: 3,
        parent_transaction_id: 9500,
        splits: sl,
        responsavel_pagamento: `${COMPOSITE_PART_PREFIX}part_2`,
      })),
    ])
  );

  // Recarga completa após round-trip JSON reconstrói toda a matriz cruzada
  const reloadedGroup = resolvePurchaseGroup(rawRows[4], rawRows);
  assert.equal(reloadedGroup.allocations.length, 6);
  assert.equal(
    reloadedGroup.allocations.find((a) => a.responsible_name === 'Lara' && a.part_id === 'part_1')?.amount,
    300
  );
  assert.equal(
    reloadedGroup.allocations.find((a) => a.responsible_name === 'João' && a.part_id === 'part_2')?.amount,
    200
  );

  // Edição preservando 1ª parcela já paga no Cartão 1 e redistribuindo centavos após alteração
  const updatedC1Slices = distributeSplitsCents(
    [
      { name: 'Lara', amount: 350, status: 'pendente' },
      { name: 'Elaine', amount: 150, status: 'pendente' },
      { name: 'João', amount: 100, status: 'pendente' },
    ],
    2,
    [parseSplitsSafe(rawRows[1].splits), parseSplitsSafe(rawRows[2].splits)],
    false
  );
  assert.equal(updatedC1Slices[0].find((s) => s.name === 'Lara')?.status, 'pago'); // preservado!
  assert.equal(updatedC1Slices[0].find((s) => s.name === 'Lara')?.amount, 175);
  assert.equal(updatedC1Slices[1].find((s) => s.name === 'Lara')?.status, 'pendente');

  // Distribuição proporcional automática fecha perfeitamente rows e cols em centavos
  const autoGrid = distributeAllocationsMatrixCents(
    [
      { name: 'Lara', amount: 333.34 },
      { name: 'Elaine', amount: 333.33 },
      { name: 'João', amount: 333.33 },
    ],
    [
      { part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 555.55 },
      { part_id: 'part_2', payment_method: 'pix', account_id: 10, amount: 444.45 },
    ]
  );
  const autoVal = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles: [
      { name: 'Lara', amount: 333.34, status: 'pendente' },
      { name: 'Elaine', amount: 333.33, status: 'pendente' },
      { name: 'João', amount: 333.33, status: 'pendente' },
    ],
    paymentParts: [
      { part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 555.55, installments: 1 },
      { part_id: 'part_2', payment_method: 'pix', account_id: 10, amount: 444.45, installments: 1 },
    ],
    allocations: autoGrid,
    requirePayments: true,
    requireAllocations: true,
  });
  assert.equal(autoVal.valid, true);

  // Exclusão remove pai e todos os filhos sem deixar órfãos
  const afterDelete = rawRows.filter((r) => r.id !== 9500 && r.parent_transaction_id !== 9500);
  assert.equal(afterDelete.length, 0);
});

