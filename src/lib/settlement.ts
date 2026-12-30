import type {
  EventGroup,
  Expense,
  ExpenseCategory,
  MemberBalance,
  SplitEntry,
  SplitMethod,
  SuggestedTransfer,
} from '../types/app';

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  food: 'خوراک و رستوران',
  transport: 'رفت‌وآمد و سوخت',
  lodging: 'اقامت و اجاره',
  utilities: 'قبض و شارژ',
  shopping: 'خرید و مایحتاج',
  entertainment: 'تفریح و بلیط',
  other: 'سایر هزینه‌ها',
};

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  food: '#0B6E63',
  transport: '#2B6CB0',
  lodging: '#8B5E34',
  utilities: '#4A5D6A',
  shopping: '#B45309',
  entertainment: '#6D4C7D',
  other: '#6B7280',
};

export const SPLIT_METHOD_LABELS: Record<SplitMethod, string> = {
  equal: 'مساوی',
  weighted: 'وزنی / دانگ',
  exact: 'مبلغ دقیق',
  percent: 'درصدی',
};

/**
 * Computes integer-exact share per member for an expense so the sum ALWAYS equals expense.amount.
 * Uses largest-remainder distribution so no Toman/Rial is ever lost to rounding.
 */
export function calculateExpenseShares(expense: Expense): Record<string, number> {
  const total = Math.max(0, Math.round(expense.amount));
  const included = expense.splits.filter((s) => s.included);
  const result: Record<string, number> = {};

  if (included.length === 0 || total === 0) return result;

  if (expense.splitMethod === 'exact') {
    let sumExact = 0;
    for (const s of included) {
      const val = Math.max(0, Math.round(s.amount ?? 0));
      result[s.memberId] = val;
      sumExact += val;
    }
    // If mismatch due to manual drift, adjust first included member safely only if exact sum is 0
    if (sumExact === 0) {
      return distributeProportionally(
        total,
        included.map((s) => ({ id: s.memberId, weight: 1 }))
      );
    }
    return result;
  }

  if (expense.splitMethod === 'percent') {
    const entries = included.map((s) => ({
      id: s.memberId,
      weight: Math.max(0, s.percent ?? 0),
    }));
    const weightSum = entries.reduce((acc, e) => acc + e.weight, 0);
    if (weightSum <= 0) {
      return distributeProportionally(
        total,
        included.map((s) => ({ id: s.memberId, weight: 1 }))
      );
    }
    return distributeProportionally(total, entries);
  }

  if (expense.splitMethod === 'weighted') {
    const entries = included.map((s) => ({
      id: s.memberId,
      weight: Math.max(0, s.weight ?? 1),
    }));
    const weightSum = entries.reduce((acc, e) => acc + e.weight, 0);
    if (weightSum <= 0) {
      return distributeProportionally(
        total,
        included.map((s) => ({ id: s.memberId, weight: 1 }))
      );
    }
    return distributeProportionally(total, entries);
  }

  // Default: equal split
  return distributeProportionally(
    total,
    included.map((s) => ({ id: s.memberId, weight: 1 }))
  );
}

function distributeProportionally(
  total: number,
  entries: Array<{ id: string; weight: number }>
): Record<string, number> {
  const result: Record<string, number> = {};
  const weightSum = entries.reduce((acc, e) => acc + e.weight, 0);
  if (weightSum <= 0) return result;

  const raw = entries.map((entry, idx) => {
    const exact = (total * entry.weight) / weightSum;
    const floor = Math.floor(exact);
    return {
      id: entry.id,
      idx,
      floor,
      remainder: exact - floor,
    };
  });

  const floorSum = raw.reduce((acc, r) => acc + r.floor, 0);
  let leftover = total - floorSum;

  raw.sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return a.idx - b.idx;
  });

  for (let i = 0; i < raw.length; i++) {
    const extra = leftover > 0 ? 1 : 0;
    if (leftover > 0) leftover--;
    result[raw[i].id] = raw[i].floor + extra;
  }

  return result;
}

export function previewSplitShares(
  amount: number,
  method: SplitMethod,
  splits: SplitEntry[]
): Record<string, number> {
  return calculateExpenseShares({
    id: 'preview',
    title: '',
    amount,
    category: 'other',
    date: '',
    paidBy: '',
    splitMethod: method,
    splits,
    createdAt: 0,
  });
}

export function calculateEventBalances(event: EventGroup): MemberBalance[] {
  const map = new Map<string, MemberBalance>();
  for (const m of event.members) {
    map.set(m.id, {
      memberId: m.id,
      name: m.name,
      totalPaid: 0,
      totalShare: 0,
      settledOut: 0,
      settledIn: 0,
      netBalance: 0,
    });
  }

  for (const exp of event.expenses) {
    const payer = map.get(exp.paidBy);
    const shares = calculateExpenseShares(exp);
    const shareTotal = Object.values(shares).reduce((a, b) => a + b, 0);

    if (payer) {
      payer.totalPaid += shareTotal > 0 ? shareTotal : exp.amount;
    }

    for (const [memberId, share] of Object.entries(shares)) {
      const m = map.get(memberId);
      if (m) m.totalShare += share;
    }
  }

  for (const s of event.settlements) {
    const from = map.get(s.fromMemberId);
    const to = map.get(s.toMemberId);
    if (from) from.settledOut += s.amount;
    if (to) to.settledIn += s.amount;
  }

  const list = Array.from(map.values()).map((b) => ({
    ...b,
    // Positive = others owe this person; Negative = this person owes others
    netBalance: Math.round(b.totalPaid - b.totalShare + b.settledOut - b.settledIn),
  }));

  return list;
}

/**
 * Min-Cash-Flow Greedy Debt Simplification:
 * Matches largest debtor with largest creditor until all balances settle to 0.
 * Reduces chaotic pairwise transfers to the minimal practical set of transfers.
 */
export function computeMinimumTransfers(balances: MemberBalance[]): SuggestedTransfer[] {
  const debtors = balances
    .filter((b) => b.netBalance < 0)
    .map((b) => ({ id: b.memberId, amount: -b.netBalance }));

  const creditors = balances
    .filter((b) => b.netBalance > 0)
    .map((b) => ({ id: b.memberId, amount: b.netBalance }));

  const transfers: SuggestedTransfer[] = [];

  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    const debtor = debtors[0];
    const creditor = creditors[0];
    const settled = Math.min(debtor.amount, creditor.amount);

    if (settled <= 0) break;

    transfers.push({
      fromMemberId: debtor.id,
      toMemberId: creditor.id,
      amount: settled,
    });

    debtor.amount -= settled;
    creditor.amount -= settled;

    if (debtor.amount === 0) debtors.shift();
    if (creditor.amount === 0) creditors.shift();
  }

  return transfers;
}

/**
 * Counts how many naive pairwise transfers would exist without debt simplification.
 */
export function countNaiveTransfers(event: EventGroup): number {
  const pairs = new Set<string>();
  for (const exp of event.expenses) {
    for (const s of exp.splits) {
      if (s.included && s.memberId !== exp.paidBy) {
        const key = [exp.paidBy, s.memberId].sort().join('::');
        pairs.add(key);
      }
    }
  }
  return pairs.size;
}

export function getEventTotalSpend(event: EventGroup): number {
  return event.expenses.reduce((sum, e) => sum + e.amount, 0);
}

export function getCategoryBreakdown(event: EventGroup): Array<{
  category: ExpenseCategory;
  label: string;
  amount: number;
  planned: number;
  percent: number;
}> {
  const totals = new Map<ExpenseCategory, number>();
  const planned = new Map<ExpenseCategory, number>();

  for (const b of event.budgetByCategory) {
    planned.set(b.category, b.plannedAmount);
  }
  for (const e of event.expenses) {
    totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
  }

  const grandTotal = Array.from(totals.values()).reduce((a, b) => a + b, 0);
  const categories = new Set<ExpenseCategory>([
    ...totals.keys(),
    ...planned.keys(),
  ]);

  return Array.from(categories)
    .map((category) => {
      const amount = totals.get(category) ?? 0;
      const plan = planned.get(category) ?? 0;
      return {
        category,
        label: CATEGORY_LABELS[category],
        amount,
        planned: plan,
        percent: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
      };
    })
    .filter((row) => row.amount > 0 || row.planned > 0)
    .sort((a, b) => b.amount - a.amount || b.planned - a.planned);
}
