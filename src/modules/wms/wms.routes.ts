import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { PrismaClient } from '@prisma/client';
import { EstoqueService } from './estoque.service';
import { RecebimentoService } from './recebimento.service';
import { PutAwayService } from './putaway.service';
import { PickingService } from './picking.service';
import {
  confirmarSeparacaoBodySchema,
  consultarKardexQuerySchema,
  executarPutAwayBodySchema,
  expedirPedidoBodySchema,
  pedidoIdParamsSchema,
  recebimentoCegoBodySchema,
  sugerirPutAwayQuerySchema,
} from './wms.schemas';

export async function wmsRoutes(app: FastifyInstance, options: { prisma: PrismaClient }) {
  const server = app.withTypeProvider<ZodTypeProvider>();
  const { prisma } = options;

  const estoqueService = new EstoqueService(prisma);
  const recebimentoService = new RecebimentoService(prisma, estoqueService);
  const putAwayService = new PutAwayService(prisma, estoqueService);
  const pickingService = new PickingService(prisma, estoqueService);

  server.post(
    '/recebimento/conferencia-cega',
    { schema: { body: recebimentoCegoBodySchema } },
    async (request, reply) => {
      const resultado = await recebimentoService.processarConferenciaCega(request.body);
      return reply.status(200).send(resultado);
    }
  );

  server.get(
    '/putaway/sugestao',
    { schema: { querystring: sugerirPutAwayQuerySchema } },
    async (request, reply) => {
      const { produtoId, loteId } = request.query;
      const sugestao = await putAwayService.sugerirEnderecoGuarda(produtoId, loteId);
      return reply.status(200).send(sugestao);
    }
  );

  server.post(
    '/putaway/executar',
    { schema: { body: executarPutAwayBodySchema } },
    async (request, reply) => {
      const movimentacao = await putAwayService.executarPutAway(request.body);
      return reply.status(201).send(movimentacao);
    }
  );

  server.post(
    '/picking/pedidos/:pedidoId/gerar-onda',
    { schema: { params: pedidoIdParamsSchema } },
    async (request, reply) => {
      const onda = await pickingService.gerarOndaPicking(request.params.pedidoId);
      return reply.status(200).send(onda);
    }
  );

  server.post(
    '/picking/pedidos/:pedidoId/confirmar-separacao',
    { schema: { params: pedidoIdParamsSchema, body: confirmarSeparacaoBodySchema } },
    async (request, reply) => {
      const pedidoAtualizado = await pickingService.confirmarSeparacao({
        pedidoId: request.params.pedidoId,
        ...request.body,
      });
      return reply.status(200).send(pedidoAtualizado);
    }
  );

  server.post(
    '/expedicao/pedidos/:pedidoId/expedir',
    { schema: { params: pedidoIdParamsSchema, body: expedirPedidoBodySchema } },
    async (request, reply) => {
      const pedidoFaturado = await pickingService.expedirPedido({
        pedidoId: request.params.pedidoId,
        ...request.body,
      });
      return reply.status(200).send(pedidoFaturado);
    }
  );

  server.get(
    '/kardex',
    { schema: { querystring: consultarKardexQuerySchema } },
    async (request, reply) => {
      const { produtoId, documentoRef, tipo, dataInicio, dataFim, page, limit } = request.query;

      const where = {
        ...(produtoId && { produtoId }),
        ...(documentoRef && { documentoRef: { contains: documentoRef, mode: 'insensitive' as const } }),
        ...(tipo && { tipo }),
        ...(dataInicio || dataFim
          ? { criadoEm: { ...(dataInicio && { gte: dataInicio }), ...(dataFim && { lte: dataFim }) } }
          : {}),
      };

      const [total, movimentacoes] = await prisma.$transaction([
        prisma.movimentacaoEstoque.count({ where }),
        prisma.movimentacaoEstoque.findMany({
          where,
          include: {
            produto: { select: { sku: true, descricao: true } },
            lote: { select: { numeroLote: true, dataValidade: true } },
            enderecoOrigem: { select: { codigo: true } },
            enderecoDestino: { select: { codigo: true } },
            usuario: { select: { nome: true } },
          },
          orderBy: { criadoEm: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return reply.status(200).send({
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
        data: movimentacoes,
      });
    }
  );
}
