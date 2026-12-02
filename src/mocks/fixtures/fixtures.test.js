import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_CODE } from '../../config/demo.js';
import { getMockState, resetMockState } from './index.js';
import { DEMO_USER, maskDestination } from './users.js';

describe('fixtures', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('is reproducible across resets', () => {
    const first = getMockState();
    resetMockState();
    const second = getMockState();

    expect(second).toEqual(first);
  });

  it('contains fictional account numbers only', () => {
    const { accounts } = getMockState();

    expect(accounts.length).toBeGreaterThan(0);
    for (const account of accounts) {
      expect(account.number).toMatch(/^9999\d{12}$/);
    }
  });

  it('documents the demo credentials exactly as the fixtures define them', () => {
    const readme = readFileSync(join(process.cwd(), 'README.md'), 'utf8');
    const demoSection = readme.slice(readme.indexOf('## Demo credentials'));

    expect(demoSection).toContain(DEMO_USER.document);
    expect(demoSection).toContain(DEMO_CODE);
    expect(demoSection).toContain(DEMO_USER.name);
    expect(maskDestination(DEMO_USER.phone)).toBe('+57 ••• ••• 1234');
  });

  it('contains people, accounts and movements', () => {
    const state = getMockState();

    expect(state.people.length).toBeGreaterThan(0);
    expect(state.movements.length).toBeGreaterThan(0);
    expect(state.movements[0]).toHaveProperty('accountId');
  });
});
