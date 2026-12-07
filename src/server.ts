import Fastify from 'fastify';
import cors from '@fastify/cors';
import {
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { PrismaClient } from '@prisma/client';
import { ZodError } from 'zod';
import { wmsRoutes } from './modules/wms/wms.routes';

const prisma = new PrismaClient();
const app = Fastify({ logger: true }).withTypeProvider<ZodTypeProvider>();

app.register(cors, { origin: true });
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

app.setErrorHandler((error, request, reply) => {
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: 'VALIDATION_ERROR',
      message: 'Dados de entrada inválidos.',
      details: error.flatten().fieldErrors,
    });
  }

  if (error instanceof Error) {
    request.log.warn(error.message);
    return reply.status(422).send({
      error: 'BUSINESS_RULE_VIOLATION',
      message: error.message,
    });
  }

  request.log.error(error);
  return reply.status(500).send({
    error: 'INTERNAL_SERVER_ERROR',
    message: 'Erro interno inesperado no servidor.',
  });
});

app.register(wmsRoutes, { prefix: '/api/v1/wms', prisma });
app.get('/health', async () => ({ status: 'ok', timestamp: new Date() }));

const start = async () => {
  try {
    const port = Number(process.env.PORT ?? 3333);
    await app.listen({ port, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
