// payment.ts — Stripe checkout and webhook handling
import Stripe from 'stripe';

async function verifyGoogleToken(token: string, clientId: string): Promise<any> {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${token}`
  );
  if (!response.ok) throw new Error('Invalid Google token');
  const payload = await response.json();
  if (payload.aud !== clientId) throw new Error('Token audience mismatch');
  return payload;
}

export async function createCheckout(env: any, token: string) {
  // Verify user
  const payload = await verifyGoogleToken(token, env.GOOGLE_CLIENT_ID);
  const userId = payload.sub;

  const stripe = new Stripe(env.STRIPE_SECRET_KEY);

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'subscription',
    line_items: [{
      price: env.STRIPE_PRICE_ID,
      quantity: 1,
    }],
    success_url: 'https://lingnote.workers.dev/payment/success',
    cancel_url: 'https://lingnote.workers.dev/payment/cancel',
    client_reference_id: userId,
    customer_email: payload.email,
    metadata: { userId },
  });

  return { url: session.url };
}

export async function handleWebhook(env: any, request: Request) {
  const stripe = new Stripe(env.STRIPE_SECRET_KEY);
  const signature = request.headers.get('stripe-signature');

  if (!signature) throw new Error('Missing Stripe signature');

  const body = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err: any) {
    throw new Error(`Webhook signature verification failed: ${err.message}`);
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId || session.client_reference_id;
      if (userId) {
        // Activate Pro
        await env.LINGNOTE_KV.put(`pro:${userId}`, 'true');

        // Set expiry (30 days from now for monthly)
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        await env.LINGNOTE_KV.put(`pro-expiry:${userId}`, expiresAt);
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const userId = subscription.metadata?.userId;
      if (userId) {
        // Deactivate Pro
        await env.LINGNOTE_KV.put(`pro:${userId}`, 'false');
        await env.LINGNOTE_KV.delete(`pro-expiry:${userId}`);
      }
      break;
    }
  }
}
