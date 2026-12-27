import { registerHooks } from "node:module"

// L'alias `@/` de tsconfig, que Node ne connaît pas.
registerHooks({
  resolve: (specifier, context, next) =>
    next(
      specifier.startsWith("@/") ? new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href : specifier,
      context
    ),
})
