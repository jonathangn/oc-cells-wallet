import { describe, expect, it } from 'vitest';
import en from './en.json';
import es from './es.json';

describe('locale parity', () => {
  it('has the same keys in Spanish and English', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });

  it('has no empty translations', () => {
    for (const catalog of [es, en]) {
      for (const [key, value] of Object.entries(catalog)) {
        expect(value, key).toBeTruthy();
      }
    }
  });
});
