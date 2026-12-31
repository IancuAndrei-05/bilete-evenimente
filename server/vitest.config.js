import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './test/setup.js',
    fileParallelism: false,
    coverage: {
      include: ['src/**/*.js'],
      // pornire, migrari si date de test: fara reguli de business
      exclude: ['src/index.js', 'src/db/create.js', 'src/db/migrate.js', 'src/db/migrations.js', 'src/db/seed.js'],
      reporter: ['text', 'html'],
    },
  },
});
