import {
  handleVerifyOtp,
  type ServerlessRequest,
  type ServerlessResponse,
} from '../_lib/authCore.js';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  await handleVerifyOtp(req, res);
}
