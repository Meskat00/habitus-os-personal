import js from "@eslint/js";
import globals from "globals";

// The app's classic scripts (js/*.js) share one global scope: names
// declared in an earlier file are used by later ones, in load order
// (see index.html). no-undef and no-unused-vars can't follow that, so they
// are off for those files only; everything else in "recommended" applies.
export default [
  { ignores: ["node_modules/", "vendor/", "_site/", "test-results/", "playwright-report/", "coverage/", "dist/", "calculator/"] },
  js.configs.recommended,
  {
    files: ["js/**/*.js"],
    languageOptions: { sourceType: "script", ecmaVersion: 2023, globals: { ...globals.browser } },
    rules: {
      "no-undef": "off",
      "no-unused-vars": "off",
      "no-empty": ["error", { allowEmptyCatch: false }],
    },
  },
  {
    files: ["js/**/*.mjs"],
    languageOptions: { sourceType: "module", ecmaVersion: 2023, globals: { ...globals.browser } },
    rules: { "no-empty": ["error", { allowEmptyCatch: false }] },
  },
  {
    files: ["sw.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.serviceworker } },
  },
  {
    files: ["tools/**/*.mjs", "*.config.js", "eslint.config.js", "tests/**/*.js"],
    languageOptions: { sourceType: "module", globals: { ...globals.node, ...globals.browser } },
  },
];
