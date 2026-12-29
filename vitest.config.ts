import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // 走进都城的单测要先搭一座城，云端和忙的时候超过默认的 5 秒；没单独写时限的一律 60 秒
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
