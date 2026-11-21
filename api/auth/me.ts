import {
  handleMe,
  type ServerlessRequest,
  type ServerlessResponse,
} from '../_lib/authCore.js';

export default function handler(req: ServerlessRequest, res: ServerlessResponse) {
  handleMe(req, res);
}
