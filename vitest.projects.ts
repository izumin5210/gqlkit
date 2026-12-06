import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { TestProjectInlineConfiguration } from "vitest/config";

const __dirname = dirname(fileURLToPath(import.meta.url));

export type GraphqlVariant = "catalog" | "v16";

interface GraphqlTarget {
  readonly alias: ReadonlyArray<{ find: RegExp; replacement: string }>;
  readonly namePrefix: string;
  readonly setupFiles: ReadonlyArray<string>;
}

// Every module that reaches `graphql` goes through vite's alias, which pins it
// to one copy. Dependencies vitest leaves external are loaded by Node instead
// and would get their own copy, so the projects inline the ones that import
// `graphql`.
function graphqlTarget(variant: GraphqlVariant): GraphqlTarget {
  switch (variant) {
    case "catalog": {
      return {
        alias: [
          {
            find: /^graphql$/,
            replacement: resolve(__dirname, "node_modules/graphql/index.mjs"),
          },
        ],
        namePrefix: "",
        setupFiles: [],
      };
    }
    case "v16": {
      // `graphql-v16` is graphql 16.9.0, the floor of the peer range,
      // installed next to the catalog's graphql under another name.
      const root = resolve(__dirname, "node_modules/graphql-v16");
      return {
        alias: [
          { find: /^graphql$/, replacement: resolve(root, "index.mjs") },
          // Dropping the extension lets vite pick the ESM build, as it does
          // for the root, over the CommonJS one an explicit `.js` names.
          {
            find: /^graphql\/(.+?)(?:\.m?js)?$/,
            replacement: `${root}/$1`,
          },
        ],
        namePrefix: "graphql-v16:",
        setupFiles: [resolve(__dirname, "vitest.graphql-v16.setup.ts")],
      };
    }
  }
}

const graphqlDependents = [
  "graphql",
  /@graphql-tools\//,
  /@graphql-yoga\//,
  "graphql-yoga",
  "graphql-scalars",
  /@envelop\//,
  "@theguild/federation-composition",
];

export function createProjects(params: {
  readonly graphql: GraphqlVariant;
}): Array<TestProjectInlineConfiguration> {
  const target = graphqlTarget(params.graphql);
  const graphqlProject = (config: {
    readonly name: string;
    readonly root: string;
    readonly setupFiles: ReadonlyArray<string>;
    readonly test: TestProjectInlineConfiguration["test"];
  }): TestProjectInlineConfiguration => ({
    resolve: {
      alias: [...target.alias],
      dedupe: ["graphql"],
    },
    test: {
      ...config.test,
      name: `${target.namePrefix}${config.name}`,
      root: config.root,
      include: ["src/**/*.test.ts"],
      setupFiles: [...target.setupFiles, ...config.setupFiles],
      server: {
        deps: {
          inline: graphqlDependents,
        },
      },
    },
  });

  return [
    graphqlProject({
      name: "cli",
      root: "./packages/cli",
      setupFiles: [],
      test: {
        testTimeout: 30000,
        globalSetup: [
          resolve(__dirname, "packages/cli/vitest.global-setup.ts"),
        ],
      },
    }),
    graphqlProject({
      name: "runtime",
      root: "./packages/runtime",
      setupFiles: [],
      test: {},
    }),
    graphqlProject({
      name: "examples/with-drizzle",
      root: "./examples/with-drizzle",
      setupFiles: [resolve(__dirname, "examples/with-drizzle/vitest.setup.ts")],
      test: {},
    }),
    graphqlProject({
      name: "examples/with-prisma",
      root: "./examples/with-prisma",
      setupFiles: [resolve(__dirname, "examples/with-prisma/vitest.setup.ts")],
      test: {},
    }),
    graphqlProject({
      name: "examples/full-featured",
      root: "./examples/full-featured",
      setupFiles: [],
      test: {},
    }),
    graphqlProject({
      name: "examples/with-apollo-federation",
      root: "./examples/with-apollo-federation",
      setupFiles: [],
      test: {},
    }),
    graphqlProject({
      name: "examples/with-ai-sdk",
      root: "./examples/with-ai-sdk",
      setupFiles: [],
      test: {},
    }),
  ];
}
