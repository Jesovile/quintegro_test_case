import { ApolloServer } from 'apollo-server-express';
import type { Request } from 'express';
import { typeDefs } from './schema';
import { createResolvers } from './resolvers';
import type { OrderService } from '../services/orderService';
import type { AuthService } from '../services/authService';
import type { PromoService } from '../services/promoService';

export interface GraphQLContext {
  req: Request;
}

export const createApolloServer = (orderService: OrderService, authService: AuthService, promoService: PromoService) => {
  const resolvers = createResolvers(orderService, authService, promoService);

  return new ApolloServer({
    typeDefs,
    resolvers,
    context: ({ req }: { req: Request }): GraphQLContext => ({ req }),
    formatError: (error) => {
      console.error('GraphQL Error:', error);
      return {
        message: error.message,
        path: error.path
      };
    },
    introspection: true,
    playground: true
  });
};
