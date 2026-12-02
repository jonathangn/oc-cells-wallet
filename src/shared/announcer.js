/**
 * Writes a message into the global live region so screen readers announce it.
 * A polite announcement waits for a pause; an assertive one interrupts and is
 * reserved for errors the spec requires as an alert.
 *
 * @param {string} message
 * @param {{politeness?: 'polite'|'assertive', doc?: Document}} [options]
 * @returns {void}
 */
export function announce(message, { politeness = 'polite', doc = document } = {}) {
  const region = doc.getElementById('cw-announcer');
  if (!region) {
    return;
  }

  if (politeness === 'assertive') {
    region.setAttribute('role', 'alert');
    region.setAttribute('aria-live', 'assertive');
  } else {
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
  }

  region.textContent = '';
  region.textContent = message;
}
