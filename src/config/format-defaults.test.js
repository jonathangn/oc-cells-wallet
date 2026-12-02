import { formatMoney, getFormatConfig } from 'fin-elements';
import { FinAmountInput } from 'fin-elements/fin-amount-input';
import { describe, expect, it } from 'vitest';
import { appConfig } from './app-config.js';
import { applyFormatDefaults } from './format-defaults.js';

describe('regional format defaults', () => {
  it('applies es-CO and COP to fin-elements', () => {
    const effective = applyFormatDefaults();

    expect(effective).toEqual({ locale: 'es-CO', currency: 'COP' });
    expect(getFormatConfig()).toEqual({ locale: 'es-CO', currency: 'COP' });
    expect(appConfig.locale).toBe('es-CO');
    expect(appConfig.currency).toBe('COP');
  });

  it('formats an amount without properties using the app defaults', () => {
    applyFormatDefaults();
    const input = new FinAmountInput();

    const expected = new Intl.NumberFormat('es-CO', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(2350000);

    expect(input.formatConfig).toEqual({ locale: 'es-CO', currency: 'COP' });
    expect(input.formatValue('2350000')).toBe(expected);
    expect(formatMoney('2350000')).toBe(
      new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP' }).format(2350000),
    );
  });
});
