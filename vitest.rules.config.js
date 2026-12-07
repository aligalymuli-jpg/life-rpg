// Тесты правил Firestore: запускаются только вместе с эмулятором
// (npm run test:rules), поэтому вынесены из обычного `npm test`.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/rules/**/*.rules-test.js"],
    environment: "node",
    testTimeout: 15000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
