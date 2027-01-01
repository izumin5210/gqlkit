import { defineQuery } from "../gqlkit.js";
import type { Channel as Medium, StatusEvent } from "./types.js";

// This private alias shadows the schema name but is a different declaration.
type Channel = "email";

export const event = defineQuery<
  { channels: Array<Medium>; raw: Channel },
  StatusEvent
>(() => ({
  channel: "email",
  history: [],
  alternatives: [],
  code: "success",
  type: "event",
  numericCode: 200,
  label: "test",
}));
