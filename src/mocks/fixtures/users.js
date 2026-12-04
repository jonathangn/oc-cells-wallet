import { DEMO_CODE } from '../../config/demo.js';

/**
 * Fictional people used by the simulator. Documents and phone numbers are made
 * up and do not belong to real people.
 */
export const USERS = [
  {
    id: 'p-001',
    name: 'Ana Pérez',
    document: '1000000001',
    phone: '+57 300 000 1234',
  },
  {
    id: 'p-002',
    name: 'Bruno Díaz',
    document: '1000000002',
    phone: '+57 300 000 1235',
  },
];

export const DEMO_USER = USERS[0];
export const DEMO_OTP = DEMO_CODE;

/**
 * Masks a phone number, keeping only the last four digits.
 *
 * @param {string} phone
 * @returns {string}
 */
export function maskDestination(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return `+57 ••• ••• ${digits.slice(-4)}`;
}

/**
 * Finds a fictional user by document.
 *
 * @param {string} document
 * @returns {(typeof USERS)[number]|null}
 */
export function findUserByDocument(document) {
  return USERS.find((user) => user.document === document) ?? null;
}
