import { PrismaClient, Prisma } from '@prisma/client';
import { MovimentarEstoqueDTO } from './wms.types';

export class EstoqueService {
  constructor(private prisma: PrismaClient) {}

  async movimentar(dto: MovimentarEstoqueDTO, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;

    if (dto.quantidadeUnidades <= 0) {
      throw new Error('A quantidade movimentada deve ser maior que zero.');
    }

    let enderecoOrigemId: string | null = null;
    let enderecoDestinoId: string | null = null;

    if (dto.enderecoOrigemCodigo) {
      const origem = await db.endereco.findUnique({
        where: { codigo: dto.enderecoOrigemCodigo },
      });

      if (!origem) throw new Error(`Endereço de origem '${dto.enderecoOrigemCodigo}' não encontrado.`);
      if (origem.bloqueado) throw new Error(`Endereço '${origem.codigo}' bloqueado: ${origem.motivoBloqueio}`);

      enderecoOrigemId = origem.id;

      const estoqueOrigem = await db.estoqueFisico.findFirst({
        where: {
          produtoId: dto.produtoId,
          enderecoId: origem.id,
          loteId: dto.loteId ?? null,
        },
      });

      const saldoLivre = estoqueOrigem
        ? Number(estoqueOrigem.quantidadeDisponivel) - Number(estoqueOrigem.quantidadeReservada)
        : 0;

      if (!estoqueOrigem || saldoLivre < dto.quantidadeUnidades) {
        throw new Error(
          `Saldo livre insuficiente no endereço ${origem.codigo}. Disponível: ${saldoLivre}, Solicitado: ${dto.quantidadeUnidades}`
        );
      }

      await db.estoqueFisico.update({
        where: { id: estoqueOrigem.id },
        data: { quantidadeDisponivel: { decrement: dto.quantidadeUnidades } },
      });
    }

    if (dto.enderecoDestinoCodigo) {
      const destino = await db.endereco.findUnique({
        where: { codigo: dto.enderecoDestinoCodigo },
      });

      if (!destino) throw new Error(`Endereço de destino '${dto.enderecoDestinoCodigo}' não encontrado.`);
      if (destino.bloqueado) throw new Error(`Endereço '${destino.codigo}' bloqueado: ${destino.motivoBloqueio}`);

      enderecoDestinoId = destino.id;

      const estoqueDestino = await db.estoqueFisico.findFirst({
        where: {
          produtoId: dto.produtoId,
          enderecoId: destino.id,
          loteId: dto.loteId ?? null,
        },
      });

      if (estoqueDestino) {
        await db.estoqueFisico.update({
          where: { id: estoqueDestino.id },
          data: { quantidadeDisponivel: { increment: dto.quantidadeUnidades } },
        });
      } else {
        await db.estoqueFisico.create({
          data: {
            produtoId: dto.produtoId,
            enderecoId: destino.id,
            loteId: dto.loteId ?? null,
            quantidadeDisponivel: dto.quantidadeUnidades,
            quantidadeReservada: 0,
          },
        });
      }
    }

    const agregacao = await db.estoqueFisico.aggregate({
      where: { produtoId: dto.produtoId },
      _sum: { quantidadeDisponivel: true },
    });

    const saldoPosterior = Number(agregacao._sum.quantidadeDisponivel ?? 0);
    const variacao =
      dto.enderecoOrigemCodigo && dto.enderecoDestinoCodigo
        ? 0
        : dto.enderecoDestinoCodigo
        ? dto.quantidadeUnidades
        : -dto.quantidadeUnidades;

    const saldoAnterior = saldoPosterior - variacao;

    return db.movimentacaoEstoque.create({
      data: {
        tipo: dto.tipo,
        produtoId: dto.produtoId,
        loteId: dto.loteId ?? null,
        enderecoOrigemId,
        enderecoDestinoId,
        quantidade: dto.quantidadeUnidades,
        saldoAnterior,
        saldoPosterior,
        documentoRef: dto.documentoRef,
        usuarioId: dto.usuarioId,
      },
    });
  }
}
