export interface MilkEntryForGrouping {
  date?: string;
  shift?: string;
  liters?: number | string;
  amount?: number | string;
}

export interface DailyMilkEntryTotals {
  date: string;
  am?: { liters: number; amount: number };
  pm?: { liters: number; amount: number };
  totalLiters: number;
  totalAmount: number;
}

const toFiniteNumber = (value: number | string | undefined): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export function groupMilkEntriesByDate(
  entries: readonly MilkEntryForGrouping[],
): DailyMilkEntryTotals[] {
  const byDate = new Map<string, DailyMilkEntryTotals>();

  for (const entry of entries) {
    const date = typeof entry.date === 'string' ? entry.date.slice(0, 10) : '';
    const shift = entry.shift?.toUpperCase();
    if (!date || (shift !== 'AM' && shift !== 'PM')) continue;
    const shiftKey = shift === 'AM' ? 'am' : 'pm';

    const daily = byDate.get(date) ?? {
      date,
      totalLiters: 0,
      totalAmount: 0,
    };
    const currentShift = daily[shiftKey] ?? { liters: 0, amount: 0 };
    currentShift.liters += toFiniteNumber(entry.liters);
    currentShift.amount += toFiniteNumber(entry.amount);
    daily[shiftKey] = currentShift;
    daily.totalLiters += toFiniteNumber(entry.liters);
    daily.totalAmount += toFiniteNumber(entry.amount);
    byDate.set(date, daily);
  }

  return [...byDate.values()].sort((left, right) => left.date.localeCompare(right.date));
}
