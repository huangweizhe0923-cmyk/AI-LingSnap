// auth.ts — User authorization and status
export async function getUserStatus(env: any, token: string) {
  // Verify Google token
  const payload = await verifyGoogleToken(token, env.GOOGLE_CLIENT_ID);
  const userId = payload.sub;

  // Check Pro status
  const isPro = await env.LINGNOTE_KV.get(`pro:${userId}`) === 'true';

  // Get today's usage
  const today = new Date().toISOString().split('T')[0];
  const usageKey = `usage:${userId}:${today}`;
  const dailyUsage = parseInt(await env.LINGNOTE_KV.get(usageKey) || '0', 10);
  const quotaLimit = isPro ? 3000 : 1500;

  // Get Pro expiry
  const expiresAt = await env.LINGNOTE_KV.get(`pro-expiry:${userId}`);

  return {
    userId,
    email: payload.email,
    isPro,
    expiresAt: expiresAt || null,
    dailyUsage,
    quotaLimit,
  };
}

async function verifyGoogleToken(token: string, clientId: string): Promise<any> {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${token}`
  );
  if (!response.ok) throw new Error('Invalid Google token');
  const payload = await response.json();
  if (payload.aud !== clientId) throw new Error('Token audience mismatch');
  return payload;
}
