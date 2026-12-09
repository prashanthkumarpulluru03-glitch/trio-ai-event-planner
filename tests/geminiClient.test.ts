import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatGeminiError, getGeminiClient } from '../server/geminiClient.ts';

describe('Gemini client error handling and secret safety', () => {
  it('formats 401/403 authentication errors cleanly without exposing secrets', () => {
    const msg = formatGeminiError(new Error('403 PERMISSION_DENIED: API_KEY_INVALID'));
    assert.match(msg, /authentication failed/i);
    assert.doesNotMatch(msg, /AIza/);
  });

  it('formats 429 quota / rate limit errors cleanly', () => {
    const msg = formatGeminiError(new Error('429 RESOURCE_EXHAUSTED: quota exceeded'));
    assert.match(msg, /rate limit or quota/i);
  });

  it('formats 503 temporary high-demand errors cleanly', () => {
    const msg = formatGeminiError(new Error('{"error":{"code":503,"status":"UNAVAILABLE","message":"high demand"}}'));
    assert.match(msg, /temporarily experiencing high demand/i);
  });

  it('formats 404 unsupported model errors cleanly', () => {
    const msg = formatGeminiError(new Error('404 NOT_FOUND: model not found'));
    assert.match(msg, /model could not be found/i);
  });

  it('throws an explicit configuration error when GEMINI_API_KEY is unset', () => {
    const previousKey = process.env.GEMINI_API_KEY;
    try {
      delete process.env.GEMINI_API_KEY;
      assert.throws(() => getGeminiClient(), /GEMINI_API_KEY is not configured/i);
    } finally {
      if (previousKey !== undefined) {
        process.env.GEMINI_API_KEY = previousKey;
      }
    }
  });
});
