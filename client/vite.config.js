import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    host: '127.0.0.1', // this Mac only
    port: 5173,
    strictPort: true,
    // The browser only ever talks to Vite (one origin), so no CORS is needed.
    // Vite forwards every /api request to the Express server.
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});
