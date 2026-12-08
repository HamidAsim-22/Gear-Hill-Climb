import { AlertCircle, Check, ExternalLink, Gem, Globe, ShoppingBag, Smartphone, X } from 'lucide-react';
import {
  COUNTRY_REGIONS,
  DIAMOND_PACKS,
  DOLLAR_PACKS,
  findCountryRegion,
  findPaymentApp,
  getLocalizedPackPrice,
  getPaymentAppsForCountry,
  PaymentAppId,
} from '../game/shop';
import { SaveData } from '../game/types';

export interface PendingCheckout {
  packId: string;
  label: string;
  displayPrice: string;
  paymentApp: string;
  url: string;
  sessionId: string;
}

interface ShopModalProps {
  saveData: SaveData;
  selectedCountry: string;
  selectedApp: PaymentAppId;
  stripeConfigured: boolean | null;
  checkoutLoadingPackId: string | null;
  verifyingPayment: boolean;
  pendingCheckout: PendingCheckout | null;
  shopFeedback: { kind: 'success' | 'error'; text: string } | null;
  onCountryChange: (countryCode: string) => void;
  onAppChange: (appId: PaymentAppId) => void;
  onStartCheckout: (packId: string, countryCode: string, paymentApp: PaymentAppId) => void;
  onVerifySession: (sessionId: string) => void;
  onBuyGameDollars: (packId: string) => void;
  onClose: () => void;
}

export function ShopModal({
  saveData,
  selectedCountry,
  selectedApp,
  stripeConfigured,
  checkoutLoadingPackId,
  verifyingPayment,
  pendingCheckout,
  shopFeedback,
  onCountryChange,
  onAppChange,
  onStartCheckout,
  onVerifySession,
  onBuyGameDollars,
  onClose,
}: ShopModalProps) {
  const region = findCountryRegion(selectedCountry);
  const countryApps = getPaymentAppsForCountry(region.code);
  const activeApp = findPaymentApp(selectedApp, region);
  const starterLocalized = getLocalizedPackPrice(DIAMOND_PACKS[0], region);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="shop-title" className="font-display text-2xl font-extrabold uppercase text-white">
                Shop & Exchange
              </h2>
              <p className="text-xs text-slate-400">
                Buy Diamonds with real money from local payment apps worldwide, then convert to Game Dollars
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shop"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Balances */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Diamonds
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-num text-base font-bold text-cyan-300 tabular-nums">
              <Gem className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              {(saveData.totalDiamonds || 0).toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Game Dollars
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-num text-base font-bold text-amber-300 tabular-nums">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-amber-950 text-[10px] font-bold">
                $
              </span>
              {saveData.totalCoins.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Country & Payment App Selector */}
        <div className="rounded-lg bg-slate-950 border border-slate-800 p-3.5 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label
              htmlFor="shop-country-select"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              Country & Currency
            </label>
            <select
              id="shop-country-select"
              aria-label="Country and currency"
              value={region.code}
              onChange={(e) => onCountryChange(e.target.value)}
              className="sm:w-72 rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              {COUNTRY_REGIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Smartphone className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                Payment App ({region.currency.toUpperCase()})
              </span>
              <span className="text-[11px] text-cyan-300 font-semibold">
                Selected: {activeApp.label}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {countryApps.map((app) => {
                const isSelected = activeApp.id === app.id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onAppChange(app.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-extrabold tracking-tight ${
                        isSelected
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {app.badge}
                    </span>
                    <span className="whitespace-nowrap">{app.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {stripeConfigured === false && !shopFeedback && (
          <div
            role="status"
            className="flex items-start gap-2.5 px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs sm:text-sm"
          >
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Real-money Stripe Checkout is waiting for <strong className="font-mono-num">STRIPE_SECRET_KEY</strong> in AI Studio Secrets. Diamonds are only credited after verified real payment.
            </span>
          </div>
        )}

        {shopFeedback && (
          <div
            role="status"
            className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs sm:text-sm font-semibold ${
              shopFeedback.kind === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}
          >
            {shopFeedback.kind === 'success' ? (
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{shopFeedback.text}</span>
          </div>
        )}

        {pendingCheckout && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-cyan-500/10 border border-cyan-400/50">
            <div className="text-xs sm:text-sm text-cyan-100">
              <p className="font-bold">
                Checkout ready for {pendingCheckout.label} ({pendingCheckout.displayPrice} · {pendingCheckout.paymentApp})
              </p>
              <p className="text-cyan-200/80 text-xs mt-0.5">
                Complete real payment in Stripe, then verify to receive your Diamonds.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={pendingCheckout.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono-num text-xs font-extrabold whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Pay {pendingCheckout.displayPrice}
              </a>
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => onVerifySession(pendingCheckout.sessionId)}
                className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-mono-num text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                {verifyingPayment ? 'Checking...' : 'Verify Payment'}
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Buy Diamonds (500 Diamonds = $1 Real USD eq.) */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold uppercase tracking-wider text-cyan-300">
              Buy Diamonds
            </h3>
            <span className="text-[11px] font-medium text-slate-400">
              500 Diamonds = {starterLocalized.displayPrice} ({region.code === 'GLOBAL' ? '$1.00 USD' : '$1 USD eq.'}) · {activeApp.label}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DIAMOND_PACKS.map((pack) => {
              const isLoading = checkoutLoadingPackId === pack.id;
              const localized = getLocalizedPackPrice(pack, region);
              return (
                <div
                  key={pack.id}
                  className="flex items-center justify-between gap-2.5 p-3 rounded-lg bg-slate-950 border border-slate-800"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
                      <Gem className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono-num text-sm font-bold text-white whitespace-nowrap">
                        {pack.label}
                      </p>
                      <p className="text-[11px] text-slate-400 whitespace-nowrap">
                        {activeApp.label} · ${pack.usdPrice} USD eq.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(checkoutLoadingPackId)}
                    onClick={() => onStartCheckout(pack.id, region.code, activeApp.id)}
                    className="px-2.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-mono-num text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {isLoading ? 'Loading...' : localized.displayPrice}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Exchange Diamonds for Game Dollars (10 Diamonds = $100 Game Dollars) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold uppercase tracking-wider text-amber-300">
              Buy Game Dollars
            </h3>
            <span className="text-[11px] font-medium text-slate-400">
              $100 Game Dollars = 10 Diamonds
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DOLLAR_PACKS.map((pack) => {
              const canAfford = (saveData.totalDiamonds || 0) >= pack.diamondCost;
              return (
                <div
                  key={pack.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                      <span className="font-mono-num text-sm font-extrabold text-amber-300">
                        $
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono-num text-sm font-bold text-amber-300 truncate">
                        {pack.label}
                      </p>
                      <p className="text-[11px] text-slate-400">Game Dollars</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyGameDollars(pack.id)}
                    className={`px-3 py-2 rounded-lg font-mono-num text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                      canAfford
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Gem className="w-3.5 h-3.5" aria-hidden="true" />
                    {pack.diamondCost.toLocaleString()}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
