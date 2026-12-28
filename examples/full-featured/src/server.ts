import { createServer } from "node:http";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { GraphQLDateTime } from "graphql-scalars";
import { createYoga } from "graphql-yoga";
import { createResolvers } from "./gqlkit/__generated__/resolvers.js";
import { typeDefs } from "./gqlkit/__generated__/typeDefs.js";
import { PubSub } from "./pubsub.js";

const resolvers = createResolvers({
  scalars: {
    DateTime: GraphQLDateTime,
  },
});

const schema = makeExecutableSchema({ typeDefs, resolvers });

const pubsub = new PubSub();

const yoga = createYoga({
  schema,
  context: () => ({
    currentUserId: null,
    pubsub,
  }),
});
const server = createServer(yoga.requestListener);

server.listen(4000, () => {
  console.log("Server is running on http://localhost:4000/graphql");
});
