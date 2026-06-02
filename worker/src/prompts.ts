// prompts.ts — Gemini prompt templates for free vs Pro

export function freePrompt(text: string, lang: 'ja' | 'ko'): string {
  const language = lang === 'ja' ? 'Japanese' : 'Korean';
  return `Analyze the following ${language} text: "${text}"

Return a JSON object with this exact structure (no markdown, no extra text):
{
  "translation": "Chinese translation",
  "tokens": [
    {"text": "original word", "pos": "part of speech", "reading": "pronunciation"}
  ]
}

For Japanese, use hiragana for reading. For Korean, use hangul for reading.
Part of speech should be in Chinese (名詞, 動詞, 助詞, etc for Japanese; 명사, 동사, 조사 etc for Korean).`;
}

export function proPrompt(text: string, lang: 'ja' | 'ko'): string {
  const language = lang === 'ja' ? 'Japanese' : 'Korean';
  return `Analyze the following ${language} text in depth: "${text}"

Return a JSON object with this exact structure (no markdown, no extra text):
{
  "translation": "Chinese translation with detailed explanation",
  "tokens": [
    {"text": "original word", "pos": "part of speech in Chinese", "reading": "pronunciation"}
  ],
  "structure": {
    "subject": "subject of the sentence (or '省略' if omitted)",
    "predicate": "predicate",
    "modifiers": ["modifier1", "modifier2"]
  },
  "grammarPoints": [
    {
      "pattern": "grammar pattern",
      "level": "JLPT level (N1-N5) or TOPIK level",
      "explanation": "detailed explanation in Chinese",
      "comparison": "similar grammar comparison in Chinese",
      "example": "another example sentence"
    }
  ]
}

For Japanese, use JLPT levels (N1-N5). For Korean, use TOPIK levels.
Be thorough with grammar points — explain the nuance and usage.`;
}
