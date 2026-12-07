import { PrismaClient, TipoEndereco, TipoMovimentacao } from '@prisma/client';
import { PutAwayDTO } from './wms.types';
import { EstoqueService } from './estoque.service';

export class PutAwayService {
  constructor(private prisma: PrismaClient, private estoqueService: EstoqueService) {}

  async sugerirEnderecoGuarda(produtoId: string, loteId?: string | null) {
    const estoqueExistente = await this.prisma.estoqueFisico.findFirst({
      where: {
        produtoId,
        loteId: loteId ?? null,
        quantidadeDisponivel: { gt: 0 },
        endereco: {
          bloqueado: false,
          tipo: { in: [TipoEndereco.PICKING, TipoEndereco.PULMAO] },
        },
      },
      include: { endereco: true },
      orderBy: { endereco: { ordemRoteiro: 'asc' } },
    });

    if (estoqueExistente) {
      return { estrategia: 'CONSOLIDACAO', endereco: estoqueExistente.endereco };
    }

    const enderecoVazio = await this.prisma.endereco.findFirst({
      where: {
        bloqueado: false,
        tipo: { in: [TipoEndereco.PULMAO, TipoEndereco.PICKING] },
        estoques: { none: { quantidadeDisponivel: { gt: 0 } } },
      },
      orderBy: { ordemRoteiro: 'asc' },
    });

    if (!enderecoVazio) {
      throw new Error('Nenhum endereço disponível para armazenagem no momento.');
    }

    return { estrategia: 'ENDERECO_VAZIO', endereco: enderecoVazio };
  }

  async executarPutAway(dto: PutAwayDTO) {
    return this.estoqueService.movimentar({
      produtoId: dto.produtoId,
      loteId: dto.loteId,
      enderecoOrigemCodigo: dto.docaOrigemCodigo,
      enderecoDestinoCodigo: dto.enderecoDestinoCodigo,
      quantidadeUnidades: dto.quantidadeUnidades,
      tipo: TipoMovimentacao.TRANSFERENCIA_INTERNA,
      documentoRef: dto.documentoRef ?? 'PUT-AWAY',
      usuarioId: dto.usuarioId,
    });
  }
}
