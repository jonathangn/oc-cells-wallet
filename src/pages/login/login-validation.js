/**
 * A document is valid when it is exactly ten decimal digits.
 *
 * @param {string} document
 * @returns {boolean}
 */
export function isValidDocument(document) {
  return /^\d{10}$/.test(String(document ?? ''));
}
