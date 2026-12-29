import type { GqlDirective, GqlInterface, NoArgs } from "@gqlkit-ts/runtime";
import { defineField, defineQuery } from "../gqlkit.js";

export interface Task {
  __typename: "Task";
  id: string;
}

export interface Comment {
  __typename: "Comment";
  id: string;
}

export type Entry = Task | Comment;

export type Node = GqlInterface<{
  id: string;
}>;

export type OwnedDirective<TArgs extends { by: Task }> = GqlDirective<
  "owned",
  TArgs,
  "FIELD_DEFINITION"
>;

export interface FilterInput {
  task: Task;
  entries: Entry[];
  node: Node | null;
  nested: {
    task: Task;
  };
}

export const filtered = defineQuery<{ filter: FilterInput }, Task | null>(
  () => null,
);

export const byTasks = defineQuery<{ tasks: Task[] }, Task | null>(() => null);

export const byInline = defineQuery<{ inline: { task: Task } }, Task | null>(
  () => null,
);

export const related = defineField<Task, { entry: Entry }, Task | null>(
  () => null,
);

/** Output types stay valid as return types. */
export const tasks = defineQuery<NoArgs, Task[]>(() => []);
