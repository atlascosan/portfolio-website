import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import contactPlugin from './dev/contact-plugin.ts';

export default defineConfig({
  plugins: [react(), contactPlugin()],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
