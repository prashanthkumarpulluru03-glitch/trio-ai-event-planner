import type {
  AgentActivityEntry,
  AgentCardStatus,
  DevilsAdvocateOutput,
  EventInput,
  EventPlanResult,
  MastermindOutput,
  ProgrammaticValidationReport,
  WorkhorseOutput,
} from '../shared/types.ts';

export type ClientStreamEvent =
  | { type: 'agent_status'; agent: 'mastermind' | 'workhorse' | 'devils_advocate'; status: AgentCardStatus; message: string; round: number }
  | { type: 'log'; entry: AgentActivityEntry }
  | { type: 'mastermind_output'; output: MastermindOutput }
  | { type: 'workhorse_output'; round: number; output: WorkhorseOutput; validation: ProgrammaticValidationReport }
  | { type: 'auditor_output'; round: number; output: DevilsAdvocateOutput; combinedCriticalCount: number }
  | { type: 'complete'; result: EventPlanResult }
  | { type: 'error'; message: string };

export async function streamEventPlanGeneration(
  input: EventInput,
  onEvent: (event: ClientStreamEvent) => void,
  signal?: AbortSignal
): Promise<EventPlanResult> {
  const response = await fetch('/api/plan/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) errorMessage = payload.error;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(errorMessage);
  }

  if (!response.body) {
    throw new Error('Server did not return a readable response stream.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: EventPlanResult | null = null;
  let streamError: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const jsonText = line.slice(5).trim();
        if (!jsonText) continue;

        let parsed: ClientStreamEvent;
        try {
          parsed = JSON.parse(jsonText) as ClientStreamEvent;
        } catch {
          continue;
        }

        onEvent(parsed);

        if (parsed.type === 'complete') {
          finalResult = parsed.result;
        } else if (parsed.type === 'error') {
          streamError = parsed.message;
        }
      }
    }
  }

  if (streamError) {
    throw new Error(streamError);
  }

  if (!finalResult) {
    throw new Error('Generation stream ended before producing a complete event plan.');
  }

  return finalResult;
}
