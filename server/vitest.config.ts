import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      STORAGE_DRIVER: 'in-memory',
    },
  },
});
