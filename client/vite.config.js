import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Versions are held at Vite 4 / Vitest 0.34 because the shared deploy workflow
// (TomBenjaminMorris/github-actions-lib, react-build-and-deploy.yml) builds on Node 16.
export default defineConfig({
  plugins: [react()],
  build: {
    // The deploy workflow syncs client/build/ to S3.
    outDir: 'build',
  },
  server: {
    port: 3000,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
  },
});
