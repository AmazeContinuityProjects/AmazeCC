import nextConfig from "eslint-config-next";

const eslintConfig = [
  // Compiled library, built by tools/private-signin. An entry with only `ignores`
  // applies to every rule.
  { ignores: ["public/private-signin/**"] },
  ...nextConfig,
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
      "react-hooks/immutability": "off",
      "react-hooks/static-components": "off",
      "react-hooks/use-memo": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/config": "off",
      "react-hooks/error-boundaries": "off",
      "react-hooks/refs": "off",
      "react-hooks/gating": "off",
      "react-hooks/rules-of-hooks": "warn",
      "react/no-unescaped-entities": "warn",
      "@next/next/no-img-element": "warn",
      // Guardrail for the unified SyncEngine: NO component may import the raw
      // network primitive (fetchWithTimeout / API_BASE) — every app-API call
      // must go through `api` from src/lib/sync-engine. Non-network helpers in
      // fetch-utils (getActiveApiUrl, getRewrittenUrl, …) are still allowed;
      // the engine's own request-layer is the only place that may use the
      // network primitive (allowed via the override below).
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/fetch-utils",
              importNames: ["fetchWithTimeout", "API_BASE"],
              // Type-only imports carry no network call; allow them.
              allowTypeImports: true,
              message:
                "Network calls must go through the SyncEngine (src/lib/sync-engine). Use `api` instead of fetchWithTimeout/API_BASE.",
            },
          ],
          // The alias above only matches the `@/lib/fetch-utils` spelling.
          // Relative imports (`./fetch-utils`, `../../lib/fetch-utils`) used to
          // slip past it, so match the module by its file name too.
          patterns: [
            {
              group: ["**/fetch-utils", "./fetch-utils"],
              importNames: ["fetchWithTimeout", "API_BASE"],
              // Type-only imports carry no network call; allow them.
              allowTypeImports: true,
              message:
                "Network calls must go through the SyncEngine (src/lib/sync-engine). Use `api` instead of fetchWithTimeout/API_BASE.",
            },
          ],
        },
      ],
    },
    ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts"],
  },
  // `@typescript-eslint` is registered by next's `next/typescript` config for
  // ts/tsx files only, so this rule must be scoped the same way — a plain
  // .js/.mjs file does not otherwise get the plugin, and linting it fails
  // with "could not find plugin '@typescript-eslint'".
  {
    files: ["**/*.ts", "**/*.tsx"],
    // Typing debt ratchet (docs/todo/typing-issues/01-quick-wins.md §1.3):
    // a warning for now so the build stays green; watch the count fall.
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    // The engine owns the network. `workerBase.ts` is part of it: its
    // `resolveApiRoute` is what the request layer uses to pick the API host or
    // the public-data Worker for each route, so it needs API_BASE too.
    files: ["src/lib/sync-engine/**", "src/lib/workerBase.ts"],
    rules: {
      "no-restricted-imports": "off",
    },
  },

  // Design-token guardrails.
  //
  // Each of these encodes a decision from docs/sep-29-2026/ui-upgrade-final/ and
  // design/DESIGN_LANGUAGE.md. All are `warn` because the codebase is mid
  // migration; they are scheduled to become `error` as each phase lands.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/components/custom/shared/primitives/**",
      "src/lib/uiTokens.ts",
      // Defines API_BASE from NEXT_PUBLIC_API_URL; the one allowed reader.
      "src/lib/fetch-utils.ts",
    ],
    rules: {
      // R9. `rounded-3xl` is Tailwind's 24px, which our scale spells
      // `rounded-[24px]`. Identical rendering, but two spellings of one surface
      // hide drift when only one of them gets edited. See DESIGN_LANGUAGE.md §5.
      "no-restricted-syntax": [
        "warn",
        {
          // Reading the API host straight from the environment skips the
          // engine's failover, retries and offline handling. Only
          // src/lib/fetch-utils.ts may do it.
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='env'][property.name='NEXT_PUBLIC_API_URL']",
          message:
            "Don't read NEXT_PUBLIC_API_URL directly. Call the API through `api` from src/lib/sync-engine, or use getActiveApiUrl() for display.",
        },
        {
          selector: "Literal[value=/\\brounded-3xl\\b/]",
          message:
            "Use rounded-[24px] (the 24px step). `rounded-3xl` is the same size but a second spelling of it — see design/DESIGN_LANGUAGE.md §5.",
        },
      ],
    },
  },
  {
    // The primitives and the token module are the definition of the dialect, so
    // they are exempt from the token rules that everything else must follow.
    files: ["src/components/custom/shared/primitives/**", "src/lib/uiTokens.ts"],
    rules: {
      "no-restricted-syntax": "off",
    },
  },
];

export default eslintConfig;
