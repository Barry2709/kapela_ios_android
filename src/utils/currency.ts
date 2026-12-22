import { CurrencyCode } from '@/types';

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  flag: string;
  label: string;
  position: 'prefix' | 'suffix';
  exampleConcertPrice: string;
  exampleInquiryPrice: string;
  defaultFuelPrices: {
    benzin: number;
    nafta: number;
    elektro: number;
  };
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  {
    code: 'CZK',
    symbol: 'Kč',
    flag: '🇨🇿',
    label: 'Česká koruna (Kč)',
    position: 'suffix',
    exampleConcertPrice: '15 000 Kč',
    exampleInquiryPrice: '20 000 Kč',
    defaultFuelPrices: { benzin: 45.63, nafta: 50.20, elektro: 8.50 },
  },
  {
    code: 'EUR',
    symbol: '€',
    flag: '🇪🇺',
    label: 'Euro (€)',
    position: 'suffix',
    exampleConcertPrice: '600 €',
    exampleInquiryPrice: '800 €',
    defaultFuelPrices: { benzin: 1.75, nafta: 1.70, elektro: 0.45 },
  },
  {
    code: 'USD',
    symbol: '$',
    flag: '🇺🇸',
    label: 'US Dollar ($)',
    position: 'prefix',
    exampleConcertPrice: '$600',
    exampleInquiryPrice: '$800',
    defaultFuelPrices: { benzin: 1.00, nafta: 1.10, elektro: 0.35 },
  },
  {
    code: 'PLN',
    symbol: 'zł',
    flag: '🇵🇱',
    label: 'Polski złoty (zł)',
    position: 'suffix',
    exampleConcertPrice: '2 500 zł',
    exampleInquiryPrice: '3 500 zł',
    defaultFuelPrices: { benzin: 6.50, nafta: 6.60, elektro: 1.80 },
  },
  {
    code: 'GBP',
    symbol: '£',
    flag: '🇬🇧',
    label: 'British Pound (£)',
    position: 'prefix',
    exampleConcertPrice: '£500',
    exampleInquiryPrice: '£700',
    defaultFuelPrices: { benzin: 1.45, nafta: 1.55, elektro: 0.50 },
  },
  {
    code: 'CHF',
    symbol: 'CHF',
    flag: '🇨🇭',
    label: 'Swiss Franc (CHF)',
    position: 'suffix',
    exampleConcertPrice: '600 CHF',
    exampleInquiryPrice: '800 CHF',
    defaultFuelPrices: { benzin: 1.85, nafta: 1.95, elektro: 0.45 },
  },
];

export const DEFAULT_CURRENCY: CurrencyCode = 'CZK';

export function getCurrencyInfo(currencyCode?: string): CurrencyOption {
  const normalized = (currencyCode || DEFAULT_CURRENCY).toUpperCase();
  return (
    SUPPORTED_CURRENCIES.find((c) => c.code === normalized) ||
    SUPPORTED_CURRENCIES[0]
  );
}

export function getCurrencySymbol(currencyCode?: string): string {
  return getCurrencyInfo(currencyCode).symbol;
}

/**
 * Zformátuje číselnou (nebo číselně parsovatelnou) částku podle zvolené měny kapely.
 * Příklady:
 *   formatMoney(1500, 'CZK')  -> "1 500 Kč"
 *   formatMoney(1500, 'EUR')  -> "1 500 €"
 *   formatMoney(1500, 'USD')  -> "$1,500"
 *   formatMoney(-500, 'GBP')  -> "-£500"
 */
export function formatMoney(
  amount: number | string,
  currencyCode?: string
): string {
  const info = getCurrencyInfo(currencyCode);

  let numVal: number;
  if (typeof amount === 'number') {
    numVal = isNaN(amount) ? 0 : amount;
  } else {
    const parsed = parseFloat(
      String(amount).replace(/\s/g, '').replace(',', '.')
    );
    numVal = isNaN(parsed) ? 0 : parsed;
  }

  const isNegative = numVal < 0;
  const absVal = Math.abs(numVal);

  // Zobrazit desetinná místa jen pokud nejsou .00
  const hasDecimals = Math.abs(absVal - Math.round(absVal)) > 0.001;
  const fixedStr = hasDecimals ? absVal.toFixed(2) : Math.round(absVal).toString();
  const [intPart, decPart] = fixedStr.split('.');

  const thousandSep = info.position === 'prefix' ? ',' : ' ';
  const decimalSep = info.position === 'prefix' ? '.' : ',';
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep);
  const formattedNumber = decPart ? `${formattedInt}${decimalSep}${decPart}` : formattedInt;

  const sign = isNegative ? '-' : '';
  if (info.position === 'prefix') {
    return `${sign}${info.symbol}${formattedNumber}`;
  }
  return `${sign}${formattedNumber} ${info.symbol}`;
}

/**
 * Formátuje textové pole ceny/honoráře (např. u koncertu nebo poptávky).
 * - Pokud uživatel zadal jen číslo (např. "15000" nebo "15 000"), doplní symbol měny kapely.
 * - Pokud již obsahuje text nebo vlastní měnu (např. "15 000 Kč", "Dohodou"), vrátí původní text.
 */
export function formatPriceString(
  priceStr?: string,
  currencyCode?: string
): string {
  if (!priceStr) return '';
  const trimmed = priceStr.trim();
  if (!trimmed) return '';

  // Zkontrolovat, zda řetězec obsahuje pouze čísla, mezery, čárky nebo tečky
  if (/^-?[\d\s]+([.,]\d{1,2})?$/.test(trimmed)) {
    const cleanNum = parseFloat(trimmed.replace(/\s/g, '').replace(',', '.'));
    if (!isNaN(cleanNum)) {
      return formatMoney(cleanNum, currencyCode);
    }
  }

  return trimmed;
}
