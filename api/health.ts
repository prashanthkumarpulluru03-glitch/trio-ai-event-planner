import {
  handleHealthRequest,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from '../server/handlers.ts';

export default function handler(req: NodeHttpRequest, res: NodeHttpResponse): void {
  handleHealthRequest(req, res);
}
