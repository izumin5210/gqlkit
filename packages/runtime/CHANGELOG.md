# @gqlkit-ts/runtime

## 0.4.0

### Minor Changes

- [#413](https://github.com/izumin5210/gqlkit/pull/413) [`ff6afd5`](https://github.com/izumin5210/gqlkit/commit/ff6afd5de1240e8a161487daeae91ce7adb0a375) Thanks [@izumin5210](https://github.com/izumin5210)! - feat: add Apollo Federation directives `Key`, `Shareable`, and `Inaccessible`

- [#414](https://github.com/izumin5210/gqlkit/pull/414) [`dcfbfaa`](https://github.com/izumin5210/gqlkit/commit/dcfbfaad6e03581719f7592b7d0fd7eb0e8f67cc) Thanks [@izumin5210](https://github.com/izumin5210)! - feat: resolve Apollo Federation entities with `defineResolveReference`

- [#347](https://github.com/izumin5210/gqlkit/pull/347) [`31f62f4`](https://github.com/izumin5210/gqlkit/commit/31f62f4137de6513598f91e88b740052e29bc39c) Thanks [@izumin5210](https://github.com/izumin5210)! - refactor: remove the unused inner marker from GqlInterfaceMetaShape
  
  **BREAKING CHANGE**: the never-functional `" $gqlkitInterface"` property was removed from `GqlInterfaceMetaShape`; code that referenced it structurally (unlikely) must drop it.

### Patch Changes

- [#468](https://github.com/izumin5210/gqlkit/pull/468) [`d557290`](https://github.com/izumin5210/gqlkit/commit/d5572909f508a31030a151bf9adac7555f258ed4) Thanks [@renovate](https://github.com/apps/renovate)! - fix: accept graphql 17 as a peer dependency

## 0.3.0

### Minor Changes

- [#182](https://github.com/izumin5210/gqlkit/pull/182) [`b0d6621`](https://github.com/izumin5210/gqlkit/commit/b0d6621a72da6e167c75f0f0617854924897dd9e) Thanks [@izumin5210](https://github.com/izumin5210)! - feat: add GraphQL Subscription support

## 0.2.0

### Minor Changes

- [#121](https://github.com/izumin5210/gqlkit/pull/121) [`7ae9406`](https://github.com/izumin5210/gqlkit/commit/7ae94065e4cafb3e81717e1943a7700ea23bfa35) Thanks [@izumin5210](https://github.com/izumin5210)! - feat: add `ignoreFields` option to exclude fields from generated GraphQL schema

## 0.1.1

### Patch Changes

- [#90](https://github.com/izumin5210/gqlkit/pull/90) [`a4e9d8d`](https://github.com/izumin5210/gqlkit/commit/a4e9d8dba63eb28278c4d8291c4d7c4769117bff) Thanks [@izumin5210](https://github.com/izumin5210)! - build: include source files and maps in published packages

  Sourcemaps (`.js.map`), declaration files (`.d.ts`), declaration maps (`.d.ts.map`), and original TypeScript source files are now included in npm packages. This improves debugging experience by allowing IDE go-to-definition to navigate directly to the original source code.

## 0.1.0

### Minor Changes

- [#84](https://github.com/izumin5210/gqlkit/pull/84) [`9550480`](https://github.com/izumin5210/gqlkit/commit/955048047b389d57cad9468f0e44b0f83fb07484) Thanks [@izumin5210](https://github.com/izumin5210)! - feat: initial release
