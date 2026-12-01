import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const appLocales = {
  es: readJson(new URL('../src/locales/es.json', import.meta.url)),
  en: readJson(new URL('../src/locales/en.json', import.meta.url)),
};

const finElementsLocales = readJson(require.resolve('fin-elements/locales.json'));

const merged = {
  es: { ...finElementsLocales.es, ...appLocales.es },
  en: { ...finElementsLocales.en, ...appLocales.en },
};

const outputDir = new URL('../public/locales/', import.meta.url);
mkdirSync(outputDir, { recursive: true });
writeFileSync(new URL('locales.json', outputDir), `${JSON.stringify(merged, null, 2)}\n`);

console.log('Generated public/locales/locales.json');
