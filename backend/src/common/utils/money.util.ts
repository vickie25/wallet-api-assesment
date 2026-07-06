export const formatMinorUnits = (amountMinorUnits: number): string => {
  const units = Math.trunc(amountMinorUnits / 100);
  const cents = Math.abs(amountMinorUnits % 100)
    .toString()
    .padStart(2, '0');

  return `${units}.${cents}`;
};
