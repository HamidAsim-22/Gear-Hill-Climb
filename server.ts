import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';
import {
  findCountryRegion,
  findDiamondPack,
  findPaymentApp,
  getLocalizedPackPrice,
} from './src/game/shop.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, '.data');
const REDEEMED_FILE = path.resolve(DATA_DIR, 'redeemed_sessions.json');

function loadRedeemedSessions(): Set<string> {
  try {
    if (!fs.existsSync(REDEEMED_FILE)) return new Set();
    const raw = fs.readFileSync(REDEEMED_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((s) => typeof s === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveRedeemedSessions(sessions: Set<string>): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${REDEEMED_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify([...sessions]), 'utf8');
    fs.renameSync(tmp, REDEEMED_FILE);
  } catch {
    // Non-fatal fallback: in-memory Set still guards current process lifetime
  }
}

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

function resolveSafeOrigin(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const u = new URL(configured);
      if (u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === 'localhost')) {
        return u.origin;
      }
    } catch {
      // Ignore malformed APP_URL and fall back to verified request host
    }
  }

  const forwardedProtoRaw = req.headers['x-forwarded-proto'];
  const proto =
    typeof forwardedProtoRaw === 'string' && forwardedProtoRaw.split(',')[0].trim() === 'https'
      ? 'https'
      : req.protocol === 'https'
      ? 'https'
      : 'http';
  const forwardedHostRaw = req.headers['x-forwarded-host'];
  const hostHeader =
    typeof forwardedHostRaw === 'string'
      ? forwardedHostRaw.split(',')[0].trim()
      : req.get('host') || `localhost:${PORT}`;

  try {
    const candidate = new URL(`${proto}://${hostHeader}`);
    if (
      candidate.protocol === 'https:' ||
      (candidate.protocol === 'http:' &&
        (candidate.hostname === 'localhost' || candidate.hostname === '127.0.0.1'))
    ) {
      return candidate.origin;
    }
  } catch {
    // Fallback below
  }
  return `http://localhost:${PORT}`;
}

export function createShopRouter() {
  const router = express.Router();
  const redeemedSessions = loadRedeemedSessions();

  router.get('/status', (_req, res) => {
    res.json({
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
    });
  });

  router.post('/checkout-session', async (req, res) => {
    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({
        error:
          'Real-money Stripe Checkout requires STRIPE_SECRET_KEY to be configured in AI Studio Secrets.',
        stripeConfigured: false,
      });
    }

    const packId = typeof req.body?.packId === 'string' ? req.body.packId.trim() : '';
    const pack = findDiamondPack(packId);
    if (!pack) {
      return res.status(400).json({ error: 'Invalid diamond pack selected.' });
    }

    const countryCode =
      typeof req.body?.countryCode === 'string' ? req.body.countryCode.trim().toUpperCase() : 'GLOBAL';
    const region = findCountryRegion(countryCode);
    const appId = typeof req.body?.paymentApp === 'string' ? req.body.paymentApp.trim() : 'auto';
    const paymentApp = findPaymentApp(appId, region);
    const localized = getLocalizedPackPrice(pack, region);

    const origin = resolveSafeOrigin(req);
    const baseParams: Stripe.Checkout.SessionCreateParams = {
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: localized.currency,
            unit_amount: localized.unitAmount,
            product_data: {
              name: pack.label,
              description: `Ridge Runner ${pack.diamonds.toLocaleString()} In-Game Diamonds (${region.name} · ${paymentApp.label})`,
            },
          },
        },
      ],
      metadata: {
        packId: pack.id,
        diamonds: String(pack.diamonds),
        countryCode: region.code,
        currency: localized.currency,
        expectedUnitAmount: String(localized.unitAmount),
        paymentApp: paymentApp.id,
      },
      success_url: `${origin}/?stripe_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?stripe_canceled=1`,
    };

    try {
      let session: Stripe.Checkout.Session;
      if (paymentApp.stripeMethodType) {
        try {
          const typedParams: Stripe.Checkout.SessionCreateParams = {
            ...baseParams,
            allowed_payment_method_types: [
              paymentApp.stripeMethodType as Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType,
            ],
            ...(paymentApp.stripeMethodType === 'wechat_pay'
              ? { payment_method_options: { wechat_pay: { client: 'web' } } }
              : {}),
          };
          session = await stripe.checkout.sessions.create(typedParams);
        } catch {
          // Fallback to Stripe automatic payment methods (includes Cards, Apple Pay, Google Pay, Link, regional apps)
          session = await stripe.checkout.sessions.create(baseParams);
        }
      } else {
        session = await stripe.checkout.sessions.create(baseParams);
      }

      if (!session.url) {
        return res.status(500).json({ error: 'Stripe did not return a checkout URL.' });
      }
      return res.json({
        url: session.url,
        sessionId: session.id,
        displayPrice: localized.displayPrice,
        paymentApp: paymentApp.label,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start Stripe Checkout.';
      return res.status(502).json({ error: msg });
    }
  });

  router.post('/verify-session', async (req, res) => {
    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({ error: 'Stripe is not configured on the server.' });
    }

    const sessionId =
      typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    if (!/^cs_[a-zA-Z0-9_]{8,200}$/.test(sessionId)) {
      return res.status(400).json({ error: 'Invalid Stripe session ID.' });
    }

    if (redeemedSessions.has(sessionId)) {
      return res.status(409).json({ error: 'This payment session was already redeemed.' });
    }

    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status !== 'paid' || session.status !== 'complete') {
        return res.status(402).json({
          error: 'Payment has not completed yet.',
          paymentStatus: session.payment_status,
        });
      }

      const packId = session.metadata?.packId || '';
      const pack = findDiamondPack(packId);
      const region = findCountryRegion(session.metadata?.countryCode || 'GLOBAL');
      const localized = pack ? getLocalizedPackPrice(pack, region) : null;

      if (
        !pack ||
        !localized ||
        session.currency !== localized.currency ||
        session.amount_total !== localized.unitAmount
      ) {
        return res.status(400).json({ error: 'Paid session amount/currency did not match a valid pack.' });
      }

      redeemedSessions.add(sessionId);
      saveRedeemedSessions(redeemedSessions);

      return res.json({
        ok: true,
        packId: pack.id,
        diamonds: pack.diamonds,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to verify Stripe payment.';
      return res.status(502).json({ error: msg });
    }
  });

  return router;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/shop', createShopRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ridge Runner server listening on http://0.0.0.0:${PORT}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
