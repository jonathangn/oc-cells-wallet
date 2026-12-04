import { Given, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

Given('que la aplicación está servida con una sesión', () => {
  visit('/', { authenticated: true });
});

Given('que no tengo una sesión', () => {
  visit('/login', { authenticated: false });
});

When('visito la ruta raíz', () => {
  visit('/', { authenticated: true });
});

When('visito la ruta raíz sin sesión', () => {
  visit('/', { authenticated: false });
});
