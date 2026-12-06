import { defineConfig } from "vitest/config";
import { createProjects } from "./vitest.projects.js";

export default defineConfig({
  test: {
    globals: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      exclude: ["**/*.test.ts", "**/testdata", "examples", "**/dist"],
    },
    projects: [
      ...createProjects({ graphql: "catalog" }),
      {
        test: {
          name: "docs-content",
          root: "./packages/docs-content",
          include: ["src/**/*.test.ts"],
        },
      },
    ],
  },
});
