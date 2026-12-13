import {defineConfig} from 'vite';

// The hosted sandbox injects PORT and expects the app on 0.0.0.0; local development keeps 127.0.0.1.
const hosted=Boolean(process.env.PORT);
const port=Number(process.env.PORT)||5173;
const host=hosted?'0.0.0.0':'127.0.0.1';

export default defineConfig({
  base: './',
  build: {
    // Electron serves local fonts under a CSP that excludes data URLs for fonts.
    assetsInlineLimit: (filePath) => filePath.endsWith('.woff2') ? false : undefined,
  },
  server: {host,port,allowedHosts:true},
  preview: {host,port,allowedHosts:true},
});
