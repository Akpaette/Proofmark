export const formatMoney = (amount: number, currency = 'NGN'): string => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};

export const computeWarrantyProgress = (startDateIso: string, expiryDateIso: string) => {
  const start = new Date(startDateIso).getTime();
  const end = new Date(expiryDateIso).getTime();
  const now = Date.now();
  const total = Math.max(1, end - start);
  const elapsed = Math.min(Math.max(0, now - start), total);
  const remainingPercent = Math.round(((total - elapsed) / total) * 100);
  const daysRemaining = Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
  return {
    isActive: now < end,
    remainingPercent,
    daysRemaining,
  };
};
