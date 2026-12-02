export const PUBLIC_ROUTES = Object.freeze(['login', 'not-found']);
const INTERNAL_ORIGIN = 'http://cells-wallet.internal';

/**
 * Whether a route requires an active session. Everything not explicitly public
 * is private, so a new route is protected by default.
 *
 * @param {string} name
 * @returns {boolean}
 */
export function isPrivateRoute(name) {
  return !PUBLIC_ROUTES.includes(name);
}

/**
 * Returns the path patterns of the private routes.
 *
 * @param {{name: string, path: string|string[]}[]} routes
 * @returns {string[]}
 */
export function privatePatterns(routes) {
  return routes
    .filter((route) => isPrivateRoute(route.name))
    .flatMap((route) => (Array.isArray(route.path) ? route.path : [route.path]));
}

/**
 * Compiles a route pattern with `:name` parameters.
 *
 * @param {string} pattern
 * @returns {{regex: RegExp, names: string[]}}
 */
function compilePattern(pattern) {
  const names = [];
  const source = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        names.push(segment.slice(1));
        return '([^/]+)';
      }
      if (segment === '*') {
        return '.*';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${source}$`), names };
}

/**
 * Matches a path against a pattern and returns its parameters.
 *
 * @param {string} path
 * @param {string} pattern
 * @returns {Record<string, string>|null}
 */
export function matchPattern(path, pattern) {
  const { regex, names } = compilePattern(pattern);
  const result = path.match(regex);
  if (!result) {
    return null;
  }
  try {
    return Object.fromEntries(
      names.map((name, index) => [name, decodeURIComponent(result[index + 1])]),
    );
  } catch {
    return null;
  }
}

function hasUnsafeShape(redirect) {
  return (
    typeof redirect !== 'string' ||
    !redirect.startsWith('/') ||
    redirect.startsWith('//') ||
    redirect.includes('\\') ||
    redirect.includes('#') ||
    [...redirect].some((character) => character.charCodeAt(0) < 32)
  );
}

/**
 * Validates a redirect as an internal route that matches a registered private
 * pattern. Absolute URLs, protocol-relative URLs and unknown paths are rejected.
 *
 * @param {string} redirect
 * @param {string[]} patterns
 * @returns {boolean}
 */
export function isValidRedirect(redirect, patterns) {
  if (hasUnsafeShape(redirect)) {
    return false;
  }

  let url;
  try {
    url = new URL(redirect, INTERNAL_ORIGIN);
  } catch {
    return false;
  }
  if (url.origin !== INTERNAL_ORIGIN) {
    return false;
  }

  const rawPath = redirect.split('?')[0];
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    return false;
  }
  if (
    [rawPath, decodedPath].some((path) =>
      path.split('/').some((part) => part === '..' || part === '.'),
    )
  ) {
    return false;
  }

  return patterns.some((pattern) => matchPattern(url.pathname, pattern) !== null);
}

/**
 * Resolves a redirect to a route name and parameters, or null when invalid.
 *
 * @param {string} redirect
 * @param {{name: string, path: string|string[]}[]} routes
 * @returns {{page: string, params: Record<string, string>}|null}
 */
export function resolveRedirect(redirect, routes) {
  if (!isValidRedirect(redirect, privatePatterns(routes))) {
    return null;
  }

  const url = new URL(redirect, INTERNAL_ORIGIN);
  for (const route of routes) {
    if (!isPrivateRoute(route.name)) {
      continue;
    }
    const patterns = Array.isArray(route.path) ? route.path : [route.path];
    for (const pattern of patterns) {
      const pathParams = matchPattern(url.pathname, pattern);
      if (pathParams) {
        return {
          page: route.name,
          params: { ...pathParams, ...Object.fromEntries(url.searchParams) },
        };
      }
    }
  }
  return null;
}

/**
 * Builds the internal path of a navigation destination, including path and query
 * parameters, for the `redirect` parameter.
 *
 * @param {{path?: string, params?: Record<string, string|number>}} to
 * @returns {string}
 */
export function redirectPathFromNavigation(to) {
  const params = to.params ?? {};
  const pattern = to.path ?? '/';
  const paramNames = [...pattern.matchAll(/:([^/]+)/g)].map((match) => match[1]);
  const path =
    pattern.replace(/:([^/]+)/g, (_, name) => encodeURIComponent(String(params[name] ?? ''))) ||
    '/';
  const extras = Object.entries(params).filter(([name]) => !paramNames.includes(name));
  const query = new URLSearchParams();
  for (const [name, value] of extras) {
    query.set(name, String(value));
  }
  const suffix = query.toString();
  return suffix ? `${path}?${suffix}` : path;
}
