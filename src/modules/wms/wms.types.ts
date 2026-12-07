import { TipoMovimentacao } from '@prisma/client';

export interface ItemConferenciaDTO {
  codigoBarras: string;
  quantidadeLida: number;
  numeroLote?: string;
  dataFabricacao?: Date;
  dataValidade?: Date;
}

export interface RealizarRecebimentoCegoDTO {
  pedidoId: string;
  docaEntradaCodigo: string;
  usuarioId: string;
  itensConferidos: ItemConferenciaDTO[];
}

export interface MovimentarEstoqueDTO {
  produtoId: string;
  loteId?: string | null;
  enderecoOrigemCodigo?: string;
  enderecoDestinoCodigo?: string;
  quantidadeUnidades: number;
  tipo: TipoMovimentacao;
  documentoRef?: string;
  usuarioId: string;
}

export interface PutAwayDTO {
  produtoId: string;
  loteId?: string | null;
  docaOrigemCodigo: string;
  enderecoDestinoCodigo: string;
  quantidadeUnidades: number;
  usuarioId: string;
  documentoRef?: string;
}
