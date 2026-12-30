// Zaokrouhlení čísla na výkres a do výkazu. Počítač drží 1,005 o kousek menší, takže obyčejné zaokrouhlení dá 1,00;
// výkaz, razítko i kóta musí ukázat totéž číslo, proto zaokrouhlují všechny touto funkcí.

/** Zaokrouhlení na počet míst; půlka vždy od nuly (1,005 → 1,01). */
export const roundDecimals = (v: number, decimals: number) => {
  const k = 10 ** decimals;
  return (Math.sign(v) * Math.round(Math.abs(v) * k + 1e-6)) / k + 0;
};

/** Zaokrouhlené číslo s desetinnou čárkou a pevným počtem míst („10,01“). */
export const decimalText = (v: number, decimals: number): string =>
  roundDecimals(v, decimals).toFixed(decimals).replace('.', ',');
