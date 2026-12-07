import { PrismaClient, StatusPedido, TipoMovimentacao } from '@prisma/client';
import { RealizarRecebimentoCegoDTO } from './wms.types';
import { EstoqueService } from './estoque.service';

export class RecebimentoService {
  constructor(private prisma: PrismaClient, private estoqueService: EstoqueService) {}

  async processarConferenciaCega(dto: RealizarRecebimentoCegoDTO) {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id: dto.pedidoId },
        include: { itens: true },
      });

      if (!pedido || pedido.tipo !== 'COMPRA') {
        throw new Error('Pedido de compra inválido ou não encontrado.');
      }

      if (pedido.status === StatusPedido.CONFERIDO || pedido.status === StatusPedido.FATURADO) {
        throw new Error('Este pedido já foi conferido anteriormente.');
      }

      const consolidadoPorProduto = new Map<string, number>();

      for (const leitura of dto.itensConferidos) {
        const embalagem = await tx.produtoEmbalagem.findUnique({
          where: { codigoBarras: leitura.codigoBarras },
          include: { produto: true },
        });

        if (!embalagem) {
          throw new Error(`Código de barras '${leitura.codigoBarras}' não cadastrado.`);
        }

        const { produto } = embalagem;
        const qtdEmUnidades = leitura.quantidadeLida * embalagem.fatorConversao;
        let loteId: string | null = null;

        if (produto.controlaLote || produto.controlaValidade) {
          if (!leitura.numeroLote) {
            throw new Error(`O produto [${produto.sku}] exige informação de Lote.`);
          }

          if (produto.controlaValidade) {
            if (!leitura.dataValidade) {
              throw new Error(`O produto [${produto.sku}] exige Data de Validade.`);
            }

            if (produto.diasShelfLife) {
              const dataMinima = new Date();
              dataMinima.setDate(dataMinima.getDate() + produto.diasShelfLife);

              if (new Date(leitura.dataValidade) < dataMinima) {
                throw new Error(
                  `Validade rejeitada para [${produto.sku}]. Shelf-life mínimo exigido: ${produto.diasShelfLife} dias.`
                );
              }
            }
          }

          const lote = await tx.lote.upsert({
            where: {
              produtoId_numeroLote: { produtoId: produto.id, numeroLote: leitura.numeroLote },
            },
            update: {},
            create: {
              produtoId: produto.id,
              numeroLote: leitura.numeroLote,
              dataFabricacao: leitura.dataFabricacao,
              dataValidade: leitura.dataValidade,
            },
          });

          loteId = lote.id;
        }

        const atual = consolidadoPorProduto.get(produto.id) ?? 0;
        consolidadoPorProduto.set(produto.id, atual + qtdEmUnidades);

        await this.estoqueService.movimentar(
          {
            produtoId: produto.id,
            loteId,
            enderecoDestinoCodigo: dto.docaEntradaCodigo,
            quantidadeUnidades: qtdEmUnidades,
            tipo: TipoMovimentacao.ENTRADA_COMPRA,
            documentoRef: pedido.chaveNfe ?? `PED-${pedido.numeroPedido}`,
            usuarioId: dto.usuarioId,
          },
          tx
        );
      }

      const divergencias: Array<{ produtoId: string; esperado: number; conferido: number }> = [];

      for (const itemPedido of pedido.itens) {
        const qtdConferida = consolidadoPorProduto.get(itemPedido.produtoId) ?? 0;
        const qtdEsperada = Number(itemPedido.quantidadeSolicitada);

        await tx.pedidoItem.update({
          where: { id: itemPedido.id },
          data: { quantidadeAtendida: qtdConferida },
        });

        if (qtdConferida !== qtdEsperada) {
          divergencias.push({
            produtoId: itemPedido.produtoId,
            esperado: qtdEsperada,
            conferido: qtdConferida,
          });
        }
      }

      const novoStatus =
        divergencias.length > 0 ? StatusPedido.AGUARDANDO_CONFERENCIA : StatusPedido.CONFERIDO;

      await tx.pedido.update({
        where: { id: pedido.id },
        data: { status: novoStatus },
      });

      return { pedidoId: pedido.id, status: novoStatus, divergencias };
    });
  }
}
