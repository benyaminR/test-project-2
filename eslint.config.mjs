import js from "@eslint/js";
import expoConfig from "eslint-config-expo/flat.js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["**/node_modules", "**/dist", "**/coverage", "**/.expo", "apps/mobile/ios", "apps/mobile/android", "apps/mobile/expo-env.d.ts"]),
  {
    files: ["apps/api/**/*.ts", "packages/shared/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["apps/mobile/**/*.{js,ts,tsx}"],
    extends: [expoConfig],
  },
  {
    files: ["apps/mobile/test/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ["*.{js,mjs}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
]);
