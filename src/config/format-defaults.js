import { setFormatDefaults } from 'fin-elements';
import { getConfig } from './app-config.js';

/**
 * Applies the regional format from appConfig to every fin-elements component.
 * Loaded lazily so the fin-elements root entry (and its component registration)
 * stays out of the main bundle.
 *
 * @returns {{locale: string, currency: string}} The effective format.
 */
export function applyFormatDefaults() {
  const { locale, currency } = getConfig();
  return setFormatDefaults({ locale, currency });
}
