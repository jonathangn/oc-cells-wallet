export const MIN_AMOUNT = 1000;
export const TRANSFER_LIMIT = 5000000;
export const NOTE_MAX_LENGTH = 40;
export const ELIGIBLE_SOURCE_TYPES = Object.freeze(['savings', 'checking']);

/**
 * Business errors mapped to the step and the message they show, per design
 * decision 3.3. Errors without a business code stay on step 3 as a network or
 * server failure with a retry.
 */
const BUSINESS_ERRORS = Object.freeze({
  'insufficient-funds': { step: 1, field: 'amount', messageKey: 'cw.transfer.amount.insufficient' },
  'invalid-amount': { step: 1, field: 'amount', messageKey: 'cw.transfer.amount.invalid' },
  'invalid-source': { step: 1, field: 'amount', messageKey: 'cw.transfer.amount.invalid' },
  'limit-exceeded': { step: 1, field: 'amount', messageKey: 'cw.transfer.amount.limit' },
  'invalid-destination': {
    step: 2,
    field: 'destination',
    messageKey: 'cw.transfer.destination.invalid',
  },
  'same-account': { step: 2, field: 'destination', messageKey: 'cw.transfer.destination.same' },
});

/**
 * Whether a transfer may start from an account of the given type.
 *
 * @param {{type?: string}} account
 * @returns {boolean}
 */
export function isEligibleSource(account) {
  return ELIGIBLE_SOURCE_TYPES.includes(String(account?.type));
}

/**
 * Formats a COP amount for a message.
 *
 * @param {number|string} amount
 * @returns {string}
 */
function formatLimit(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

/**
 * Returns the balance of an account as a number, or null when unknown.
 *
 * @param {{balance?: string}|null|undefined} account
 * @returns {number|null}
 */
function balanceOf(account) {
  if (!account || account.balance === undefined) {
    return null;
  }
  const value = Number(account.balance);
  return Number.isFinite(value) ? value : null;
}

/**
 * Pure state machine behind the transfer flow, without DOM.
 *
 * States: `step1` → `step2` → `step3` → `submitting` → `done`, with business
 * errors returning to a step. Every field lives here so the page can go back and
 * forth without losing values.
 *
 * @param {{
 *   accounts: () => Array<Record<string, unknown>>,
 *   accountsManager?: {findCached?: (id: string) => Record<string, unknown>|null},
 *   transfersManager: {create: (input: Record<string, unknown>, options: {idempotencyKey: string}) => Promise<Record<string, unknown>>},
 *   createKey?: () => string,
 *   now?: () => number,
 * }} options
 * @returns {{
 *   getState: () => Record<string, unknown>,
 *   subscribe: (listener: (state: Record<string, unknown>) => void) => () => void,
 *   goToStep: (step: number) => void,
 *   setSource: (id: string) => void,
 *   setAmount: (value: string) => void,
 *   setDestination: (type: 'own'|'beneficiary', id: string) => void,
 *   setNote: (note: string) => void,
 *   next: () => boolean,
 *   back: () => void,
 *   submit: () => Promise<void>,
 *   retry: () => Promise<void>,
 *   reset: () => void,
 *   markDirty: () => void,
 * }}
 */
export function createTransferFlow({
  accounts,
  accountsManager = {},
  transfersManager,
  createKey = () => globalThis.crypto.randomUUID(),
}) {
  /** @type {Set<(state: Record<string, unknown>) => void>} */
  const listeners = new Set();
  /** @type {{step: number, sourceAccountId: string|null, amount: string, destinationType: 'own'|'beneficiary'|null, destinationId: string|null, note: string, errors: Record<string, string>, sendState: 'idle'|'submitting', result: Record<string, unknown>|null, networkError: boolean, touched: boolean, stage: 'form'|'done', idempotencyKey: string|null}} */
  let state = freshState();

  /**
   * @returns {typeof state}
   */
  function freshState() {
    return {
      step: 1,
      sourceAccountId: null,
      amount: '',
      destinationType: null,
      destinationId: null,
      note: '',
      errors: {},
      sendState: 'idle',
      result: null,
      networkError: false,
      touched: false,
      stage: 'form',
      idempotencyKey: null,
    };
  }

  /**
   * @returns {void}
   */
  function notify() {
    for (const listener of [...listeners]) {
      listener(state);
    }
  }

  /**
   * @param {Partial<typeof state>} patch
   * @returns {void}
   */
  function update(patch) {
    state = { ...state, ...patch };
    notify();
  }

  /**
   * Any edit changes the data, so the key for the next attempt must be new and
   * the exit guard becomes active.
   *
   * @returns {void}
   */
  function touch() {
    state.idempotencyKey = null;
    state.touched = true;
  }

  /**
   * @returns {Record<string, unknown>|null}
   */
  function sourceAccount() {
    return accounts().find((account) => account.id === state.sourceAccountId) ?? null;
  }

  /**
   * Whether the account has a known balance that the amount exceeds.
   *
   * @param {string} amount
   * @returns {boolean}
   */
  function exceedsBalance(amount) {
    const account = sourceAccount();
    const balance = balanceOf(account ?? accountsManager.findCached?.(state.sourceAccountId));
    return balance !== null && Number(amount) > balance;
  }

  /**
   * @returns {Record<string, string>}
   */
  function validateStep1() {
    /** @type {Record<string, string>} */
    const errors = {};
    if (!state.sourceAccountId) {
      errors.source = 'cw.transfer.source.required';
    }
    const amount = Number(state.amount);
    if (!state.amount) {
      errors.amount = 'cw.transfer.amount.required';
    } else if (!Number.isFinite(amount) || amount < MIN_AMOUNT) {
      errors.amount = 'cw.transfer.amount.invalid';
    } else if (exceedsBalance(state.amount)) {
      errors.amount = 'cw.transfer.amount.insufficient';
    }
    return errors;
  }

  /**
   * @returns {Record<string, string>}
   */
  function validateStep2() {
    /** @type {Record<string, string>} */
    const errors = {};
    if (!state.destinationId) {
      errors.destination = 'cw.transfer.destination.required';
    }
    return errors;
  }

  return {
    /**
     * @returns {typeof state}
     */
    getState() {
      return state;
    },

    /**
     * @param {(state: typeof state) => void} listener
     * @returns {() => void}
     */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /**
     * @param {number} step
     * @returns {void}
     */
    goToStep(step) {
      if (state.stage !== 'form') {
        return;
      }
      update({ step });
    },

    /**
     * @param {string} id
     * @returns {void}
     */
    setSource(id) {
      touch();
      update({ sourceAccountId: id, errors: { ...state.errors, source: '' } });
    },

    /**
     * @param {string} value
     * @returns {void}
     */
    setAmount(value) {
      touch();
      update({ amount: value, errors: { ...state.errors, amount: '' } });
    },

    /**
     * @param {'own'|'beneficiary'} type
     * @param {string} id
     * @returns {void}
     */
    setDestination(type, id) {
      touch();
      update({
        destinationType: type,
        destinationId: id,
        errors: { ...state.errors, destination: '' },
      });
    },

    /**
     * @param {string} note
     * @returns {void}
     */
    setNote(note) {
      touch();
      update({ note: note.slice(0, NOTE_MAX_LENGTH) });
    },

    /**
     * Moves forward when the current step is valid. Steps can never be skipped.
     *
     * @returns {boolean}
     */
    next() {
      if (state.step === 1) {
        const errors = validateStep1();
        if (Object.keys(errors).length > 0) {
          update({ errors });
          return false;
        }
        update({ step: 2, errors: {} });
        return true;
      }

      if (state.step === 2) {
        const errors = validateStep2();
        if (Object.keys(errors).length > 0) {
          update({ errors });
          return false;
        }
        // A new confirmation always gets a fresh key.
        state.idempotencyKey = null;
        update({ step: 3, errors: {} });
        return true;
      }

      return false;
    },

    /**
     * @returns {void}
     */
    back() {
      if (state.step > 1 && state.stage === 'form') {
        update({ step: state.step - 1, errors: {}, networkError: false });
      }
    },

    /**
     * @returns {void}
     */
    markDirty() {
      state.touched = true;
    },

    /**
     * Sends the transfer once. A second activation while submitting is ignored,
     * and the key is reused on retries until the data changes.
     *
     * @returns {Promise<void>}
     */
    async submit() {
      if (state.sendState === 'submitting' || state.stage === 'done') {
        return;
      }
      if (!state.idempotencyKey) {
        state.idempotencyKey = createKey();
      }
      const key = state.idempotencyKey;
      update({ sendState: 'submitting', networkError: false });

      try {
        const result = await transfersManager.create(
          {
            sourceAccountId: state.sourceAccountId,
            destination: {
              type: state.destinationType ?? 'beneficiary',
              id: state.destinationId,
            },
            amount: state.amount,
            note: state.note,
          },
          { idempotencyKey: key },
        );
        update({ sendState: 'idle', stage: 'done', result, touched: false, errors: {} });
      } catch (error) {
        const business = BUSINESS_ERRORS[String(error?.serverCode ?? '')];
        if (business) {
          update({
            sendState: 'idle',
            step: business.step,
            errors: { [business.field]: business.messageKey },
            limit:
              error?.serverCode === 'limit-exceeded'
                ? Number(error?.details?.limit ?? TRANSFER_LIMIT)
                : undefined,
          });
          return;
        }
        update({ sendState: 'idle', networkError: true });
      }
    },

    /**
     * Retries the last sending attempt with the same key.
     *
     * @returns {Promise<void>}
     */
    async retry() {
      return this.submit();
    },

    /**
     * Starts over with empty fields.
     *
     * @returns {void}
     */
    reset() {
      state = freshState();
      notify();
    },
  };
}

/**
 * Formats the per-transfer limit for a message.
 *
 * @param {number} [limit]
 * @returns {string}
 */
export function formatTransferLimit(limit = TRANSFER_LIMIT) {
  return formatLimit(limit);
}
