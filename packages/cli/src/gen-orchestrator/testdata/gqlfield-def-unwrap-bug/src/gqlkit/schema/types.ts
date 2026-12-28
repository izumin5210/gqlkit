import type { GqlField, Int, NoArgs } from "@gqlkit-ts/runtime";
import { defineQuery } from "../gqlkit.js";

// Bug 1: Type reference (NestedConfigInput) should resolve to actual type name, not __type
export type NestedConfigInput = {
  enabled: boolean;
  value: Int;
};

// Bug 2: Array type (Int[]) should preserve list wrapper, not flatten to scalar
export type SettingsInput = {
  // Bug 1: config should be NestedConfigInput!, but resolves to __type!
  config: GqlField<
    NestedConfigInput,
    { defaultValue: { enabled: true; value: 100 } }
  >;
  // Bug 2: limits should be [Int!]!, but resolves to Int!
  limits: GqlField<Int[], { defaultValue: [10, 20, 30] }>;
};

// Additional test case: array of type references
export type TagInput = {
  name: string;
};

export type AdvancedInput = {
  // Bug 1 + Bug 2 combined: should be [TagInput!]!
  tags: GqlField<TagInput[], { defaultValue: [{ name: "default" }] }>;
};

export type Settings = {
  name: string;
};

export const settings = defineQuery<SettingsInput, Settings>(() => ({
  name: "test",
}));

export const advanced = defineQuery<AdvancedInput, string>(() => "result");
