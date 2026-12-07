import {
  PrismaClient,
  StatusPedido,
  TipoEndereco,
  TipoMovimentacao,
  TipoPedido,
} from '@prisma/client';
import {
  ConfirmarSeparacaoPedidoDTO,
  ExpedirPedidoDTO,
  GerarOndaPickingResult,
  TarefaPicking,
} from './picking.types';
import { EstoqueService } from './estoque.service';

export class PickingService {
  constructor(private prisma: PrismaClient, private estoqueService: EstoqueService) {}

  async gerarOndaPicking(pedidoId: string): Promise<GerarOndaPickingResult> {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id: pedidoId },
        include: { itens: { include: { produto: true } } },
      });

      if (!pedido || pedido.tipo === TipoPedido.COMPRA) {
        throw new Error('Pedido inválido para separação.');
      }

      if (pedido.status !== StatusPedido.ABERTO) {
        throw new Error(`Pedido #${pedido.numeroPedido} não está ABERTO (Status: ${pedido.status}).`);
      }

      const tarefas: TarefaPicking[] = [];

      for (const item of pedido.itens) {
        let qtdRestanteParaReservar = Number(item.quantidadeSolicitada);

        const saldosCandidatos = await tx.estoqueFisico.findMany({
          where: {
            produtoId: item.produtoId,
            quantidadeDisponivel: { gt: 0 },
            endereco: {
              bloqueado: false,
              tipo: { in: [TipoEndereco.PICKING, TipoEndereco.PULMAO] },
            },
            OR: [
              { loteId: null },
              {
                lote: {
                  bloqueado: false,
                  OR: [{ dataValidade: null }, { dataValidade: { gt: new Date() } }],
                },
              },
            ],
          },
          include: { endereco: true, lote: true },
          orderBy: [{ lote: { dataValidade: 'asc' } }, { endereco: { ordemRoteiro: 'asc' } }],
        });

        for (const saldo of saldosCandidatos) {
          if (qtdRestanteParaReservar <= 0) break;

          const saldoLivre = Number(saldo.quantidadeDisponivel) - Number(saldo.quantidadeReservada);
          if (saldoLivre <= 0) continue;

          const qtdAlocar = Math.min(saldoLivre, qtdRestanteParaReservar);

          await tx.estoqueFisico.update({
            where: { id: saldo.id },
            data: { quantidadeReservada: { increment: qtdAlocar } },
          });

          tarefas.push({
            estoqueFisicoId: saldo.id,
            produtoId: item.produtoId,
            sku: item.produto.sku,
            descricaoCurta: item.produto.descricaoCurta ?? item.produto.descricao,
            enderecoCodigo: saldo.endereco.codigo,
            ordemRoteiro: saldo.endereco.ordemRoteiro,
            loteId: saldo.loteId,
            numeroLote: saldo.lote?.numeroLote ?? null,
            dataValidade: saldo.lote?.dataValidade ?? null,
            quantidadeSeparar: qtdAlocar,
          });

          qtdRestanteParaReservar -= qtdAlocar;
        }

        if (qtdRestanteParaReservar > 0) {
          throw new Error(
            `Estoque livre insuficiente para o SKU [${item.produto.sku}]. Faltam ${qtdRestanteParaReservar} unidades.`
          );
        }
      }

      await tx.pedido.update({
        where: { id: pedido.id },
        data: { status: StatusPedido.EM_SEPARACAO },
      });

      tarefas.sort((a, b) => a.ordemRoteiro - b.ordemRoteiro);

      return {
        pedidoId: pedido.id,
        numeroPedido: pedido.numeroPedido,
        roteiroSeparacao: tarefas,
      };
    });
  }

  async confirmarSeparacao(dto: ConfirmarSeparacaoPedidoDTO) {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id: dto.pedidoId },
        include: { itens: true },
      });

      if (!pedido || pedido.status !== StatusPedido.EM_SEPARACAO) {
        throw new Error('Pedido não encontrado ou não está em fase de separação.');
      }

      const atendidoPorProduto = new Map<string, number>();

      for (const coleta of dto.itensColetados) {
        const estoqueOrigem = await tx.estoqueFisico.findUnique({
          where: { id: coleta.estoqueFisicoId },
          include: { endereco: true },
        });

        if (!estoqueOrigem) {
          throw new Error(`Registro de estoque físico '${coleta.estoqueFisicoId}' não encontrado.`);
        }

        if (Number(estoqueOrigem.quantidadeReservada) < coleta.quantidadeColetada) {
          throw new Error(
            `Quantidade coletada excede a reserva no endereço ${estoqueOrigem.endereco.codigo}.`
          );
        }

        await tx.estoqueFisico.update({
          where: { id: estoqueOrigem.id },
          data: { quantidadeReservada: { decrement: coleta.quantidadeColetada } },
        });

        await this.estoqueService.movimentar(
          {
            produtoId: estoqueOrigem.produtoId,
            loteId: estoqueOrigem.loteId,
            enderecoOrigemCodigo: estoqueOrigem.endereco.codigo,
            enderecoDestinoCodigo: dto.docaSaidaCodigo,
            quantidadeUnidades: coleta.quantidadeColetada,
            tipo: TipoMovimentacao.TRANSFERENCIA_INTERNA,
            documentoRef: `PICK-PED-${pedido.numeroPedido}`,
            usuarioId: dto.usuarioId,
          },
          tx
        );

        const acumulado = atendidoPorProduto.get(estoqueOrigem.produtoId) ?? 0;
        atendidoPorProduto.set(estoqueOrigem.produtoId, acumulado + coleta.quantidadeColetada);
      }

      for (const item of pedido.itens) {
        const qtdAtendida = atendidoPorProduto.get(item.produtoId) ?? 0;
        await tx.pedidoItem.update({
          where: { id: item.id },
          data: { quantidadeAtendida: qtdAtendida },
        });
      }

      return tx.pedido.update({
        where: { id: pedido.id },
        data: { status: StatusPedido.CONFERIDO },
      });
    });
  }

  async expedirPedido(dto: ExpedirPedidoDTO) {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id: dto.pedidoId },
        include: { itens: true },
      });

      if (!pedido || pedido.status !== StatusPedido.CONFERIDO) {
        throw new Error('Apenas pedidos com status CONFERIDO podem ser expedidos.');
      }

      const docaSaida = await tx.endereco.findUnique({
        where: { codigo: dto.docaSaidaCodigo },
      });

      if (!docaSaida) {
        throw new Error(`Doca de saída '${dto.docaSaidaCodigo}' não encontrada.`);
      }

      for (const item of pedido.itens) {
        let qtdParaBaixar = Number(item.quantidadeAtendida);
        if (qtdParaBaixar <= 0) continue;

        const saldosDoca = await tx.estoqueFisico.findMany({
          where: {
            produtoId: item.produtoId,
            enderecoId: docaSaida.id,
            quantidadeDisponivel: { gt: 0 },
          },
          orderBy: { lote: { dataValidade: 'asc' } },
        });

        for (const saldo of saldosDoca) {
          if (qtdParaBaixar <= 0) break;

          const livre = Number(saldo.quantidadeDisponivel) - Number(saldo.quantidadeReservada);
          const baixarAgora = Math.min(livre, qtdParaBaixar);
          if (baixarAgora <= 0) continue;

          await this.estoqueService.movimentar(
            {
              produtoId: item.produtoId,
              loteId: saldo.loteId,
              enderecoOrigemCodigo: docaSaida.codigo,
              quantidadeUnidades: baixarAgora,
              tipo: TipoMovimentacao.SAIDA_VENDA,
              documentoRef: pedido.chaveNfe ?? `PED-${pedido.numeroPedido}`,
              usuarioId: dto.usuarioId,
            },
            tx
          );

          qtdParaBaixar -= baixarAgora;
        }

        if (qtdParaBaixar > 0) {
          throw new Error(`Saldo insuficiente na doca ${docaSaida.codigo} para expedir o produto.`);
        }
      }

      return tx.pedido.update({
        where: { id: pedido.id },
        data: { status: StatusPedido.FATURADO },
      });
    });
  }
}
