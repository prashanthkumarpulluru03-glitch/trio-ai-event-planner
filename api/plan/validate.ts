import {
  handleValidatePlanRequest,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from '../../server/handlers.ts';

export default async function handler(req: NodeHttpRequest, res: NodeHttpResponse): Promise<void> {
  await handleValidatePlanRequest(req, res);
}
