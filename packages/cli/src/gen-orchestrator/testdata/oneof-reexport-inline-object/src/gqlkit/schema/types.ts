import type { PendingActionInput } from "../../external/types.js";

export interface Task {
  id: string;
}

export interface UpdateTaskInput {
  id: string;
  action: PendingActionInput | null;
}

export type { PendingActionInput };
