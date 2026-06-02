// index.ts — Cloudflare Worker entry (Hono router)
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { analyze } from './analyze';
import { getUserStatus } from './auth';
import { createCheckout, handleWebhook } from './payment';

const app = new Hono();

// CORS for Chrome Extension
app.use('*', cors({
  origin: ['chrome-extension://*'],
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

// Health check
app.get('/', (c) => c.json({ status: 'ok', name: 'LingNote API' }));

// Analyze endpoint
app.post('/api/analyze', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const body = await c.req.json<{
    text: string;
    lang: 'ja' | 'ko';
    isPro: boolean;
  }>();

  if (!body.text || !body.lang) {
    return c.json({ error: 'Missing text or lang' }, 400);
  }

  try {
    const token = authHeader.slice(7);
    const result = await analyze(c.env, token, body);
    return c.json(result);
  } catch (err: any) {
    console.error('Analyze error:', err);
    return c.json({ error: err.message || 'Analysis failed' }, 500);
  }
});

// User status endpoint
app.get('/api/user', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  try {
    const token = authHeader.slice(7);
    const status = await getUserStatus(c.env, token);
    return c.json(status);
  } catch (err: any) {
    return c.json({ error: err.message }, 401);
  }
});

// Stripe checkout endpoint
app.post('/api/payment/create-checkout', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  try {
    const token = authHeader.slice(7);
    const result = await createCheckout(c.env, token);
    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Stripe webhook endpoint
app.post('/api/payment/webhook', async (c) => {
  try {
    await handleWebhook(c.env, c.req.raw);
    return c.json({ received: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

export default app;
