import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please configure your Gemini API key in the Settings > Secrets panel.'
    );
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return /503|502|504|overloaded|temporarily unavailable|ECONNRESET|ETIMEDOUT/i.test(msg);
}

export function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401|API key not valid/i.test(raw)) {
    return 'Gemini API authentication failed. Please verify your API key in the Settings > Secrets panel.';
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return 'Gemini API rate limit or quota was reached. Please wait a moment and try again, or check your quota in Settings > Secrets.';
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return 'Gemini is temporarily experiencing high demand. Please retry in a few seconds.';
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return 'The configured Gemini model could not be found. Please check server model configuration.';
  }
  return raw || 'An unexpected error occurred while communicating with Gemini API.';
}

export interface StructuredJsonOptions {
  systemInstruction: string;
  prompt: string;
  schema: Schema;
  thinkingLevel?: ThinkingLevel;
  maxRetries?: number;
}

export async function generateStructuredJson<T>(options: StructuredJsonOptions): Promise<T> {
  const ai = getGeminiClient();
  const maxRetries = options.maxRetries ?? 3;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: options.prompt,
        config: {
          systemInstruction: options.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: options.schema,
          thinkingConfig: {
            thinkingLevel: options.thinkingLevel ?? ThinkingLevel.LOW,
          },
        },
      });

      const text = response.text?.trim();
      if (!text) {
        throw new Error('Gemini returned an empty response payload.');
      }

      // Strip accidental markdown fences if present
      const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      return JSON.parse(cleaned) as T;
    } catch (err) {
      lastError = err;
      const canRetry = attempt < maxRetries && (isTransientError(err) || err instanceof SyntaxError);
      if (!canRetry) {
        break;
      }
      const delayMs = 1000 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw new Error(formatGeminiError(lastError));
}
