import { Given, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

Given('que la aplicación está servida', () => {
  visit('/');
});

When('visito la ruta raíz', () => {
  visit('/');
});
