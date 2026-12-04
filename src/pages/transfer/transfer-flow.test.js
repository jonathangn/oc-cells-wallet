import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataError } from '../../data/errors.js';
import {
  createTransferFlow,
  formatTransferLimit,
  isEligibleSource,
  NOTE_MAX_LENGTH,
} from './transfer-flow.js';

const ACCOUNTS = [
  { id: 'a-001', name: 'Cuenta de ahorros', type: 'savings', balance: '2350000' },
  { id: 'a-002', name: 'Cuenta corriente', type: 'checking', balance: '890000' },
  { id: 'a-003', name: 'Tarjeta de crédito', type: 'credit-card', balance: '120000' },
];

/**
 * Builds a flow with a fake transfer manager.
 *
 * @param {{create?: (input: Record<string, unknown>, options: {idempotencyKey: string}) => Promise<Record<string, unknown>>}} [options]
 * @returns {ReturnType<typeof createTransferFlow> & {transfersManager: object}}
 */
function createFlow({ create = vi.fn(async () => ({ id: 'TRF-1', reference: 'TRF-1' })) } = {}) {
  const transfersManager = { create };
  const flow = createTransferFlow({
    accounts: () => ACCOUNTS,
    accountsManager: { findCached: (id) => ACCOUNTS.find((account) => account.id === id) ?? null },
    transfersManager,
    createKey: () => 'key-1',
  });
  return Object.assign(flow, { transfersManager });
}

/**
 * Fills a valid transfer through step 2.
 *
 * @param {ReturnType<typeof createFlow>} flow
 * @param {{amount?: string, destinationType?: string, destinationId?: string}} [options]
 * @returns {void}
 */
function fillFlow(
  flow,
  { amount = '100000', destinationType = 'beneficiary', destinationId = 'b-001' } = {},
) {
  flow.setSource('a-001');
  flow.setAmount(amount);
  flow.next();
  flow.setDestination(destinationType, destinationId);
  flow.next();
}

describe('transfer flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts on step 1 with empty values', () => {
    const flow = createFlow();

    expect(flow.getState()).toMatchObject({
      step: 1,
      sourceAccountId: null,
      amount: '',
      destinationId: null,
      stage: 'form',
    });
  });

  it('only allows savings and checking as origin', () => {
    expect(isEligibleSource(ACCOUNTS[0])).toBe(true);
    expect(isEligibleSource(ACCOUNTS[1])).toBe(true);
    expect(isEligibleSource(ACCOUNTS[2])).toBe(false);
  });

  it('advances from step 1 to 2 with valid data', () => {
    const flow = createFlow();
    flow.setSource('a-001');
    flow.setAmount('100000');

    expect(flow.next()).toBe(true);
    expect(flow.getState().step).toBe(2);
  });

  it('requires a source', () => {
    const flow = createFlow();
    flow.setAmount('100000');

    expect(flow.next()).toBe(false);
    expect(flow.getState().errors.source).toBe('cw.transfer.source.required');
  });

  it('requires an amount', () => {
    const flow = createFlow();
    flow.setSource('a-001');

    expect(flow.next()).toBe(false);
    expect(flow.getState().errors.amount).toBe('cw.transfer.amount.required');
  });

  it('rejects an amount below the minimum', () => {
    const flow = createFlow();
    flow.setSource('a-001');
    flow.setAmount('500');

    expect(flow.next()).toBe(false);
    expect(flow.getState().errors.amount).toBe('cw.transfer.amount.invalid');
  });

  it('rejects an amount over the balance without revealing it', () => {
    const flow = createFlow();
    flow.setSource('a-002');
    flow.setAmount('900000');

    expect(flow.next()).toBe(false);
    const { errors } = flow.getState();
    expect(errors.amount).toBe('cw.transfer.amount.insufficient');
    expect(JSON.stringify(errors)).not.toContain('890000');
  });

  it('requires a destination on step 2', () => {
    const flow = createFlow();
    flow.setSource('a-001');
    flow.setAmount('100000');
    flow.next();

    expect(flow.next()).toBe(false);
    expect(flow.getState().errors.destination).toBe('cw.transfer.destination.required');
  });

  it('limits the note to the documented length', () => {
    const flow = createFlow();
    flow.setNote('x'.repeat(80));

    expect(flow.getState().note).toHaveLength(NOTE_MAX_LENGTH);
  });

  it('goes back keeping the values and cannot skip forward', () => {
    const flow = createFlow();
    fillFlow(flow);
    expect(flow.getState().step).toBe(3);

    flow.back();
    expect(flow.getState()).toMatchObject({
      step: 2,
      sourceAccountId: 'a-001',
      amount: '100000',
      destinationId: 'b-001',
    });

    flow.goToStep(3);
    expect(flow.getState().step).toBe(3);
  });

  it('reaches step 3 with a summary-ready state', () => {
    const flow = createFlow();
    fillFlow(flow);

    expect(flow.getState()).toMatchObject({
      step: 3,
      sourceAccountId: 'a-001',
      amount: '100000',
      destinationType: 'beneficiary',
      destinationId: 'b-001',
    });
  });

  it('submits with an idempotency key and finishes', async () => {
    const flow = createFlow();
    fillFlow(flow);

    await flow.submit();

    expect(flow.transfersManager.create).toHaveBeenCalledWith(
      expect.objectContaining({ sourceAccountId: 'a-001', amount: '100000' }),
      { idempotencyKey: 'key-1' },
    );
    expect(flow.getState()).toMatchObject({ stage: 'done', sendState: 'idle' });
  });

  it('ignores a second activation while submitting', async () => {
    let resolveCreate;
    const create = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const flow = createFlow({ create });
    fillFlow(flow);

    const first = flow.submit();
    const second = flow.submit();
    resolveCreate({ id: 'TRF-1' });
    await Promise.all([first, second]);

    expect(create).toHaveBeenCalledOnce();
  });

  it('reuses the same key on a retry after a network failure', async () => {
    const create = vi
      .fn()
      .mockRejectedValueOnce(new DataError('network-error'))
      .mockResolvedValueOnce({ id: 'TRF-1' });
    const flow = createFlow({ create });
    fillFlow(flow);

    await flow.submit();
    expect(flow.getState()).toMatchObject({ networkError: true, step: 3 });

    await flow.retry();

    const keys = create.mock.calls.map((call) => call[1].idempotencyKey);
    expect(keys[0]).toBe(keys[1]);
    expect(flow.getState().stage).toBe('done');
  });

  it('uses a new key after the data changes', async () => {
    const create = vi
      .fn()
      .mockRejectedValueOnce(new DataError('network-error'))
      .mockResolvedValueOnce({ id: 'TRF-1' });
    let counter = 0;
    const transfersManager = { create };
    const flow = createTransferFlow({
      accounts: () => ACCOUNTS,
      accountsManager: { findCached: (id) => ACCOUNTS.find((a) => a.id === id) ?? null },
      transfersManager,
      createKey: () => `key-${++counter}`,
    });
    fillFlow(flow);

    await flow.submit();
    flow.back();
    flow.setAmount('200000');
    flow.next();
    await flow.submit();

    const keys = create.mock.calls.map((call) => call[1].idempotencyKey);
    expect(keys[0]).not.toBe(keys[1]);
  });

  describe('business errors', () => {
    /**
     * @param {string} serverCode
     * @param {Record<string, unknown>} [details]
     * @returns {Promise<ReturnType<typeof createFlow>>}
     */
    async function failWith(serverCode, details = {}) {
      const flow = createFlow({
        create: vi.fn(async () => {
          throw new DataError('client-error', { status: 422, serverCode, details });
        }),
      });
      fillFlow(flow, { amount: '100000' });
      await flow.submit();
      return flow;
    }

    it('returns to step 1 for insufficient funds', async () => {
      const flow = await failWith('insufficient-funds');

      expect(flow.getState()).toMatchObject({
        step: 1,
        errors: { amount: 'cw.transfer.amount.insufficient' },
        amount: '100000',
      });
    });

    it('returns to step 1 with the limit for limit-exceeded', async () => {
      const flow = await failWith('limit-exceeded', { limit: 5000000 });

      expect(flow.getState()).toMatchObject({
        step: 1,
        errors: { amount: 'cw.transfer.amount.limit' },
        limit: 5000000,
      });
      expect(formatTransferLimit(5000000)).toContain('5.000.000');
    });

    it('returns to step 2 for an unavailable destination', async () => {
      const flow = await failWith('invalid-destination');

      expect(flow.getState()).toMatchObject({
        step: 2,
        errors: { destination: 'cw.transfer.destination.invalid' },
        amount: '100000',
      });
    });

    it('returns to step 2 for the same account', async () => {
      const flow = await failWith('same-account');

      expect(flow.getState()).toMatchObject({
        step: 2,
        errors: { destination: 'cw.transfer.destination.same' },
      });
    });
  });

  it('stays on step 3 with a retry after a server error', async () => {
    const flow = createFlow({
      create: vi.fn(async () => {
        throw new DataError('server-error', { status: 500 });
      }),
    });
    fillFlow(flow);

    await flow.submit();

    expect(flow.getState()).toMatchObject({ step: 3, networkError: true, stage: 'form' });
  });

  it('resets to an empty step 1 after finishing', async () => {
    const flow = createFlow();
    fillFlow(flow);
    await flow.submit();

    flow.reset();

    expect(flow.getState()).toMatchObject({
      step: 1,
      sourceAccountId: null,
      amount: '',
      destinationId: null,
      stage: 'form',
      result: null,
    });
  });

  it('notifies subscribers on every change', () => {
    const flow = createFlow();
    const listener = vi.fn();
    const unsubscribe = flow.subscribe(listener);

    flow.setAmount('100000');
    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
    flow.setAmount('200000');
    expect(listener).toHaveBeenCalledOnce();
  });
});
