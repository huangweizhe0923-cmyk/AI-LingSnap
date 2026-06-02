// analyze.ts — Gemini API handler
import { GoogleGenAI } from '@google/genai';
import { freePrompt, proPrompt } from './prompts';

interface AnalyzeRequest {
  text: string;
  lang: 'ja' | 'ko';
  isPro: boolean;
}

export async function analyze(
  env: any,
  token: string,
  req: AnalyzeRequest
): Promise<any> {
  // 1. Verify Google ID token
  const userId = await verifyToken(token, env.GOOGLE_CLIENT_ID);

  // 2. Check rate limit
  const today = new Date().toISOString().split('T')[0];
  const usageKey = `usage:${userId}:${today}`;
  const currentUsage = parseInt(await env.LINGNOTE_KV.get(usageKey) || '0', 10);

  const quotaLimit = req.isPro ? 3000 : 1500;
  if (currentUsage >= quotaLimit) {
    throw new Error(`Daily quota exceeded (${currentUsage}/${quotaLimit}). Upgrade to Pro for more.`);
  }

  // 3. Verify Pro status from KV (server-side authority)
  let isPro = req.isPro;
  if (isPro) {
    const proStatus = await env.LINGNOTE_KV.get(`pro:${userId}`);
    isPro = proStatus === 'true';
  }

  // 4. Select prompt
  const prompt = isPro
    ? proPrompt(req.text, req.lang)
    : freePrompt(req.text, req.lang);

  // 5. Call Gemini API
  const genAI = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const result = await genAI.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: 0.3,
      maxOutputTokens: 1000,
    },
  });

  const responseText = result.text || '';

  // 6. Parse JSON from Gemini response
  let parsed: any;
  try {
    const jsonStr = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    parsed = {
      translation: responseText,
      tokens: [],
    };
  }

  // 7. Increment usage count (async, don't block)
  env.LINGNOTE_KV.put(usageKey, String(currentUsage + 1), {
    expirationTtl: 86400,
  });

  return {
    ...parsed,
    isPro,
    usage: { current: currentUsage + 1, limit: quotaLimit },
  };
}

/** Verify Google ID token and return user ID */
async function verifyToken(token: string, clientId: string): Promise<string> {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${token}`
  );
  if (!response.ok) {
    throw new Error('Invalid Google token');
  }
  const payload: any = await response.json();

  if (payload.aud !== clientId) {
    throw new Error('Token audience mismatch');
  }

  return payload.sub;
}
