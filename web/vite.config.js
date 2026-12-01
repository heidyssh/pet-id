import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  // MapLibre carga su worker por URL relativa; el pre-empaquetado de Vite la rompe.
  optimizeDeps: { exclude: ['maplibre-gl'] },
});
