import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { Kind, version } from "graphql";
import { Kind as SubpathKind } from "graphql/language";

const expectedVersion = "16.9.0";

// Modules vite transforms resolve `graphql` through the alias.
if (version !== expectedVersion) {
  throw new Error(
    `graphql-v16 projects resolved graphql ${version}, not ${expectedVersion}`,
  );
}
if (SubpathKind !== Kind) {
  throw new Error(
    "graphql subpath imports resolved to another graphql instance",
  );
}

// Dependencies vitest leaves external resolve `graphql` through Node, which
// knows nothing of the alias and would hand them the catalog's graphql, a
// second instance that fails `instanceof` checks against the aliased one.
// Such a dependency has to be inlined; this makes a missing one fail loudly.
const hooksRegistered = Symbol.for("gqlkit.graphql-v16.hooks");
const state = globalThis as { [hooksRegistered]?: true };
if (state[hooksRegistered] === undefined) {
  state[hooksRegistered] = true;
  const versions = new Map<string, string>();
  const packageVersion = (packageDir: string): string => {
    let found = versions.get(packageDir);
    if (found === undefined) {
      const manifest = JSON.parse(
        readFileSync(`${packageDir}/package.json`, "utf-8"),
      ) as { version: string };
      found = manifest.version;
      versions.set(packageDir, found);
    }
    return found;
  };
  registerHooks({
    resolve(specifier, context, nextResolve) {
      const result = nextResolve(specifier, context);
      if (!result.url.startsWith("file:")) {
        return result;
      }
      const packageDir = fileURLToPath(result.url).match(
        /^(.*[\\/]node_modules[\\/]graphql)[\\/]/,
      )?.[1];
      if (packageDir !== undefined) {
        const resolved = packageVersion(packageDir);
        if (resolved !== expectedVersion) {
          throw new Error(
            `${context.parentURL ?? "<entry>"} loaded graphql ${resolved} outside vite; inline it in vitest.projects.ts`,
          );
        }
      }
      return result;
    },
  });
}
