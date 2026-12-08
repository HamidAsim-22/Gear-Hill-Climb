import type { SaveData } from './types';

export interface DiamondPack {
  id: string;
  diamonds: number;
  usdPrice: number;
  label: string;
}

export interface DollarPack {
  id: string;
  gameDollars: number;
  diamondCost: number;
  label: string;
}

export type PaymentAppId =
  | 'auto'
  | 'apple_pay'
  | 'google_pay'
  | 'card'
  | 'link'
  | 'paypal'
  | 'cashapp'
  | 'amazon_pay'
  | 'klarna'
  | 'ideal'
  | 'bancontact'
  | 'blik'
  | 'p24'
  | 'alipay'
  | 'wechat_pay'
  | 'grabpay'
  | 'paynow'
  | 'promptpay'
  | 'konbini'
  | 'pix'
  | 'upi';

export interface PaymentAppOption {
  id: PaymentAppId;
  label: string;
  badge: string;
  stripeMethodType?: string;
}

export interface CountryRegion {
  code: string;
  name: string;
  currency: string;
  symbol: string;
  ratePerUsd: number;
  zeroDecimal?: boolean;
  apps: PaymentAppId[];
}

export const PAYMENT_APPS: Record<PaymentAppId, PaymentAppOption> = {
  auto: { id: 'auto', label: 'All Apps (Auto)', badge: 'ALL' },
  apple_pay: { id: 'apple_pay', label: 'Apple Pay', badge: 'APAY' },
  google_pay: { id: 'google_pay', label: 'Google Pay', badge: 'GPAY' },
  card: { id: 'card', label: 'Visa / Mastercard', badge: 'CARD', stripeMethodType: 'card' },
  link: { id: 'link', label: 'Stripe Link', badge: 'LINK', stripeMethodType: 'link' },
  paypal: { id: 'paypal', label: 'PayPal', badge: 'PP', stripeMethodType: 'paypal' },
  cashapp: { id: 'cashapp', label: 'Cash App Pay', badge: 'CASH', stripeMethodType: 'cashapp' },
  amazon_pay: { id: 'amazon_pay', label: 'Amazon Pay', badge: 'AMZN', stripeMethodType: 'amazon_pay' },
  klarna: { id: 'klarna', label: 'Klarna', badge: 'KLN', stripeMethodType: 'klarna' },
  ideal: { id: 'ideal', label: 'iDEAL', badge: 'iDL', stripeMethodType: 'ideal' },
  bancontact: { id: 'bancontact', label: 'Bancontact', badge: 'BC', stripeMethodType: 'bancontact' },
  blik: { id: 'blik', label: 'BLIK', badge: 'BLIK', stripeMethodType: 'blik' },
  p24: { id: 'p24', label: 'Przelewy24', badge: 'P24', stripeMethodType: 'p24' },
  alipay: { id: 'alipay', label: 'Alipay', badge: 'ALIPAY', stripeMethodType: 'alipay' },
  wechat_pay: { id: 'wechat_pay', label: 'WeChat Pay', badge: 'WECHAT', stripeMethodType: 'wechat_pay' },
  grabpay: { id: 'grabpay', label: 'GrabPay', badge: 'GRAB', stripeMethodType: 'grabpay' },
  paynow: { id: 'paynow', label: 'PayNow', badge: 'PNOW', stripeMethodType: 'paynow' },
  promptpay: { id: 'promptpay', label: 'PromptPay', badge: 'PPAY', stripeMethodType: 'promptpay' },
  konbini: { id: 'konbini', label: 'Konbini', badge: 'KBN', stripeMethodType: 'konbini' },
  pix: { id: 'pix', label: 'PIX', badge: 'PIX', stripeMethodType: 'pix' },
  upi: { id: 'upi', label: 'UPI / GPay IN', badge: 'UPI' },
};

export const COUNTRY_REGIONS: CountryRegion[] = [
  {
    code: 'GLOBAL',
    name: 'Global / International (USD)',
    currency: 'usd',
    symbol: '$',
    ratePerUsd: 1,
    apps: ['auto', 'apple_pay', 'google_pay', 'card', 'paypal', 'link', 'klarna'],
  },
  {
    code: 'US',
    name: 'United States (USD)',
    currency: 'usd',
    symbol: '$',
    ratePerUsd: 1,
    apps: ['auto', 'apple_pay', 'google_pay', 'cashapp', 'amazon_pay', 'link', 'card', 'klarna'],
  },
  {
    code: 'PK',
    name: 'Pakistan (PKR)',
    currency: 'pkr',
    symbol: 'Rs ',
    ratePerUsd: 280,
    apps: ['auto', 'google_pay', 'apple_pay', 'card', 'link'],
  },
  {
    code: 'IN',
    name: 'India (INR)',
    currency: 'inr',
    symbol: '₹',
    ratePerUsd: 85,
    apps: ['auto', 'upi', 'google_pay', 'apple_pay', 'card', 'link'],
  },
  {
    code: 'GB',
    name: 'United Kingdom (GBP)',
    currency: 'gbp',
    symbol: '£',
    ratePerUsd: 0.79,
    apps: ['auto', 'apple_pay', 'google_pay', 'paypal', 'klarna', 'link', 'card'],
  },
  {
    code: 'EU',
    name: 'European Union (EUR)',
    currency: 'eur',
    symbol: '€',
    ratePerUsd: 0.92,
    apps: ['auto', 'apple_pay', 'google_pay', 'paypal', 'ideal', 'bancontact', 'klarna', 'card'],
  },
  {
    code: 'AE',
    name: 'United Arab Emirates (AED)',
    currency: 'aed',
    symbol: 'AED ',
    ratePerUsd: 3.67,
    apps: ['auto', 'apple_pay', 'google_pay', 'card', 'link'],
  },
  {
    code: 'SA',
    name: 'Saudi Arabia (SAR)',
    currency: 'sar',
    symbol: 'SAR ',
    ratePerUsd: 3.75,
    apps: ['auto', 'apple_pay', 'google_pay', 'card', 'link'],
  },
  {
    code: 'CA',
    name: 'Canada (CAD)',
    currency: 'cad',
    symbol: 'C$',
    ratePerUsd: 1.38,
    apps: ['auto', 'apple_pay', 'google_pay', 'klarna', 'link', 'card'],
  },
  {
    code: 'AU',
    name: 'Australia (AUD)',
    currency: 'aud',
    symbol: 'A$',
    ratePerUsd: 1.54,
    apps: ['auto', 'apple_pay', 'google_pay', 'klarna', 'link', 'card'],
  },
  {
    code: 'CN',
    name: 'China (CNY)',
    currency: 'cny',
    symbol: '¥',
    ratePerUsd: 7.25,
    apps: ['auto', 'alipay', 'wechat_pay', 'apple_pay', 'card'],
  },
  {
    code: 'JP',
    name: 'Japan (JPY)',
    currency: 'jpy',
    symbol: '¥',
    ratePerUsd: 155,
    zeroDecimal: true,
    apps: ['auto', 'apple_pay', 'google_pay', 'konbini', 'card', 'link'],
  },
  {
    code: 'SG',
    name: 'Singapore (SGD)',
    currency: 'sgd',
    symbol: 'S$',
    ratePerUsd: 1.34,
    apps: ['auto', 'paynow', 'grabpay', 'apple_pay', 'google_pay', 'card'],
  },
  {
    code: 'MY',
    name: 'Malaysia (MYR)',
    currency: 'myr',
    symbol: 'RM ',
    ratePerUsd: 4.45,
    apps: ['auto', 'grabpay', 'apple_pay', 'google_pay', 'card'],
  },
  {
    code: 'TH',
    name: 'Thailand (THB)',
    currency: 'thb',
    symbol: '฿',
    ratePerUsd: 34.5,
    apps: ['auto', 'promptpay', 'apple_pay', 'google_pay', 'card'],
  },
  {
    code: 'BR',
    name: 'Brazil (BRL)',
    currency: 'brl',
    symbol: 'R$',
    ratePerUsd: 5.8,
    apps: ['auto', 'pix', 'apple_pay', 'google_pay', 'card'],
  },
  {
    code: 'PL',
    name: 'Poland (PLN)',
    currency: 'pln',
    symbol: 'zł ',
    ratePerUsd: 4.05,
    apps: ['auto', 'blik', 'p24', 'apple_pay', 'google_pay', 'klarna', 'card'],
  },
  {
    code: 'CH',
    name: 'Switzerland (CHF)',
    currency: 'chf',
    symbol: 'CHF ',
    ratePerUsd: 0.88,
    apps: ['auto', 'apple_pay', 'google_pay', 'klarna', 'paypal', 'card'],
  },
];

// 500 Diamonds = $1 Real USD equivalent
export const DIAMOND_PACKS: DiamondPack[] = [
  { id: 'dia_500', diamonds: 500, usdPrice: 1, label: '500 Diamonds' },
  { id: 'dia_1000', diamonds: 1000, usdPrice: 2, label: '1,000 Diamonds' },
  { id: 'dia_2500', diamonds: 2500, usdPrice: 5, label: '2,500 Diamonds' },
  { id: 'dia_5000', diamonds: 5000, usdPrice: 10, label: '5,000 Diamonds' },
];

// 100 Game Dollars = 10 Diamonds
export const DOLLAR_PACKS: DollarPack[] = [
  { id: 'cash_100', gameDollars: 100, diamondCost: 10, label: '$100' },
  { id: 'cash_1000', gameDollars: 1000, diamondCost: 100, label: '$1,000' },
  { id: 'cash_10000', gameDollars: 10000, diamondCost: 1000, label: '$10,000' },
  { id: 'cash_50000', gameDollars: 50000, diamondCost: 5000, label: '$50,000' },
];

export function findDiamondPack(packId: string): DiamondPack | undefined {
  return DIAMOND_PACKS.find((p) => p.id === packId);
}

export function findCountryRegion(code: string): CountryRegion {
  return COUNTRY_REGIONS.find((c) => c.code === code) || COUNTRY_REGIONS[0];
}

export function findPaymentApp(appId: string, region: CountryRegion): PaymentAppOption {
  const valid = region.apps.find((a) => a === appId) || 'auto';
  return PAYMENT_APPS[valid] || PAYMENT_APPS.auto;
}

export function getPaymentAppsForCountry(code: string): PaymentAppOption[] {
  const region = findCountryRegion(code);
  return region.apps.map((id) => PAYMENT_APPS[id]);
}

export function getLocalizedPackPrice(
  pack: DiamondPack,
  region: CountryRegion
): { currency: string; unitAmount: number; displayPrice: string } {
  const rawLocal = pack.usdPrice * region.ratePerUsd;
  if (region.zeroDecimal) {
    const whole = Math.max(1, Math.round(rawLocal));
    return {
      currency: region.currency,
      unitAmount: whole,
      displayPrice: `${region.symbol}${whole.toLocaleString()} ${region.currency.toUpperCase()}`,
    };
  }
  const unitAmount = Math.max(50, Math.round(rawLocal * 100));
  const major = unitAmount / 100;
  const formatted = Number.isInteger(major) && region.ratePerUsd >= 10
    ? major.toLocaleString()
    : major.toFixed(2);
  return {
    currency: region.currency,
    unitAmount,
    displayPrice: `${region.symbol}${formatted} ${region.currency.toUpperCase()}`,
  };
}

// Only invoked after server-side Stripe Checkout verification confirms payment_status === 'paid'
export function creditVerifiedDiamondPack(
  save: SaveData,
  packId: string
): { nextSave: SaveData; credited: boolean; pack?: DiamondPack } {
  const pack = findDiamondPack(packId);
  if (!pack) {
    return { nextSave: save, credited: false };
  }
  return {
    nextSave: {
      ...save,
      totalDiamonds: (save.totalDiamonds || 0) + pack.diamonds,
    },
    credited: true,
    pack,
  };
}

export function exchangeDiamondsForDollars(
  save: SaveData,
  packId: string
): { nextSave: SaveData; bought: boolean; pack?: DollarPack } {
  const pack = DOLLAR_PACKS.find((p) => p.id === packId);
  if (!pack) {
    return { nextSave: save, bought: false };
  }
  const currentDiamonds = save.totalDiamonds || 0;
  if (currentDiamonds < pack.diamondCost) {
    return { nextSave: save, bought: false, pack };
  }
  return {
    nextSave: {
      ...save,
      totalDiamonds: currentDiamonds - pack.diamondCost,
      totalCoins: save.totalCoins + pack.gameDollars,
    },
    bought: true,
    pack,
  };
}
