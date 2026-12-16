const roundCurrency = (amount: number): number =>
  Math.round((amount + Number.EPSILON) * 100) / 100;

export function calculateAdjustedBillAmount(
  originalAmount: number,
  otherCharges: number,
  discountAdjustment: number,
): number {
  return Math.max(
    0,
    roundCurrency(
      roundCurrency(originalAmount) +
        roundCurrency(otherCharges) -
        roundCurrency(discountAdjustment),
    ),
  );
}

export function calculateOutstandingBalance(
  finalBillAmount: number,
  amountPaid: number,
): number {
  return Math.max(0, roundCurrency(roundCurrency(finalBillAmount) - roundCurrency(amountPaid)));
}
