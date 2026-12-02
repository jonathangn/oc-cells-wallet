import { http } from 'msw';
import { healthResolver } from './health.js';

export const handlers = [http.get('*/api/v1/health', healthResolver)];
