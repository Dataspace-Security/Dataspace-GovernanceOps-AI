import type { BetterAuthOptions } from "@better-auth/core";

// The better-auth v1.7.3 package ships .d.mts files whose internal .mjs import
// paths TypeScript's bundler resolver sometimes can't follow (especially when
// node_modules is excluded from compilation).  This file re-declares the
// missing `betterAuth` factory export so that
//   import { betterAuth } from "better-auth"
// type-checks in src/auth.ts.
declare module "better-auth" {
  function betterAuth<Options extends BetterAuthOptions>(
    options: Options & {},
  ): import("better-auth").Auth<Options>;
  export { betterAuth };
}
