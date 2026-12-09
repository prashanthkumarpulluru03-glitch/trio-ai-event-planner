import {
  handleGeneratePlanRequest,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from '../../server/handlers.ts';

export const maxDuration = 60;

export default async function handler(req: NodeHttpRequest, res: NodeHttpResponse): Promise<void> {
  await handleGeneratePlanRequest(req, res);
}
