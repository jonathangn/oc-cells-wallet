import { createRouteAction } from './lazy-route.js';

export const routes = [
  {
    name: 'home',
    path: '/',
    action: createRouteAction('home', () => import('../pages/home/home-page.js')),
  },
  {
    name: 'login',
    path: '/login',
    action: createRouteAction('login', () => import('../pages/login/login-page.js')),
  },
  {
    name: 'account-detail',
    path: '/accounts/:accountId',
    action: createRouteAction(
      'account-detail',
      () => import('../pages/account-detail/account-detail-page.js'),
    ),
  },
  {
    name: 'transfer',
    path: '/transfer',
    action: createRouteAction('transfer', () => import('../pages/transfer/transfer-page.js')),
  },
  {
    name: 'not-found',
    path: '/not-found',
    notFound: true,
    action: createRouteAction('not-found', () => import('../pages/not-found/not-found-page.js')),
  },
];
