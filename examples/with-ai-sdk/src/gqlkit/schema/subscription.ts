import type { InferUIMessageChunk } from "ai";
import { readUIMessageStream, streamText } from "ai";
import type { AppMessage } from "../../agent.js";
import { tools } from "../../agent.js";
import { defineSubscription } from "../gqlkit.js";
import type { Message } from "./message.js";

// The chunk type yielded by toUIMessageStream()
export type ChatStreamChunk = InferUIMessageChunk<AppMessage>;

// AI SDK streams are ReadableStreams, which open a reader on every
// [Symbol.asyncIterator]() call and so can be iterated only once. graphql 17's
// subscribe asks for the iterator more than once, so these resolvers are async
// generators that iterate the stream themselves.

// Raw stream: yields each UIMessageChunk as it arrives
export const chatStream = defineSubscription<
  { prompt: string },
  ChatStreamChunk
>(async function* (_root, args, ctx) {
  const result = streamText({ model: ctx.model, prompt: args.prompt, tools });
  yield* result.toUIMessageStream<AppMessage>();
});

// Assembled UIMessage: yields the progressively-built Message on each update
export const chat = defineSubscription<{ prompt: string }, Message>(
  async function* (_root, args, ctx) {
    const result = streamText({ model: ctx.model, prompt: args.prompt, tools });
    yield* readUIMessageStream<AppMessage>({
      stream: result.toUIMessageStream(),
    });
  },
);
