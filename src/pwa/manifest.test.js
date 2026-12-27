import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Reads a repository file.
 *
 * @param {string} relativePath Path from the repository root.
 * @returns {Buffer}
 */
function readFile(relativePath) {
  return readFileSync(resolve(ROOT, relativePath));
}

/**
 * Reads a repository file relative to this test.
 *
 * @param {string} relativePath Path from the repository root.
 * @returns {string}
 */
function readText(relativePath) {
  return readFile(relativePath).toString('utf8');
}

/**
 * Reads the width and height from a PNG IHDR chunk.
 *
 * @param {Buffer} buffer PNG bytes.
 * @returns {{width: number, height: number}}
 */
function readPngSize(buffer) {
  expect([...buffer.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(buffer.toString('ascii', 12, 16)).toBe('IHDR');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

/**
 * Finds an icon in the manifest by declared size and purpose.
 *
 * @param {Array<Record<string, string>>} icons Manifest icons.
 * @param {string} sizes Declared sizes, for example "192x192".
 * @param {string} purpose Expected purpose token.
 * @returns {Record<string, string>|undefined}
 */
function findIcon(icons, sizes, purpose) {
  return icons.find(
    (icon) =>
      icon.sizes === sizes &&
      String(icon.purpose ?? 'any')
        .split(/\s+/)
        .includes(purpose),
  );
}

const manifest = JSON.parse(readText('public/manifest.webmanifest'));
const indexHtml = readText('index.html');
const packageJson = JSON.parse(readText('package.json'));
const viteConfig = readText('vite.config.js');

describe('PWA manifest', () => {
  it('declares the required manifest fields and token colors', () => {
    expect(manifest).toMatchObject({
      name: 'Cells Wallet',
      short_name: expect.any(String),
      lang: 'es',
      display: 'standalone',
      id: './',
      start_url: './',
      scope: './',
      theme_color: '#1d4ed8',
      background_color: '#f8fafc',
    });
    expect(manifest.short_name.length).toBeGreaterThan(0);
    expect(manifest.prefer_related_applications ?? false).toBe(false);
  });

  it('keeps every icon src relative to the manifest', () => {
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBe(3);

    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('/')).toBe(false);
      expect(icon.src).toMatch(/^icons\/[a-z0-9-]+\.png$/);
      expect(icon.type).toBe('image/png');
    }

    expect(findIcon(manifest.icons, '192x192', 'any')).toBeDefined();
    expect(findIcon(manifest.icons, '512x512', 'any')).toBeDefined();
    expect(findIcon(manifest.icons, '512x512', 'maskable')).toBeDefined();
  });

  it('has every declared icon on disk with the declared size', () => {
    for (const icon of manifest.icons) {
      const buffer = readFile(`public/${icon.src}`);
      const size = readPngSize(buffer);
      const [width, height] = icon.sizes.split('x').map(Number);

      expect(size, icon.src).toEqual({ width, height });
    }
  });

  it('declares an apple-touch-icon of 180x180 and the file has that size', () => {
    expect(indexHtml).toMatch(
      /<link[^>]*rel="apple-touch-icon"[^>]*sizes="180x180"[^>]*href="\/icons\/apple-touch-icon\.png"[^>]*>/,
    );

    const buffer = readFile('public/icons/apple-touch-icon.png');
    expect(readPngSize(buffer)).toEqual({ width: 180, height: 180 });
  });

  it('links the manifest, the favicon and both theme colors from index.html', () => {
    expect(indexHtml).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml" />');
    expect(indexHtml).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(indexHtml).toContain(
      '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#1d4ed8" />',
    );
    expect(indexHtml).toContain(
      '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#60a5fa" />',
    );
  });

  it('does not declare PWA or service-worker plugins in package.json or vite.config.js', () => {
    const dependencyNames = [
      ...Object.keys(packageJson.dependencies ?? {}),
      ...Object.keys(packageJson.devDependencies ?? {}),
      ...Object.keys(packageJson.optionalDependencies ?? {}),
    ];

    const suspiciousDependency = dependencyNames.find((name) =>
      /vite-plugin-pwa|workbox|service[-_]?worker/i.test(name),
    );
    expect(suspiciousDependency).toBeUndefined();
    expect(viteConfig).not.toMatch(/vite-plugin-pwa|workbox|service[-_]?worker/i);
  });
});
