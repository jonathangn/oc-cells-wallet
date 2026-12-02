/**
 * Writes a message into the global polite live region so screen readers announce it.
 *
 * @param {string} message
 * @param {Document} [doc]
 * @returns {void}
 */
export function announce(message, doc = document) {
  const region = doc.getElementById('cw-announcer');
  if (!region) {
    return;
  }
  region.textContent = '';
  region.textContent = message;
}
