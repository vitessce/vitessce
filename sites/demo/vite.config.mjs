import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { serveTestFixtures, svgLoaderForNeuroglancerIcons, ignoreNeuroglancerCss } from '../../vite.config.mjs';
//import basicSsl from '@vitejs/plugin-basic-ssl';


export default defineConfig({
  base: './',
  //server: { host: true, https: true, port: 3000 },
  plugins: [
    //basicSsl(),
    //rtcMessaging(),
    //clickMessaging(),
    react({
      jsxRuntime: 'classic',
    }),
    serveTestFixtures(),
    svgLoaderForNeuroglancerIcons(),
    ignoreNeuroglancerCss(),
  ],
  define: {
    // References:
    // - https://github.com/smnhgn/vite-plugin-package-version/blob/master/src/index.ts#L10
    // - https://stackoverflow.com/a/70524430
    'import.meta.env.PACKAGE_VERSION': JSON.stringify(process.env.npm_package_version),
  },
  resolve: {
    // Use a single copy of React, even though this site and the workspace packages
    // can resolve different React versions. (@vitejs/plugin-react v4 used to do this.)
    dedupe: ['react', 'react-dom'],
  },
  server: {
    fs: {
      // Without this, Vite blocks data-URI query parameters,
      // such as http://localhost:3000/?url=data:,{}
      strict: false,
    },
  },
});


// Custom message passing plugin
function rtcMessaging() {
  return {
    name: "rtc",
    configureServer(server) {
      function forwardMessage(event) {
        server.ws.on(event, (data, client) => {
          console.log("forwarding", event);
          server.ws.clients.forEach((c) => {
            if (c !== client) c.send(event, data);
          });
        });
      }

      forwardMessage("rtc:offer");
      forwardMessage("rtc:answer");
      forwardMessage("rtc:ice");
      forwardMessage("rtc:connect");
    },
  };
}


function clickMessaging() {
  return {
    name: 'click',
    configureServer(server) {
      // should forward all events with click: prefix to all clients
      server.ws.on('click:event', (data, client) => {
        console.log('forwarding click');
        server.ws.clients.forEach(c => {
          if (c !== client) c.send('click:event', data);
        });
      });
    }
  }
}
