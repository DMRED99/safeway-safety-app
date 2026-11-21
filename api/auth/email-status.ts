import {
  handleEmailStatus,
  type ServerlessRequest,
  type ServerlessResponse,
} from '../_lib/authCore.js';

export default function handler(req: ServerlessRequest, res: ServerlessResponse) {
  handleEmailStatus(req, res);
}
