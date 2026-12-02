import { describe, expect, it, vi } from 'vitest';
import { createRouteAction } from './lazy-route.js';
import { routes } from './routes.js';

describe('routes', () => {
  it('defines the home, login and not-found routes', () => {
    const home = routes.find((route) => route.name === 'home');
    const login = routes.find((route) => route.name === 'login');
    const notFound = routes.find((route) => route.name === 'not-found');

    expect(home?.path).toBe('/');
    expect(login?.path).toBe('/login');
    expect(notFound?.path).toBe('/not-found');
    expect(notFound?.notFound).toBe(true);
    expect(typeof home?.action).toBe('function');
    expect(typeof login?.action).toBe('function');
  });

  it('loads a page through its dynamic import', async () => {
    const loader = vi.fn(async () => ({}));
    const define = vi.fn();

    await createRouteAction('home', loader, { define })();

    expect(loader).toHaveBeenCalledOnce();
    expect(define).not.toHaveBeenCalled();
  });

  it('renders the error page when the import fails', async () => {
    const loader = vi.fn(async () => {
      throw new Error('chunk lost');
    });
    const define = vi.fn();
    const onError = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await createRouteAction('home', loader, { define, onError })();

    expect(define).toHaveBeenCalledWith('home-page');
    expect(onError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });
});
