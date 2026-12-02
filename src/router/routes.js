import { createRouteAction } from './lazy-route.js';

export const routes = [
  {
    name: 'home',
    path: '/',
    action: createRouteAction('home', () => import('../pages/home/home-page.js')),
  },
  {
    name: 'not-found',
    path: '/not-found',
    notFound: true,
    action: createRouteAction('not-found', () => import('../pages/not-found/not-found-page.js')),
  },
];
