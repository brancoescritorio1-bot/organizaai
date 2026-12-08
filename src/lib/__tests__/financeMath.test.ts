import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FinancialAccount,
  FinancialCategory,
  FinancialPurchaseAllocation,
  FinancialTransaction,
} from '../../types';
import {
  addMonthsPreservingDay,
  attachCompositeMetaToSplits,
  buildPurchaseGroupSummaryMap,
  calculateCreditCardInvoiceDates,
  COMPOSITE_PARENT_MARKER,
  COMPOSITE_PART_PREFIX,
  computeFinancialDashboard,
  distributeAllocationsMatrixCents,
  distributeByPercentagesCents,
  distributeInstallmentsCents,
  distributeSplitsCents,
  doesTransactionBelongToCompetence,
  extractCompositePurchaseMeta,
  getAccountCreditLimit,
  getCreditCardInvoiceWindow,
  getTransactionCompetence,
  getTransactionPaidAndPending,
  isCardDueOnPurchaseDate,
  isCompositeChildTransaction,
  isCompositeParentTransaction,
  isInvoicePaymentTransaction,
  isTransferTransaction,
  parseSplitsSafe,
  resolvePurchaseGroup,
  round2,
  validatePurchaseDivisions,
} from '../financeMath';

const categories: FinancialCategory[] = [
  { id: 1, name: 'Salário', type: 'receita' },
  { id: 2, name: 'Alimentação', type: 'despesa' },
  { id: 3, name: 'Eletrônicos', type: 'despesa' },
  { id: 4, name: 'Pagamento de Fatura', type: 'despesa' },
  { id: 5, name: 'Transferência', type: 'despesa' },
  { id: 6, name: 'Transferência', type: 'receita' },
];

const makeAccounts = (): FinancialAccount[] => [
  {
    id: 10,
    name: 'Conta Corrente',
    type: 'corrente',
    initial_balance: 2000,
  },
  {
    id: 11,
    name: 'Carteira',
    type: 'dinheiro',
    initial_balance: 300,
  },
  {
    id: 20,
    name: 'Nubank',
    type: 'credito',
    initial_balance: 5000,
    credit_limit: 5000,
    closing_day: 25,
    due_day: 5,
  },
  {
    id: 21,
    name: 'Cartão Dia 31',
    type: 'credito',
    initial_balance: 3000,
    credit_limit: 3000,
    closing_day: 31,
    due_day: 31,
  },
];

function makeInstallmentSeries(params: {
  baseId: number;
  description: string;
  totalAmount: number;
  discountAmount?: number;
  totalInstallments: number;
  purchaseDate: string;
  account: FinancialAccount;
  categoryId?: number;
  splits?: Array<{ name: string; amount: number; status?: 'pago' | 'pendente' }>;
  paidIndices?: number[]; // 1-based installment numbers
}): FinancialTransaction[] {
  const {
    baseId,
    description,
    totalAmount,
    discountAmount = 0,
    totalInstallments,
    purchaseDate,
    account,
    categoryId = 3,
    splits = [],
    paidIndices = [],
  } = params;

  const amounts = distributeInstallmentsCents(totalAmount, totalInstallments);
  const splitSlices = distributeSplitsCents(splits, totalInstallments, undefined, true);
  const grossTotal = round2(totalAmount + discountAmount);

  return amounts.map((amt, idx0) => {
    const num = idx0 + 1;
    const isPaid = paidIndices.includes(num);
    const dueStr =
      account.type === 'credito'
        ? calculateCreditCardInvoiceDates(
            purchaseDate,
            Number(account.closing_day || 1),
            Number(account.due_day || 10),
            idx0
          ).dueDateStr
        : addMonthsPreservingDay(purchaseDate, idx0);

    return {
      id: baseId + idx0,
      description,
      amount: amt,
      gross_amount: idx0 === 0 ? grossTotal : undefined,
      discount_amount: idx0 === 0 ? discountAmount : 0,
      type: 'despesa',
      category_id: categoryId,
      account_id: account.id,
      date: purchaseDate,
      due_date: dueStr,
      status: isPaid ? 'pago' : 'pendente',
      is_installment: totalInstallments > 1,
      installment_number: num,
      total_installments: totalInstallments,
      parent_transaction_id: totalInstallments > 1 ? baseId : null,
      splits: splitSlices[idx0].map((s) => ({
        ...s,
        status: isPaid ? 'pago' : s.status || 'pendente',
      })),
    };
  });
}

test('Cenário 1: Lançamento simples (resolução, desconto e edição)', () => {
  const singleTx: FinancialTransaction = {
    id: 101,
    description: 'Supermercado',
    amount: 450,
    gross_amount: 500,
    discount_amount: 50,
    type: 'despesa',
    category_id: 2,
    account_id: 10,
    date: '2026-04-12',
    due_date: '2026-04-12',
    status: 'pago',
    is_installment: false,
    installment_number: 1,
    total_installments: 1,
    splits: [{ name: 'João', amount: 225, status: 'pago' }],
  };

  const resolved = resolvePurchaseGroup(singleTx, [singleTx]);
  assert.equal(resolved.isInstallmentPurchase, false);
  assert.equal(resolved.totalAmount, 450);
  assert.equal(resolved.grossAmount, 500);
  assert.equal(resolved.discountAmount, 50);
  assert.equal(resolved.purchaseDate, '2026-04-12');
  assert.equal(resolved.consolidatedStatus, 'quitada');
  assert.equal(resolved.splits[0].amount, 225);
});

test('Cenário 2: Compra parcelada inicia pendente (Regra 8) e abre edição sempre com o valor TOTAL original', () => {
  const accounts = makeAccounts();
  const card = accounts[2]; // Nubank
  const txs = makeInstallmentSeries({
    baseId: 200,
    description: 'Notebook',
    totalAmount: 1200,
    totalInstallments: 6,
    purchaseDate: '2026-04-10',
    account: card,
    splits: [
      { name: 'Ana', amount: 720, status: 'pago' }, // deve ser forçado a pendente na criação!
      { name: 'Bruno', amount: 480, status: 'pago' },
    ],
  });

  // Regra 8: toda nova compra parcelada e splits nascem pendentes
  assert.equal(txs.length, 6);
  txs.forEach((t) => {
    assert.equal(t.status, 'pendente');
    t.splits?.forEach((s) => assert.equal(s.status, 'pendente'));
  });

  // Abrindo edição pela 3ª ou 6ª parcela deve reconstruir R$ 1.200,00, 6x, data 2026-04-10 e splits totais
  const fromThird = resolvePurchaseGroup(txs[2], txs);
  const fromSixth = resolvePurchaseGroup(txs[5], txs);

  assert.equal(fromThird.isInstallmentPurchase, true);
  assert.equal(fromThird.totalAmount, 1200);
  assert.equal(fromThird.grossAmount, 1200);
  assert.equal(fromThird.totalInstallments, 6);
  assert.equal(fromThird.purchaseDate, '2026-04-10');
  assert.equal(fromThird.consolidatedStatus, 'pendente');
  assert.equal(fromThird.splits.find((s) => s.name === 'Ana')?.amount, 720);
  assert.equal(fromThird.splits.find((s) => s.name === 'Bruno')?.amount, 480);

  assert.equal(fromSixth.totalAmount, 1200);
  assert.equal(fromSixth.purchaseDate, '2026-04-10');

  // Simulando edição de 1200 -> 1500 em 6x
  const updatedSlices = distributeInstallmentsCents(1500, 6);
  assert.deepEqual(updatedSlices, [250, 250, 250, 250, 250, 250]);
});

test('Cenário 3: Centavos exatos na divisão (R$ 100 / 3) e alteração estrutural de parcelas (6x -> 10x / 4x / 1x)', () => {
  const threeWay = distributeInstallmentsCents(100, 3);
  assert.deepEqual(threeWay, [33.34, 33.33, 33.33]);
  assert.equal(round2(threeWay.reduce((a, b) => a + b, 0)), 100);

  // 1500 em 10x -> 150 cada; 1500 em 4x -> 375 cada; 1500 em 1x -> 1500
  const tenWay = distributeInstallmentsCents(1500, 10);
  assert.equal(tenWay.length, 10);
  assert.equal(round2(tenWay.reduce((a, b) => a + b, 0)), 1500);

  const fourWay = distributeInstallmentsCents(1500, 4);
  assert.deepEqual(fourWay, [375, 375, 375, 375]);

  const singleWay = distributeInstallmentsCents(1500, 1);
  assert.deepEqual(singleWay, [1500]);
});

test('Cenário 4: Preservação de parcelas pagas ao editar compra e alternância individual de parcela', () => {
  const accounts = makeAccounts();
  const card = accounts[2];
  const txs = makeInstallmentSeries({
    baseId: 300,
    description: 'Monitor 4K',
    totalAmount: 1200,
    totalInstallments: 4,
    purchaseDate: '2026-01-10',
    account: card,
    paidIndices: [1, 2], // parcelas 1 e 2 já pagas
  });

  const group = resolvePurchaseGroup(txs[2], txs);
  assert.equal(group.paidCount, 2);
  assert.equal(group.pendingCount, 2);
  assert.equal(group.paidAmount, 600);
  assert.equal(group.pendingAmount, 600);
  assert.equal(group.consolidatedStatus, 'parcial');

  // Redimensionando para 6x mantendo status das parcelas 1 e 2 como pagas
  const newAmounts = distributeInstallmentsCents(1500, 6);
  const rebuilt = newAmounts.map((amt, i) => ({
    installment_number: i + 1,
    amount: amt,
    status: txs[i]?.status === 'pago' ? 'pago' : 'pendente',
  }));
  assert.equal(rebuilt[0].status, 'pago');
  assert.equal(rebuilt[1].status, 'pago');
  assert.equal(rebuilt[2].status, 'pendente');
  assert.equal(rebuilt[5].status, 'pendente');
  assert.equal(round2(rebuilt.reduce((s, r) => s + r.amount, 0)), 1500);
});

test('Cenário 5: Divisão de responsabilidade por pessoa com preservação de splits já pagos', () => {
  const existingPerInstallment = [
    [
      { name: 'Maria', amount: 100, status: 'pago' as const },
      { name: 'Pedro', amount: 100, status: 'pendente' as const },
    ],
    [
      { name: 'Maria', amount: 100, status: 'pendente' as const },
      { name: 'Pedro', amount: 100, status: 'pendente' as const },
    ],
    [
      { name: 'Maria', amount: 100, status: 'pendente' as const },
      { name: 'Pedro', amount: 100, status: 'pendente' as const },
    ],
  ];

  // Edita total da compra de 600 -> 900 (Maria 450, Pedro 450) mantendo 1ª parcela de Maria como paga
  const distributed = distributeSplitsCents(
    [
      { name: 'Maria', amount: 450, status: 'pendente' },
      { name: 'Pedro', amount: 450, status: 'pendente' },
    ],
    3,
    existingPerInstallment,
    false
  );

  assert.equal(distributed[0][0].amount, 150);
  assert.equal(distributed[0][0].status, 'pago'); // preservado!
  assert.equal(distributed[0][1].amount, 150);
  assert.equal(distributed[0][1].status, 'pendente');
  assert.equal(distributed[1][0].status, 'pendente');
});

test('Cenário 6: Ciclo do cartão antes, no dia (entra no próximo ciclo) e após fechamento', () => {
  // Cartão A: fecha dia 25, vence dia 05 do mês seguinte (dueDay <= closingDay)
  const beforeClose = calculateCreditCardInvoiceDates('2026-04-24', 25, 5, 0);
  assert.equal(beforeClose.closingDateStr, '2026-04-25');
  assert.equal(beforeClose.dueDateStr, '2026-05-05');

  // Compra exatamente no dia do fechamento (25/04) entra na PRÓXIMA fatura (fecha 25/05, vence 05/06)
  const onClose = calculateCreditCardInvoiceDates('2026-04-25', 25, 5, 0);
  assert.equal(onClose.closingDateStr, '2026-05-25');
  assert.equal(onClose.dueDateStr, '2026-06-05');

  const afterClose = calculateCreditCardInvoiceDates('2026-04-26', 25, 5, 0);
  assert.equal(afterClose.closingDateStr, '2026-05-25');
  assert.equal(afterClose.dueDateStr, '2026-06-05');

  // Exemplo real: fecha dia 9, vence dia 16 (dueDay > closingDay)
  const day8 = calculateCreditCardInvoiceDates('2026-10-08', 9, 16, 0);
  assert.equal(day8.closingDateStr, '2026-10-09');
  assert.equal(day8.dueDateStr, '2026-10-16');

  const day9 = calculateCreditCardInvoiceDates('2026-10-09', 9, 16, 0);
  assert.equal(day9.closingDateStr, '2026-11-09');
  assert.equal(day9.dueDateStr, '2026-11-16');

  const day10 = calculateCreditCardInvoiceDates('2026-10-10', 9, 16, 0);
  assert.equal(day10.closingDateStr, '2026-11-09');
  assert.equal(day10.dueDateStr, '2026-11-16');

  // Janela da fatura com vencimento em 16/11/2026: de 09/10 até 08/11
  const winNov = getCreditCardInvoiceWindow(2026, 10, 9, 16);
  assert.equal(winNov.startStr, '2026-10-09');
  assert.equal(winNov.endStr, '2026-11-08');
  assert.equal(winNov.dueStr, '2026-11-16');

  // Cartão B: fecha dia 05, vence dia 15 do mesmo mês (dueDay > closingDay)
  const cardBBefore = calculateCreditCardInvoiceDates('2026-04-04', 5, 15, 0);
  assert.equal(cardBBefore.dueDateStr, '2026-04-15');

  const cardBOnClose = calculateCreditCardInvoiceDates('2026-04-05', 5, 15, 0);
  assert.equal(cardBOnClose.dueDateStr, '2026-05-15');

  const cardBAfter = calculateCreditCardInvoiceDates('2026-04-06', 5, 15, 0);
  assert.equal(cardBAfter.dueDateStr, '2026-05-15');

  // Cartão que fecha dia 1 e vence dia 10: compra em 01/10 entra no próximo ciclo (vence 10/11); janela de Out: 01/09..30/09
  const closeDay1 = calculateCreditCardInvoiceDates('2026-10-01', 1, 10, 0);
  assert.equal(closeDay1.closingDateStr, '2026-11-01');
  assert.equal(closeDay1.dueDateStr, '2026-11-10');
  const winClose1 = getCreditCardInvoiceWindow(2026, 10, 1, 10);
  assert.equal(winClose1.startStr, '2026-10-01');
  assert.equal(winClose1.endStr, '2026-10-31');

  // Janela de fatura para vencimento Maio/2026 (month=4) no Cartão A (fecha 25, vence 5)
  const winMay = getCreditCardInvoiceWindow(2026, 4, 25, 5);
  assert.equal(winMay.startStr, '2026-03-25');
  assert.equal(winMay.endStr, '2026-04-24');
  assert.equal(winMay.dueStr, '2026-05-05');
});

test('Cenário 7: Meses de 28, 29 (bissexto), 30 e 31 dias sem drift de dia', () => {
  // Caso A: Cartão fecha 25, vence 31 (dueDay > closingDay): compra 20/01 em 4x
  // Parcela 1: fecha 25/01 -> vence 31/01
  // Parcela 2: fecha 25/02 -> vence 28/02 (2026 não bissexto)
  // Parcela 3: fecha 25/03 -> vence 31/03 (recupera o dia 31 sem drift!)
  // Parcela 4: fecha 25/04 -> vence 30/04
  const a1 = calculateCreditCardInvoiceDates('2026-01-20', 25, 31, 0);
  const a2 = calculateCreditCardInvoiceDates('2026-01-20', 25, 31, 1);
  const a3 = calculateCreditCardInvoiceDates('2026-01-20', 25, 31, 2);
  const a4 = calculateCreditCardInvoiceDates('2026-01-20', 25, 31, 3);

  assert.equal(a1.dueDateStr, '2026-01-31');
  assert.equal(a2.dueDateStr, '2026-02-28');
  assert.equal(a3.dueDateStr, '2026-03-31');
  assert.equal(a4.dueDateStr, '2026-04-30');

  // Caso B: Cartão fecha 31, vence 31 (dueDay <= closingDay -> vence no mês seguinte ao fechamento)
  // Compra em 31/01 (dia >= fechamento 31) -> fecha 28/02 -> vence 31/03
  const b1 = calculateCreditCardInvoiceDates('2026-01-31', 31, 31, 0);
  const b2 = calculateCreditCardInvoiceDates('2026-01-31', 31, 31, 1);
  const b3 = calculateCreditCardInvoiceDates('2026-01-31', 31, 31, 2);
  assert.equal(b1.closingDateStr, '2026-02-28');
  assert.equal(b1.dueDateStr, '2026-03-31');
  assert.equal(b2.dueDateStr, '2026-04-30');
  assert.equal(b3.dueDateStr, '2026-05-31');

  // Compra em 30/01 (antes do fechamento 31) -> fecha 31/01 -> vence 28/02
  const bBefore = calculateCreditCardInvoiceDates('2026-01-30', 31, 31, 0);
  assert.equal(bBefore.closingDateStr, '2026-01-31');
  assert.equal(bBefore.dueDateStr, '2026-02-28');

  // Ano bissexto 2024: fevereiro tem 29 dias
  const leapFeb = calculateCreditCardInvoiceDates('2024-01-20', 25, 31, 1);
  assert.equal(leapFeb.dueDateStr, '2024-02-29');

  // addMonthsPreservingDay também preserva o dia 31 após fevereiro
  assert.equal(addMonthsPreservingDay('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsPreservingDay('2026-01-31', 2), '2026-03-31');
  assert.equal(addMonthsPreservingDay('2024-01-31', 1), '2024-02-29');
});

test('Cenário 8: Virada de ano Dezembro -> Janeiro -> Fevereiro', () => {
  // Compra em 28/12/2026 num cartão que fecha dia 25 e vence dia 05:
  // 28 > 25 => entra no ciclo que fecha em 25/01/2027 e vence em 05/02/2027!
  const decAfterClose = calculateCreditCardInvoiceDates('2026-12-28', 25, 5, 0);
  assert.equal(decAfterClose.closingDateStr, '2027-01-25');
  assert.equal(decAfterClose.dueDateStr, '2027-02-05');
  assert.equal(decAfterClose.dueYear, 2027);
  assert.equal(decAfterClose.dueMonth, 1);

  // Compra em 20/12/2026 fecha em 25/12/2026 -> vence em 05/01/2027
  const decBeforeClose = calculateCreditCardInvoiceDates('2026-12-20', 25, 5, 0);
  assert.equal(decBeforeClose.closingDateStr, '2026-12-25');
  assert.equal(decBeforeClose.dueDateStr, '2027-01-05');
  assert.equal(decBeforeClose.dueYear, 2027);
  assert.equal(decBeforeClose.dueMonth, 0);
});

test('Cenário 9: Recálculo de vencimentos ao alterar dia de fechamento/vencimento do cartão', () => {
  // Compra em 22/04/2026. Antes: fechava 25, vencia 05/05.
  // Usuário altera o cartão para fechar dia 20 e vencer dia 28 (do mesmo mês de fechamento!).
  // Logo 22/04 > 20 -> entra no ciclo de Maio (fecha 20/05 -> vence 28/05).
  const oldDue = calculateCreditCardInvoiceDates('2026-04-22', 25, 5, 0);
  const newDue = calculateCreditCardInvoiceDates('2026-04-22', 20, 28, 0);
  assert.equal(oldDue.dueDateStr, '2026-05-05');
  assert.equal(newDue.dueDateStr, '2026-05-28');
});

test('Cenário 10: Consistência Dashboard x Extrato x Cartão x Limite x Categorias', () => {
  const accounts = makeAccounts();
  const nubank = accounts[2]; // Limite 5000, fecha 25, vence 5

  // Compra parcelada em 3x de R$ 300 (total R$ 900) feita em 10/04/2026:
  // Parcela 1 -> vence 05/05/2026 (Maio)
  // Parcela 2 -> vence 05/06/2026 (Junho)
  // Parcela 3 -> vence 05/07/2026 (Julho)
  const ccInstallments = makeInstallmentSeries({
    baseId: 500,
    description: 'Cadeira Ergonômica',
    totalAmount: 900,
    totalInstallments: 3,
    purchaseDate: '2026-04-10',
    account: nubank,
    categoryId: 3,
    splits: [{ name: 'Lucas', amount: 450 }],
  });

  const liquidTransactions: FinancialTransaction[] = [
    {
      id: 1,
      description: 'Salário Maio',
      amount: 4000,
      type: 'receita',
      category_id: 1,
      account_id: 10,
      date: '2026-05-02',
      status: 'pago',
    },
    {
      id: 2,
      description: 'Mercado Maio',
      amount: 600,
      type: 'despesa',
      category_id: 2,
      account_id: 10,
      date: '2026-05-08',
      status: 'pago',
    },
    {
      id: 3,
      description: 'Internet Pendente',
      amount: 150,
      type: 'despesa',
      category_id: 2,
      account_id: 11,
      date: '2026-05-15',
      status: 'pendente',
    },
  ];

  const allTx = [...liquidTransactions, ...ccInstallments];

  // Dashboard de Maio/2026 (month = 4)
  const dashMay = computeFinancialDashboard({
    transactions: allTx,
    accounts,
    categories,
    month: 4,
    year: 2026,
  });

  // Receita: 4000
  assert.equal(dashMay.month_income, 4000);
  // Despesas de competência de Maio: Mercado (600) + Internet (150) + Parcela 1/3 do cartão (300) = 1050
  assert.equal(dashMay.month_expense, 1050);
  assert.equal(dashMay.month_expense_paid, 600);
  assert.equal(dashMay.month_expense_pending, 450);

  // Soma das categorias deve bater EXATAMENTE com month_expense!
  const catSum = round2(dashMay.expenses_by_category.reduce((s, c) => s + c.value, 0));
  assert.equal(catSum, dashMay.month_expense);

  // Saldo realizado em caixa: Inicial líquido (2000 + 300 = 2300) + 4000 - 600 = 5700
  assert.equal(dashMay.cash_balance, 5700);
  // Saldo previsto: 5700 - Internet Pendente (150) - Fatura Pendente (300) = 5250
  assert.equal(dashMay.total_balance, 5250);

  // Limite do Nubank: todas as 3 parcelas estão pendentes -> usado = 900, disponível = 4100
  const nubankSummary = dashMay.accounts_summary.find((a) => a.id === 20)!;
  assert.equal(nubankSummary.credit_limit, 5000);
  assert.equal(nubankSummary.credit_used, 900);
  assert.equal(nubankSummary.credit_available, 4100);
  assert.equal(nubankSummary.invoice_total, 300);
  assert.equal(nubankSummary.invoice_pending, 300);

  // Extrato de Maio usando doesTransactionBelongToCompetence deve selecionar exatamente as mesmas 4 transações de Maio
  const mayCompetenceTxs = allTx.filter((t) => {
    const acc = accounts.find((a) => a.id === t.account_id);
    return doesTransactionBelongToCompetence(t, acc, 2026, 4);
  });
  assert.equal(mayCompetenceTxs.length, 4); // 3 líquidas + 1ª parcela cartão
  assert.equal(dashMay.responsibility_details[0].name, 'Lucas');
  assert.equal(dashMay.responsibility_details[0].pending, 150); // 450 / 3
});

test('Cenário 11: Quitação de fatura e Transferência entre contas sem duplicação ou inflação de DRE', () => {
  const accounts = makeAccounts();
  const nubank = accounts[2];

  // Compra no cartão no ciclo de Maio (vence 05/05) já quitada pelo pagamento da fatura
  const cardItem: FinancialTransaction = {
    id: 700,
    description: 'Assinatura Software',
    amount: 200,
    type: 'despesa',
    category_id: 3,
    account_id: nubank.id,
    date: '2026-04-20',
    due_date: '2026-05-05',
    status: 'pago',
  };

  // Lançamento bancário de quitação da fatura (saiu R$ 200 da Conta Corrente)
  const invoicePayment: FinancialTransaction = {
    id: 701,
    description: 'Pagamento Fatura Nubank',
    amount: 200,
    type: 'despesa',
    category_id: 4, // "Pagamento de Fatura"
    account_id: 10,
    date: '2026-05-05',
    status: 'pago',
  };

  // Transferência entre contas: R$ 500 da Conta Corrente -> Carteira
  const transferOut: FinancialTransaction = {
    id: 702,
    description: 'Transferência para Carteira',
    amount: 500,
    type: 'despesa',
    category_id: 5,
    account_id: 10,
    date: '2026-05-10',
    status: 'pago',
    is_transfer: true,
  };
  const transferIn: FinancialTransaction = {
    id: 703,
    description: 'Transferência de Conta Corrente',
    amount: 500,
    type: 'receita',
    category_id: 6,
    account_id: 11,
    date: '2026-05-10',
    status: 'pago',
    is_transfer: true,
  };

  assert.equal(isInvoicePaymentTransaction(invoicePayment, 'Pagamento de Fatura'), true);
  assert.equal(isTransferTransaction(transferOut, 'Transferência'), true);
  assert.equal(isTransferTransaction(transferIn, 'Transferência'), true);

  const dash = computeFinancialDashboard({
    transactions: [cardItem, invoicePayment, transferOut, transferIn],
    accounts,
    categories,
    month: 4,
    year: 2026,
  });

  // Transferência NÃO infla receita (0) nem despesa (apenas 200 da compra real no cartão, sem contar os 200 do Pagamento de Fatura em dobro!)
  assert.equal(dash.month_income, 0);
  assert.equal(dash.month_expense, 200);
  assert.equal(dash.month_invoice_payments, 200);

  // Categorias só mostram Eletrônicos = 200 (nem Pagamento de Fatura nem Transferência!)
  assert.deepEqual(dash.expenses_by_category, [{ category_id: 3, name: 'Eletrônicos', value: 200 }]);

  // Caixa líquido: Conta Corrente = 2000 - 200 - 500 = 1300; Carteira = 300 + 500 = 800; Total = 2100
  const cc = dash.accounts_summary.find((a) => a.id === 10)!;
  const wallet = dash.accounts_summary.find((a) => a.id === 11)!;
  assert.equal(cc.balance, 1300);
  assert.equal(wallet.balance, 800);
  assert.equal(dash.cash_balance, 2100);
});

test('Cenário 12: Compatibilidade retroativa com registros legados sem novos campos', () => {
  const legacyCard: FinancialAccount = {
    id: 99,
    name: 'Cartão Legado',
    type: 'credito',
    initial_balance: 2500, // credit_limit ausente -> fallback para initial_balance
    closing_day: 10,
    due_day: 20,
  };
  assert.equal(getAccountCreditLimit(legacyCard), 2500);

  // Transações antigas sem gross_amount, discount_amount, due_date ou com parent_transaction_id = null na 1ª parcela
  const legacyTx1: FinancialTransaction = {
    id: 900,
    description: 'Compra Antiga',
    amount: 100,
    type: 'despesa',
    category_id: 3,
    account_id: 99,
    date: '2026-04-15', // após fechamento dia 10 -> deve ir para 20/05
    status: 'pago',
    is_installment: true,
    installment_number: 1,
    total_installments: 2,
    parent_transaction_id: null,
  };
  const legacyTx2: FinancialTransaction = {
    id: 901,
    description: 'Compra Antiga',
    amount: 100,
    type: 'despesa',
    category_id: 3,
    account_id: 99,
    date: '2026-04-15',
    status: 'pendente',
    is_installment: true,
    installment_number: 2,
    total_installments: 2,
    parent_transaction_id: 900,
  };

  // Competência cai corretamente no vencimento calculado quando due_date é nulo
  const comp1 = getTransactionCompetence(legacyTx1, legacyCard);
  const comp2 = getTransactionCompetence(legacyTx2, legacyCard);
  assert.deepEqual(comp1, { year: 2026, month: 4 }); // Maio
  assert.deepEqual(comp2, { year: 2026, month: 5 }); // Junho

  // Resolução pela 2ª parcela reconstrói total legado (200) e detecta status parcial
  const resolved = resolvePurchaseGroup(legacyTx2, [legacyTx1, legacyTx2]);
  assert.equal(resolved.totalAmount, 200);
  assert.equal(resolved.grossAmount, 200);
  assert.equal(resolved.discountAmount, 0);
  assert.equal(resolved.consolidatedStatus, 'parcial');
  assert.equal(resolved.paidCount, 1);
  assert.equal(resolved.pendingCount, 1);
});

test('Cenário 13: Divisão livre de valores e abatimento individual por responsável em conta e cartão', () => {
  const accounts = makeAccounts();
  const nubank = accounts[2]; // limite 5000

  // Compra líquida de R$ 1.000 dividida 700 / 300 com João já pago e Maria pendente
  const liquidSplitTx: FinancialTransaction = {
    id: 1001,
    description: 'Aluguel Compartilhado',
    amount: 1000,
    type: 'despesa',
    category_id: 2,
    account_id: 10, // Conta Corrente (inicial 2000)
    date: '2026-05-10',
    due_date: '2026-05-10',
    status: 'pendente', // ainda falta a parte da Maria!
    splits: [
      { name: 'João', amount: 700, status: 'pago' },
      { name: 'Maria', amount: 300, status: 'pendente' },
    ],
  };

  const liquidPart = getTransactionPaidAndPending(liquidSplitTx);
  assert.equal(liquidPart.paid, 700);
  assert.equal(liquidPart.pending, 300);
  assert.equal(liquidPart.isPartiallyPaid, true);

  // Compra no cartão de R$ 1.000 dividida 500 / 500 com João já pago e Maria pendente
  const cardSplitTx: FinancialTransaction = {
    id: 1002,
    description: 'Passagem Aérea',
    amount: 1000,
    type: 'despesa',
    category_id: 3,
    account_id: nubank.id,
    date: '2026-04-20',
    due_date: '2026-05-05',
    status: 'pendente',
    splits: [
      { name: 'João', amount: 500, status: 'pago' },
      { name: 'Maria', amount: 500, status: 'pendente' },
    ],
  };

  const cardPart = getTransactionPaidAndPending(cardSplitTx);
  assert.equal(cardPart.paid, 500);
  assert.equal(cardPart.pending, 500);
  assert.equal(cardPart.isPartiallyPaid, true);

  const dash = computeFinancialDashboard({
    transactions: [liquidSplitTx, cardSplitTx],
    accounts,
    categories,
    month: 4,
    year: 2026,
  });

  // Despesa total do mês = 2000; pago = 700 + 500 = 1200; pendente = 300 + 500 = 800
  assert.equal(dash.month_expense, 2000);
  assert.equal(dash.month_expense_paid, 1200);
  assert.equal(dash.month_expense_pending, 800);

  // Conta Corrente abate apenas os 700 já pagos (2000 - 700 = 1300)
  const ccSummary = dash.accounts_summary.find((a) => a.id === 10)!;
  assert.equal(ccSummary.balance, 1300);

  // Cartão abate os 500 pagos de João: fatura e limite pendentes = 500
  const cardSummary = dash.accounts_summary.find((a) => a.id === nubank.id)!;
  assert.equal(cardSummary.invoice_total, 1000);
  assert.equal(cardSummary.invoice_paid, 500);
  assert.equal(cardSummary.invoice_pending, 500);
  assert.equal(cardSummary.credit_used, 500);
  assert.equal(cardSummary.credit_available, 4500);

  // Responsáveis: João quitado (1200 pago, 0 pendente), Maria pendente (0 pago, 800 pendente)
  const joao = dash.responsibility_details.find((r) => r.name === 'João')!;
  const maria = dash.responsibility_details.find((r) => r.name === 'Maria')!;
  assert.equal(joao.paid, 1200);
  assert.equal(joao.pending, 0);
  assert.equal(maria.paid, 0);
  assert.equal(maria.pending, 800);
});

test('Cenário 14: Status consolidado da compra (Pendente -> Parcial -> Quitada) e competência líquida com data original preservada', () => {
  const accounts = makeAccounts();
  const cc = accounts[0]; // Conta Corrente

  const liquidInstallments = makeInstallmentSeries({
    baseId: 1100,
    description: 'Curso Anual',
    totalAmount: 1200,
    totalInstallments: 4,
    purchaseDate: '2026-01-15',
    account: cc,
  });

  // Todas as parcelas preservam a data original da compra (2026-01-15), mas cada due_date avança mensalmente
  assert.deepEqual(
    liquidInstallments.map((t) => ({ date: t.date, due_date: t.due_date })),
    [
      { date: '2026-01-15', due_date: '2026-01-15' },
      { date: '2026-01-15', due_date: '2026-02-15' },
      { date: '2026-01-15', due_date: '2026-03-15' },
      { date: '2026-01-15', due_date: '2026-04-15' },
    ]
  );

  // Competência mensal de cada parcela líquida cai no mês do seu due_date
  assert.deepEqual(getTransactionCompetence(liquidInstallments[0], cc), { year: 2026, month: 0 });
  assert.deepEqual(getTransactionCompetence(liquidInstallments[1], cc), { year: 2026, month: 1 });
  assert.deepEqual(getTransactionCompetence(liquidInstallments[2], cc), { year: 2026, month: 2 });
  assert.deepEqual(getTransactionCompetence(liquidInstallments[3], cc), { year: 2026, month: 3 });

  // Status inicial: pendente
  let map = buildPurchaseGroupSummaryMap(liquidInstallments);
  assert.equal(map.get(1100)?.consolidatedStatus, 'pendente');

  // Pagando 1 parcela: consolidado = parcial (1/4), sem quitar as demais
  liquidInstallments[0].status = 'pago';
  map = buildPurchaseGroupSummaryMap(liquidInstallments);
  assert.equal(map.get(1100)?.consolidatedStatus, 'parcial');
  assert.equal(map.get(1103)?.consolidatedStatus, 'parcial');
  assert.equal(map.get(1103)?.paidCount, 1);
  assert.equal(map.get(1103)?.pendingCount, 3);

  // Pagando todas as 4 parcelas: consolidado = quitada
  liquidInstallments.forEach((t) => {
    t.status = 'pago';
  });
  map = buildPurchaseGroupSummaryMap(liquidInstallments);
  assert.equal(map.get(1100)?.consolidatedStatus, 'quitada');
  assert.equal(map.get(1103)?.consolidatedStatus, 'quitada');
});

test('Cenário 15: Cartão de crédito configurado para vencer na data da compra', () => {
  const cardDueOnPurchase: FinancialAccount = {
    id: 30,
    name: 'Cartão Direto',
    type: 'credito',
    initial_balance: 2000,
    credit_limit: 2000,
    closing_day: null,
    due_day: null,
    due_on_purchase: true,
  };
  const legacyCardNullDays: FinancialAccount = {
    id: 31,
    name: 'Cartão Sem Dia Fixo',
    type: 'credito',
    initial_balance: 1000,
    credit_limit: 1000,
    closing_day: null,
    due_day: null,
  };
  const regularCard: FinancialAccount = {
    id: 32,
    name: 'Cartão Tradicional',
    type: 'credito',
    initial_balance: 1000,
    credit_limit: 1000,
    closing_day: 25,
    due_day: 5,
  };

  assert.equal(isCardDueOnPurchaseDate(cardDueOnPurchase), true);
  assert.equal(isCardDueOnPurchaseDate(legacyCardNullDays), true);
  assert.equal(isCardDueOnPurchaseDate(regularCard), false);

  // Compra única em 29/11/2026 sem due_date explícito deve cair na competência de Nov/2026 (month=10)
  const singleTx: FinancialTransaction = {
    id: 1200,
    description: 'Farmácia',
    amount: 180,
    type: 'despesa',
    category_id: 2,
    account_id: 30,
    date: '2026-11-29',
    due_date: '2026-11-29',
    status: 'pendente',
  };
  assert.deepEqual(getTransactionCompetence(singleTx, cardDueOnPurchase), { year: 2026, month: 10 });

  // Compra parcelada em 2x em 29/11/2026 sem due_date cai em Nov/2026 e Dez/2026
  const inst1: FinancialTransaction = {
    id: 1201,
    description: 'Tênis',
    amount: 250,
    type: 'despesa',
    category_id: 3,
    account_id: 30,
    date: '2026-11-29',
    status: 'pendente',
    is_installment: true,
    installment_number: 1,
    total_installments: 2,
    parent_transaction_id: null,
  };
  const inst2: FinancialTransaction = {
    ...inst1,
    id: 1202,
    installment_number: 2,
    parent_transaction_id: 1201,
  };

  assert.deepEqual(getTransactionCompetence(inst1, cardDueOnPurchase), { year: 2026, month: 10 });
  assert.deepEqual(getTransactionCompetence(inst2, cardDueOnPurchase), { year: 2026, month: 11 });

  const dashNov = computeFinancialDashboard({
    transactions: [singleTx, inst1, inst2],
    accounts: [cardDueOnPurchase],
    categories,
    month: 10,
    year: 2026,
  });

  const accSum = dashNov.accounts_summary.find((a) => a.id === 30)!;
  assert.equal(accSum.due_on_purchase, true);
  assert.equal(accSum.invoice_due_date, null);
  assert.equal(accSum.invoice_total, 430); // 180 + 250 (1ª parcela)
  assert.equal(accSum.credit_used, 680); // 180 + 250 + 250
  assert.equal(accSum.credit_available, 1320);
});

// Helper to materialize a composite purchase (parent + child payment/installment rows)
function buildCompositePurchaseFixture(params: {
  parentId: number;
  description: string;
  netAmount: number;
  purchaseDate: string;
  categoryId: number;
  accounts: FinancialAccount[];
  responsibles: Array<{ name: string; amount: number; percentage?: number; allocation_mode?: 'value' | 'percent'; status?: 'pago' | 'pendente' }>;
  responsibleMode?: 'value' | 'percent';
  parts: Array<{
    part_id: string;
    payment_method: 'pix' | 'dinheiro' | 'debito' | 'credito' | 'boleto';
    account_id: number;
    amount: number;
    installments: number;
    status?: 'pago' | 'pendente';
  }>;
  allocations?: FinancialPurchaseAllocation[];
}): FinancialTransaction[] {
  const accMap = new Map(params.accounts.map((a) => [a.id, a]));
  const effectiveAllocations =
    params.allocations && params.allocations.length > 0
      ? params.allocations
      : params.responsibles.length > 0
      ? distributeAllocationsMatrixCents(params.responsibles, params.parts)
      : [];

  const parentSplits = attachCompositeMetaToSplits(
    params.responsibles.map((r) => ({
      name: r.name,
      amount: r.amount,
      ...(r.percentage != null ? { percentage: r.percentage } : {}),
      ...(r.allocation_mode ? { allocation_mode: r.allocation_mode } : {}),
      status: r.status || 'pendente',
    })),
    {
      gross_amount: params.netAmount,
      discount_amount: 0,
      responsible_mode: params.responsibleMode || 'value',
      payment_parts: params.parts,
      allocations: effectiveAllocations,
    }
  );

  const allPartsPaid = params.parts.every((p) => p.status === 'pago');
  const parent: FinancialTransaction = {
    id: params.parentId,
    description: params.description,
    amount: params.netAmount,
    gross_amount: params.netAmount,
    discount_amount: 0,
    type: 'despesa',
    category_id: params.categoryId,
    account_id: null,
    date: params.purchaseDate,
    due_date: params.purchaseDate,
    status: allPartsPaid ? 'pago' : 'pendente',
    is_installment: false,
    installment_number: 1,
    total_installments: 1,
    parent_transaction_id: null,
    splits: parentSplits as any,
    responsavel_pagamento: COMPOSITE_PARENT_MARKER,
    is_composite_parent: true,
    payment_method: 'multi',
    purchase_group_id: `COMP-${params.parentId}`,
  };

  let nextId = params.parentId + 1;
  const children: FinancialTransaction[] = [];
  for (const part of params.parts) {
    const acc = accMap.get(part.account_id);
    const instCount = Math.max(1, part.installments);
    const amounts = distributeInstallmentsCents(part.amount, instCount);
    const dueOnPurchase = isCardDueOnPurchaseDate(acc);
    const isCard = acc?.type === 'credito' && !dueOnPurchase && acc.closing_day && acc.due_day;
    const childStatus: 'pago' | 'pendente' =
      acc?.type === 'credito' || instCount > 1 ? 'pendente' : (part.status || 'pendente');

    const partAllocs = effectiveAllocations
      .filter((a) => a.part_id === part.part_id && Number(a.amount || 0) > 0)
      .map((a) => ({
        name: a.responsible_name,
        amount: round2(Number(a.amount || 0)),
        status: childStatus,
      }));
    const partSplitSlices =
      partAllocs.length > 0 ? distributeSplitsCents(partAllocs, instCount, undefined, false) : [];

    for (let idx = 0; idx < instCount; idx++) {
      let due = params.purchaseDate;
      if (dueOnPurchase) {
        due = addMonthsPreservingDay(params.purchaseDate, idx);
      } else if (isCard) {
        due = calculateCreditCardInvoiceDates(
          params.purchaseDate,
          Number(acc!.closing_day),
          Number(acc!.due_day),
          idx
        ).dueDateStr;
      } else if (instCount > 1) {
        due = addMonthsPreservingDay(params.purchaseDate, idx);
      }

      children.push({
        id: nextId++,
        description: params.description,
        amount: amounts[idx],
        gross_amount: null,
        discount_amount: 0,
        type: 'despesa',
        category_id: params.categoryId,
        account_id: part.account_id,
        date: params.purchaseDate,
        due_date: due,
        status: childStatus,
        is_installment: instCount > 1,
        installment_number: idx + 1,
        total_installments: instCount,
        parent_transaction_id: params.parentId,
        splits: partSplitSlices[idx] || [],
        responsavel_pagamento: `${COMPOSITE_PART_PREFIX}${part.part_id}`,
        is_composite_parent: false,
        payment_method: part.payment_method,
        purchase_group_id: `COMP-${params.parentId}`,
        payment_part_id: part.part_id,
      });
    }
  }

  return [parent, ...children];
}

test('Cenário 16 (Divisão 1-3): Validação rígida de responsáveis (igual, desigual, porcentagem com dízima, bloqueios)', () => {
  // 1. Divisão igual R$ 1.000 entre João e Maria
  const okEqual = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles: [
      { name: 'João', amount: 500, status: 'pendente' },
      { name: 'Maria', amount: 500, status: 'pendente' },
    ],
    paymentParts: [{ payment_method: 'pix', account_id: 10, amount: 1000, installments: 1 }],
    requirePayments: true,
  });
  assert.equal(okEqual.valid, true);
  assert.equal(okEqual.responsiblesRemaining, 0);

  // 2. Soma divergente, valor negativo e valor > total devem ser bloqueados
  const failMismatch = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles: [
      { name: 'João', amount: 700, status: 'pendente' },
      { name: 'Maria', amount: 250, status: 'pendente' },
    ],
  });
  assert.equal(failMismatch.valid, false);
  assert.equal(failMismatch.responsiblesRemaining, 50);

  const failNegative = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles: [{ name: 'João', amount: -50, status: 'pendente' }],
  });
  assert.equal(failNegative.valid, false);

  const failExceeds = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles: [{ name: 'João', amount: 1200, status: 'pendente' }],
  });
  assert.equal(failExceeds.valid, false);

  // 3. Divisão percentual (33.33 / 33.33 / 33.34 sobre R$ 100,00 -> soma exatamente R$ 100,00)
  const pctAmts = distributeByPercentagesCents(100, [33.33, 33.33, 33.34]);
  assert.equal(round2(pctAmts.reduce((a, b) => a + b, 0)), 100);
  const okPct = validatePurchaseDivisions({
    netAmount: 100,
    responsibles: [
      { name: 'Ana', amount: pctAmts[0], percentage: 33.33, allocation_mode: 'percent', status: 'pendente' },
      { name: 'Bruno', amount: pctAmts[1], percentage: 33.33, allocation_mode: 'percent', status: 'pendente' },
      { name: 'Carla', amount: pctAmts[2], percentage: 33.34, allocation_mode: 'percent', status: 'pendente' },
    ],
  });
  assert.equal(okPct.valid, true);
});

test('Cenário 17 (Divisão 4-7): Múltiplas formas de pagamento (PIX + Cartão, Cartão A + Cartão B, PIX+Dinheiro+Cartão, bloqueio)', () => {
  // Bloqueio quando pagamento != total líquido
  const payMismatch = validatePurchaseDivisions({
    netAmount: 1000,
    paymentParts: [
      { payment_method: 'pix', account_id: 10, amount: 400, installments: 1 },
      { payment_method: 'credito', account_id: 20, amount: 500, installments: 1 },
    ],
    requirePayments: true,
  });
  assert.equal(payMismatch.valid, false);
  assert.equal(payMismatch.paymentsRemaining, 100);

  // Validação válida PIX (R$ 400) + Dinheiro (R$ 200) + Cartão (R$ 400) = R$ 1.000
  const okTriple = validatePurchaseDivisions({
    netAmount: 1000,
    paymentParts: [
      { payment_method: 'pix', account_id: 10, amount: 400, installments: 1, status: 'pago' },
      { payment_method: 'dinheiro', account_id: 11, amount: 200, installments: 1, status: 'pago' },
      { payment_method: 'credito', account_id: 20, amount: 400, installments: 2, status: 'pendente' },
    ],
    requirePayments: true,
  });
  assert.equal(okTriple.valid, true);
  assert.equal(okTriple.paymentsRemaining, 0);
});

test('Cenário 18 (Divisão 8-10, 14-15): Compra completa (3 responsáveis + PIX + 2 Cartões 2x e 4x) sem duplicidade no Dashboard e saldos exatos', () => {
  const accounts: FinancialAccount[] = [
    ...makeAccounts(),
    {
      id: 22,
      name: 'Inter Black',
      type: 'credito',
      initial_balance: 3000,
      credit_limit: 3000,
      closing_day: 25,
      due_day: 5,
    },
  ];

  // Compra em 10/04/2026 de R$ 1.500:
  // Responsáveis: Ana (500), Bruno (500), Carla (500)
  // Pagamentos:
  //   - PIX Conta Corrente: R$ 300 (pago em Abril/2026)
  //   - Nubank: R$ 400 em 2x (venc. 05/05/2026 e 05/06/2026 -> Maio e Junho)
  //   - Inter Black: R$ 800 em 4x (venc. 05/05, 05/06, 05/07, 05/08 -> Maio..Agosto)
  const txs = buildCompositePurchaseFixture({
    parentId: 5000,
    description: 'Equipamento Cozinha',
    netAmount: 1500,
    purchaseDate: '2026-04-10',
    categoryId: 3,
    accounts,
    responsibles: [
      { name: 'Ana', amount: 500, status: 'pendente' },
      { name: 'Bruno', amount: 500, status: 'pendente' },
      { name: 'Carla', amount: 500, status: 'pendente' },
    ],
    parts: [
      { part_id: 'part_1', payment_method: 'pix', account_id: 10, amount: 300, installments: 1, status: 'pago' },
      { part_id: 'part_2', payment_method: 'credito', account_id: 20, amount: 400, installments: 2, status: 'pendente' },
      { part_id: 'part_3', payment_method: 'credito', account_id: 22, amount: 800, installments: 4, status: 'pendente' },
    ],
  });

  // 1 parent + 1 PIX + 2 Nubank + 4 Inter = 8 rows
  assert.equal(txs.length, 8);
  assert.equal(isCompositeParentTransaction(txs[0]), true);
  assert.equal(txs.slice(1).every((c) => isCompositeChildTransaction(c)), true);

  // Meta preservado mesmo se parseSplitsSafe ignorar __meta
  assert.equal(parseSplitsSafe(txs[0].splits).length, 3);
  assert.equal(extractCompositePurchaseMeta(txs[0])?.payment_parts?.length, 3);

  // Reconstrução do grupo a partir de QUALQUER filho ou do pai retorna o total real R$ 1.500 e 3 formas de pagamento
  const groupFromChild = resolvePurchaseGroup(txs[4], txs);
  assert.equal(groupFromChild.isCompositePurchase, true);
  assert.equal(groupFromChild.parentId, 5000);
  assert.equal(groupFromChild.totalAmount, 1500);
  assert.equal(groupFromChild.paymentParts.length, 3);
  assert.equal(groupFromChild.splits.length, 3);
  assert.equal(groupFromChild.consolidatedStatus, 'parcial'); // PIX já pago, parcelas cartão pendentes

  // Dashboard em Abril/2026 (month=3):
  // - Apenas o PIX de R$ 300 impacta saldo líquido da Conta Corrente (2000 -> 1700) e despesa de Abril = 300!
  // - Cartões NÃO reduzem saldo em conta corrente (Scenario 15) e NÃO duplicam com o pai!
  const dashApr = computeFinancialDashboard({
    transactions: txs,
    accounts,
    categories,
    month: 3, // Abril
    year: 2026,
  });
  assert.equal(dashApr.month_expense, 300);
  assert.equal(dashApr.month_expense_paid, 300);
  assert.equal(dashApr.month_liquid_expense, 300);
  assert.equal(dashApr.cash_balance, 2000); // CC(1700) + Carteira(300)
  const ccApr = dashApr.accounts_summary.find((a) => a.id === 10)!;
  assert.equal(ccApr.balance, 1700);
  // Limite comprometido integral em ambos os cartões: Nubank 400 (5000->4600) e Inter 800 (3000->2200)
  const nubankApr = dashApr.accounts_summary.find((a) => a.id === 20)!;
  const interApr = dashApr.accounts_summary.find((a) => a.id === 22)!;
  assert.equal(nubankApr.credit_used, 400);
  assert.equal(nubankApr.credit_available, 4600);
  assert.equal(interApr.credit_used, 800);
  assert.equal(interApr.credit_available, 2200);
  // Responsáveis computados 1x no mês da compra (sem multiplicar por cada filho!)
  assert.equal(dashApr.responsibility_details.length, 3);
  assert.equal(dashApr.responsibility_details.reduce((s, r) => s + r.total, 0), 1500);

  // Dashboard em Maio/2026 (month=4):
  // - Nubank recebe R$ 200 (1/2), Inter recebe R$ 200 (1/4) -> total despesa Maio = R$ 400, zero duplicação!
  // - Saldo em conta corrente permanece 1700 (cartões ainda não foram pagos)!
  const dashMay = computeFinancialDashboard({
    transactions: txs,
    accounts,
    categories,
    month: 4, // Maio
    year: 2026,
  });
  assert.equal(dashMay.month_expense, 400);
  assert.equal(dashMay.credit_card_total, 400);
  assert.equal(dashMay.credit_card_pending, 400);
  assert.equal(dashMay.accounts_summary.find((a) => a.id === 10)!.balance, 1700);
  assert.equal(dashMay.expenses_by_category.find((c) => c.category_id === 3)?.value, 400);
});

test('Cenário 19: Marcar responsável como reembolsado em compra composta NÃO quita fatura do cartão pendente', () => {
  const accounts = makeAccounts();
  const txs = buildCompositePurchaseFixture({
    parentId: 6000,
    description: 'Compra Equipe',
    netAmount: 600,
    purchaseDate: '2026-04-10',
    categoryId: 2,
    accounts,
    responsibles: [
      { name: 'João', amount: 300, status: 'pago' },
      { name: 'Maria', amount: 300, status: 'pendente' },
    ],
    parts: [
      { part_id: 'part_1', payment_method: 'pix', account_id: 10, amount: 200, installments: 1, status: 'pago' },
      { part_id: 'part_2', payment_method: 'credito', account_id: 20, amount: 400, installments: 1, status: 'pendente' },
    ],
  });

  // Mesmo com João já tendo reembolsado sua parte, o lançamento no cartão Nubank continua pendente em Maio!
  const dashMay = computeFinancialDashboard({
    transactions: txs,
    accounts,
    categories,
    month: 4,
    year: 2026,
  });
  const nubankMay = dashMay.accounts_summary.find((a) => a.id === 20)!;
  assert.equal(nubankMay.invoice_total, 400);
  assert.equal(nubankMay.invoice_pending, 400);
  assert.equal(nubankMay.invoice_paid, 0);

  // Em Abril, João consta como pago (300) e Maria como pendente (300)
  const dashApr = computeFinancialDashboard({
    transactions: txs,
    accounts,
    categories,
    month: 3,
    year: 2026,
  });
  const joao = dashApr.responsibility_details.find((r) => r.name === 'João')!;
  const maria = dashApr.responsibility_details.find((r) => r.name === 'Maria')!;
  assert.equal(joao.paid, 300);
  assert.equal(joao.pending, 0);
  assert.equal(maria.paid, 0);
  assert.equal(maria.pending, 300);
});

test('Cenário 20 (Matriz Cruzada 1, 6-8): 3 responsáveis x 2 cartões (Lara 300/100, Elaine 200/100, João 100/200), faturas e relatórios sem duplicação', () => {
  const accounts: FinancialAccount[] = [
    ...makeAccounts(),
    {
      id: 22,
      name: 'Cartão 2',
      type: 'credito',
      initial_balance: 3000,
      credit_limit: 3000,
      closing_day: 25,
      due_day: 5,
    },
  ];

  const responsibles = [
    { name: 'Lara', amount: 400, status: 'pendente' as const },
    { name: 'Elaine', amount: 300, status: 'pendente' as const },
    { name: 'João', amount: 300, status: 'pendente' as const },
  ];
  const parts = [
    { part_id: 'part_1', payment_method: 'credito' as const, account_id: 20, amount: 600, installments: 1, status: 'pendente' as const },
    { part_id: 'part_2', payment_method: 'credito' as const, account_id: 22, amount: 400, installments: 1, status: 'pendente' as const },
  ];
  const allocations: FinancialPurchaseAllocation[] = [
    { responsible_name: 'Lara', part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 300 },
    { responsible_name: 'Lara', part_id: 'part_2', payment_method: 'credito', account_id: 22, amount: 100 },
    { responsible_name: 'Elaine', part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 200 },
    { responsible_name: 'Elaine', part_id: 'part_2', payment_method: 'credito', account_id: 22, amount: 100 },
    { responsible_name: 'João', part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 100 },
    { responsible_name: 'João', part_id: 'part_2', payment_method: 'credito', account_id: 22, amount: 200 },
  ];

  // Validação positiva das 3 condições independentes
  const okCheck = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles,
    paymentParts: parts,
    allocations,
    requirePayments: true,
    requireAllocations: true,
  });
  assert.equal(okCheck.valid, true);
  assert.equal(okCheck.allocationsSum, 1000);
  assert.equal(okCheck.allocationsRemaining, 0);

  // Bloqueio por divergência em linha da matriz (Lara soma 350 != 400, total matriz 950 != 1000)
  const badRow = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles,
    paymentParts: parts,
    allocations: allocations.map((a, idx) => (idx === 0 ? { ...a, amount: 250 } : a)),
    requirePayments: true,
    requireAllocations: true,
  });
  assert.equal(badRow.valid, false);
  assert.ok(badRow.rowErrors['lara']);
  assert.ok(badRow.colErrors['part_1']);

  // Bloqueio mesmo quando total da matriz = 1000, mas linha/coluna não fecha (troca entre Elaine e João nos cartões)
  const badCross = validatePurchaseDivisions({
    netAmount: 1000,
    responsibles,
    paymentParts: parts,
    allocations: [
      { responsible_name: 'Lara', part_id: 'part_1', account_id: 20, amount: 300 },
      { responsible_name: 'Lara', part_id: 'part_2', account_id: 22, amount: 100 },
      { responsible_name: 'Elaine', part_id: 'part_1', account_id: 20, amount: 100 }, // soma Elaine=200 (meta 300!)
      { responsible_name: 'Elaine', part_id: 'part_2', account_id: 22, amount: 100 },
      { responsible_name: 'João', part_id: 'part_1', account_id: 20, amount: 200 },   // soma João=400 (meta 300!)
      { responsible_name: 'João', part_id: 'part_2', account_id: 22, amount: 200 },
    ],
    requirePayments: true,
    requireAllocations: true,
  });
  assert.equal(badCross.valid, false);
  assert.equal(badCross.allocationsSum, 1000);
  assert.ok(badCross.rowErrors['elaine']);
  assert.ok(badCross.rowErrors['joão']);

  const txs = buildCompositePurchaseFixture({
    parentId: 9000,
    description: 'Compra Supermercado Matriz',
    netAmount: 1000,
    purchaseDate: '2026-04-10',
    categoryId: 2,
    accounts,
    responsibles,
    parts,
    allocations,
  });

  // Filho Cartão 1 deve conter exatamente Lara 300, Elaine 200, João 100
  const childC1 = txs.find((t) => t.account_id === 20)!;
  const childC2 = txs.find((t) => t.account_id === 22)!;
  assert.deepEqual(
    parseSplitsSafe(childC1.splits).map((s) => ({ name: s.name, amount: s.amount })),
    [
      { name: 'Lara', amount: 300 },
      { name: 'Elaine', amount: 200 },
      { name: 'João', amount: 100 },
    ]
  );
  // Filho Cartão 2 deve conter exatamente Lara 100, Elaine 100, João 200
  assert.deepEqual(
    parseSplitsSafe(childC2.splits).map((s) => ({ name: s.name, amount: s.amount })),
    [
      { name: 'Lara', amount: 100 },
      { name: 'Elaine', amount: 100 },
      { name: 'João', amount: 200 },
    ]
  );

  // Dashboard em Abril (mês da compra): responsabilidade detalhada por cartão e método sem duplicidade
  const dashApr = computeFinancialDashboard({
    transactions: txs,
    accounts,
    categories,
    month: 3,
    year: 2026,
  });
  const laraApr = dashApr.responsibility_details.find((r) => r.name === 'Lara')!;
  assert.equal(laraApr.total, 400);
  assert.equal(laraApr.by_account?.['20']?.total, 300);
  assert.equal(laraApr.by_account?.['22']?.total, 100);
  assert.equal(dashApr.month_expense, 0); // parcelas do cartão vencem em Maio

  // Dashboard em Maio (mês de vencimento dos dois cartões):
  const dashMay = computeFinancialDashboard({
    transactions: txs,
    accounts,
    categories,
    month: 4,
    year: 2026,
  });
  assert.equal(dashMay.month_expense, 1000);
  assert.equal(dashMay.credit_card_total, 1000);
  assert.equal(dashMay.payment_method_summary.find((m) => m.method === 'credito')?.total, 1000);

  const c1Matrix = dashMay.card_responsibility_matrix.find((m) => m.account_id === 20)!;
  const c2Matrix = dashMay.card_responsibility_matrix.find((m) => m.account_id === 22)!;
  assert.equal(c1Matrix.total, 600);
  assert.equal(c1Matrix.by_responsible['Lara'].total, 300);
  assert.equal(c1Matrix.by_responsible['Elaine'].total, 200);
  assert.equal(c1Matrix.by_responsible['João'].total, 100);
  assert.equal(c2Matrix.total, 400);
  assert.equal(c2Matrix.by_responsible['Lara'].total, 100);
  assert.equal(c2Matrix.by_responsible['Elaine'].total, 100);
  assert.equal(c2Matrix.by_responsible['João'].total, 200);
});

test('Cenário 21 (Matriz Cruzada 2-5): 2 responsáveis + 3 formas (Cartão+PIX+Dinheiro), 1 resp em 2 cartões, 1 cartão com 3 resps e parcelamento', () => {
  const accounts: FinancialAccount[] = [
    ...makeAccounts(),
    {
      id: 22,
      name: 'Inter',
      type: 'credito',
      initial_balance: 3000,
      credit_limit: 3000,
      closing_day: 25,
      due_day: 5,
    },
  ];

  // A) 2 responsáveis (Lara 600, João 400) + 3 formas (PIX R$ 200, Dinheiro R$ 300, Cartão Nubank 2x R$ 500)
  const alloc3Methods: FinancialPurchaseAllocation[] = [
    { responsible_name: 'Lara', part_id: 'p_pix', payment_method: 'pix', account_id: 10, amount: 200 },
    { responsible_name: 'Lara', part_id: 'p_din', payment_method: 'dinheiro', account_id: 11, amount: 100 },
    { responsible_name: 'Lara', part_id: 'p_cc', payment_method: 'credito', account_id: 20, amount: 300 },
    { responsible_name: 'João', part_id: 'p_pix', payment_method: 'pix', account_id: 10, amount: 0 },
    { responsible_name: 'João', part_id: 'p_din', payment_method: 'dinheiro', account_id: 11, amount: 200 },
    { responsible_name: 'João', part_id: 'p_cc', payment_method: 'credito', account_id: 20, amount: 200 },
  ];
  const txsA = buildCompositePurchaseFixture({
    parentId: 9100,
    description: 'Compra 3 Formas Parcelada',
    netAmount: 1000,
    purchaseDate: '2026-04-10',
    categoryId: 2,
    accounts,
    responsibles: [
      { name: 'Lara', amount: 600 },
      { name: 'João', amount: 400 },
    ],
    parts: [
      { part_id: 'p_pix', payment_method: 'pix', account_id: 10, amount: 200, installments: 1, status: 'pago' },
      { part_id: 'p_din', payment_method: 'dinheiro', account_id: 11, amount: 300, installments: 1, status: 'pago' },
      { part_id: 'p_cc', payment_method: 'credito', account_id: 20, amount: 500, installments: 2, status: 'pendente' },
    ],
    allocations: alloc3Methods,
  });

  // Parcelas 1/2 e 2/2 do Cartão Nubank devem ter Lara R$ 150 e João R$ 100 em cada parcela!
  const cardParcelasA = txsA.filter((t) => t.account_id === 20);
  assert.equal(cardParcelasA.length, 2);
  cardParcelasA.forEach((p) => {
    const splits = parseSplitsSafe(p.splits);
    assert.equal(splits.find((s) => s.name === 'Lara')?.amount, 150);
    assert.equal(splits.find((s) => s.name === 'João')?.amount, 100);
  });

  // Dashboard Abril: PIX (200) + Dinheiro (300) = 500 liquidado no caixa; Nubank ainda 0 em Abril
  const dashAprA = computeFinancialDashboard({
    transactions: txsA,
    accounts,
    categories,
    month: 3,
    year: 2026,
  });
  assert.equal(dashAprA.month_expense, 500);
  assert.equal(dashAprA.accounts_summary.find((a) => a.id === 10)?.balance, 1800);
  assert.equal(dashAprA.accounts_summary.find((a) => a.id === 11)?.balance, 0);
  assert.equal(dashAprA.payment_method_summary.find((m) => m.method === 'pix')?.paid, 200);
  assert.equal(dashAprA.payment_method_summary.find((m) => m.method === 'dinheiro')?.paid, 300);
  const laraAprA = dashAprA.responsibility_details.find((r) => r.name === 'Lara')!;
  assert.equal(laraAprA.by_payment_method?.['pix']?.total, 200);
  assert.equal(laraAprA.by_payment_method?.['dinheiro']?.total, 100);
  assert.equal(laraAprA.by_payment_method?.['credito']?.total, 300);

  // B) 1 responsável (Lara R$ 1.000) usando 2 cartões (Nubank R$ 700 2x + Inter R$ 300 3x)
  const autoAllocsSingleResp = distributeAllocationsMatrixCents(
    [{ name: 'Lara', amount: 1000 }],
    [
      { part_id: 'c1', payment_method: 'credito', account_id: 20, amount: 700 },
      { part_id: 'c2', payment_method: 'credito', account_id: 22, amount: 300 },
    ]
  );
  assert.deepEqual(
    autoAllocsSingleResp.map((a) => ({ part: a.part_id, amt: a.amount })),
    [
      { part: 'c1', amt: 700 },
      { part: 'c2', amt: 300 },
    ]
  );

  // C) 1 cartão usado por 3 responsáveis (auto-vínculo em 1 pagamento)
  const singleCardVal = validatePurchaseDivisions({
    netAmount: 900,
    responsibles: [
      { name: 'Lara', amount: 400, status: 'pendente' },
      { name: 'Elaine', amount: 300, status: 'pendente' },
      { name: 'João', amount: 200, status: 'pendente' },
    ],
    paymentParts: [
      { part_id: 'part_1', payment_method: 'credito', account_id: 20, amount: 900, installments: 3, status: 'pendente' },
    ],
    requirePayments: true,
    requireAllocations: true,
  });
  assert.equal(singleCardVal.valid, true);
  assert.equal(singleCardVal.allocationsSum, 900);
});


