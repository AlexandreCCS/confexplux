import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// [26/06/2026 - Alexandre Carvalho] Front chama o backend Node (Express) via proxy /api -> :5191.
// O backend e quem fala REST postprocedure com o MEGA Lux.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5193,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:5191', changeOrigin: true },
    },
  },
  build: { outDir: 'dist', sourcemap: false },
});
