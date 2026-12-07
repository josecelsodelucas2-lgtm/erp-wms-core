import { z } from 'zod';
import { TipoMovimentacao } from '@prisma/client';

export const recebimentoCegoBodySchema = z.object({
  pedidoId: z.string().uuid(),
  docaEntradaCodigo: z.string().min(2),
  usuarioId: z.string().uuid(),
  itensConferidos: z
    .array(
      z.object({
        codigoBarras: z.string().min(8),
        quantidadeLida: z.number().positive(),
        numeroLote: z.string().optional(),
        dataFabricacao: z.coerce.date().optional(),
        dataValidade: z.coerce.date().optional(),
      })
    )
    .min(1),
});

export const sugerirPutAwayQuerySchema = z.object({
  produtoId: z.string().uuid(),
  loteId: z.string().uuid().optional(),
});

export const executarPutAwayBodySchema = z.object({
  produtoId: z.string().uuid(),
  loteId: z.string().uuid().nullable().optional(),
  docaOrigemCodigo: z.string().min(2),
  enderecoDestinoCodigo: z.string().min(2),
  quantidadeUnidades: z.number().positive(),
  usuarioId: z.string().uuid(),
  documentoRef: z.string().optional(),
});

export const pedidoIdParamsSchema = z.object({
  pedidoId: z.string().uuid(),
});

export const confirmarSeparacaoBodySchema = z.object({
  docaSaidaCodigo: z.string().min(2),
  usuarioId: z.string().uuid(),
  itensColetados: z
    .array(
      z.object({
        estoqueFisicoId: z.string().uuid(),
        quantidadeColetada: z.number().positive(),
      })
    )
    .min(1),
});

export const expedirPedidoBodySchema = z.object({
  docaSaidaCodigo: z.string().min(2),
  usuarioId: z.string().uuid(),
});

export const consultarKardexQuerySchema = z.object({
  produtoId: z.string().uuid().optional(),
  documentoRef: z.string().optional(),
  tipo: z.nativeEnum(TipoMovimentacao).optional(),
  dataInicio: z.coerce.date().optional(),
  dataFim: z.coerce.date().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
