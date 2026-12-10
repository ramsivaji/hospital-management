import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: { globalSetup: './tests/start-api.js', testTimeout: 30000 },
  server: {
    proxy: { '/api': 'http://127.0.0.1:8000' },
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**', '**/.venv/**', '**/backend/**'] },
  },
});
