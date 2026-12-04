/**
 * Channel that carries the account chosen on the dashboard, so the transfer page
 * can preselect it as the origin. The value is `{ accountId }`.
 */
export const SELECTED_ACCOUNT_CHANNEL = 'ch-selected-account';

/**
 * Picks the account to select from a remembered id and the available accounts.
 *
 * The remembered id wins only when it still exists; otherwise the first account
 * is used, so a list that changed elsewhere never leaves the page without a
 * selection. Returns null when there are no accounts at all.
 *
 * @template {{id: string}} T
 * @param {{accountId?: string|null} | null | undefined} remembered
 * @param {T[]} accounts
 * @returns {T|null}
 */
export function resolveSelectedAccount(remembered, accounts) {
  if (!accounts || accounts.length === 0) {
    return null;
  }
  const rememberedId = remembered?.accountId;
  if (rememberedId) {
    const match = accounts.find((account) => account.id === rememberedId);
    if (match) {
      return match;
    }
  }
  return accounts[0];
}
