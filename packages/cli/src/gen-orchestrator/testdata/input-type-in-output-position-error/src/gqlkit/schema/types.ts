import type { GqlInterface, NoArgs } from "@gqlkit-ts/runtime";
import { defineField, defineQuery } from "../gqlkit.js";

export interface ActionInput {
  __typename: "ActionInput";
  approve: string;
}

/** `@oneOf` input types are input types too. */
export type DecisionInput = { approve: string } | { reject: string };

export interface Task {
  __typename: "Task";
  id: string;
  action: ActionInput;
  history: ActionInput[] | null;
  decision: DecisionInput;
  detail: {
    action: ActionInput;
  };
}

export type Actionable = GqlInterface<{
  action: ActionInput;
}>;

export type NamedUnion = Task | ActionInput;

/** The inline member becomes an object type of its own. */
export type UnionWithInlineMember =
  | Task
  | { __typename: "Inline"; action: ActionInput };

export const task = defineQuery<NoArgs, Task | null>(() => null);

export const actions = defineQuery<NoArgs, ActionInput[]>(() => []);

export const lastAction = defineField<Task, NoArgs, ActionInput | null>(
  () => null,
);

export const inlineUnion = defineQuery<NoArgs, Task | ActionInput | null>(
  () => null,
);
