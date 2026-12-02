import { beforeEach, describe, expect, it } from 'vitest';
import { announce } from './announcer.js';

describe('announcer', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div id="cw-announcer" aria-live="polite" role="status" aria-atomic="true"></div>';
  });

  it('writes polite announcements into the polite region', () => {
    announce('Guardado');

    const region = document.getElementById('cw-announcer');
    expect(region.getAttribute('role')).toBe('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toBe('Guardado');
  });

  it('announces errors assertively with an alert role', () => {
    announce('Código incorrecto. Te quedan 2 intentos.', { politeness: 'assertive' });

    const region = document.getElementById('cw-announcer');
    expect(region.getAttribute('role')).toBe('alert');
    expect(region.getAttribute('aria-live')).toBe('assertive');
    expect(region.textContent).toContain('2 intentos');
  });

  it('returns to a polite region after an alert', () => {
    announce('Error', { politeness: 'assertive' });
    announce('Ya puedes reenviar el código.');

    const region = document.getElementById('cw-announcer');
    expect(region.getAttribute('role')).toBe('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toBe('Ya puedes reenviar el código.');
  });

  it('does nothing when the region is absent', () => {
    document.body.innerHTML = '';
    expect(() => announce('Sin región')).not.toThrow();
  });

  it('accepts an explicit document', () => {
    const other = document.implementation.createHTMLDocument('other');
    const region = other.createElement('div');
    region.id = 'cw-announcer';
    other.body.appendChild(region);

    announce('En otro documento', { doc: other });

    expect(region.textContent).toBe('En otro documento');
  });
});
