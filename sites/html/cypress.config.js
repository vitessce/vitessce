import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:3003',
    chromeWebSecurity: false,
    specPattern: 'cypress/e2e/*.spec.cy.js',
    supportFile: false,
    setupNodeEvents(on) {
      on('before:browser:launch', (browser, launchOptions) => {
        if (browser.family === 'chromium') {
          launchOptions.args.push('--enable-unsafe-swiftshader', '--use-angle=swiftshader');
        }
        return launchOptions;
      });
    },
  },
  video: false,
});
