export interface MonthlyAdvanceBalance {
  openingBalance: number;
  currentCashAdvances: number;
  currentMonthAdjustments: number;
  closingBalance: number;
}

const toCurrency = (value: unknown): number => {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? Math.round((amount + Number.EPSILON) * 100) / 100
    : 0;
};

export function calculateMonthlyAdvanceBalance(
  openingBalance: unknown,
  currentCashAdvances: unknown,
  currentMonthAdjustments: unknown
): MonthlyAdvanceBalance {
  const opening = toCurrency(openingBalance);
  const advances = toCurrency(currentCashAdvances);
  const adjustments = toCurrency(currentMonthAdjustments);

  return {
    openingBalance: opening,
    currentCashAdvances: advances,
    currentMonthAdjustments: adjustments,
    closingBalance: toCurrency(opening + advances - adjustments),
  };
}

export function calculateMonthlyNetSettlement(
  totalMilkSupply: unknown,
  currentCashAdvances: unknown,
  currentMonthAdjustments: unknown,
  netCattleFeedCharges: unknown
): number {
  const payable =
    toCurrency(totalMilkSupply) -
    toCurrency(currentCashAdvances) -
    toCurrency(currentMonthAdjustments) -
    toCurrency(netCattleFeedCharges);
  return toCurrency(Math.max(0, payable));
}
