import { http } from 'msw';
import { getAccountResolver, listAccountsResolver, listTransactionsResolver } from './accounts.js';
import {
  logoutResolver,
  meResolver,
  requestOtpResolver,
  resendOtpResolver,
  verifyOtpResolver,
} from './auth.js';
import { healthResolver } from './health.js';
import { createTransferResolver, listBeneficiariesResolver } from './transfers.js';

export const handlers = [
  http.get('*/api/v1/health', healthResolver),
  http.post('*/api/v1/auth/otp/request', requestOtpResolver),
  http.post('*/api/v1/auth/otp/verify', verifyOtpResolver),
  http.post('*/api/v1/auth/otp/resend', resendOtpResolver),
  http.post('*/api/v1/auth/logout', logoutResolver),
  http.get('*/api/v1/auth/me', meResolver),
  http.get('*/api/v1/accounts', listAccountsResolver),
  http.get('*/api/v1/accounts/:id', getAccountResolver),
  http.get('*/api/v1/accounts/:id/transactions', listTransactionsResolver),
  http.get('*/api/v1/beneficiaries', listBeneficiariesResolver),
  http.post('*/api/v1/transfers', createTransferResolver),
];
