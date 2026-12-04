import 'cypress-axe';

beforeEach(() => {
  cy.on('window:before:load', (win) => {
    // The application reports fatal startup failures through console.error, and a
    // stub alone would swallow them, leaving a "page never appeared" failure with no
    // cause. Keep the stub for the "no console errors" assertion and record the
    // messages so a timeout in visit() can show them.
    win.__consoleErrors = [];
    const stub = cy.stub(win.console, 'error').as('consoleError');
    stub.callsFake((...args) => {
      win.__consoleErrors.push(
        args
          .map((arg) => (arg instanceof Error ? (arg.stack ?? arg.message) : String(arg)))
          .join(' '),
      );
    });
  });
});
