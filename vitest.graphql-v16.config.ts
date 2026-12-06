import { defineConfig } from "vitest/config";
import { createProjects } from "./vitest.projects.js";

// The projects of vitest.config.ts that touch graphql, run against graphql
// 16.9.0 instead of the catalog's version.
export default defineConfig({
  test: {
    globals: false,
    projects: createProjects({ graphql: "v16" }),
  },
});
