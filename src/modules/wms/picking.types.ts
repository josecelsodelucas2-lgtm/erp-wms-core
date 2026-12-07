export interface TarefaPicking {
  estoqueFisicoId: string;
  produtoId: string;
  sku: string;
  descricaoCurta: string;
  enderecoCodigo: string;
  ordemRoteiro: number;
  loteId: string | null;
  numeroLote: string | null;
  dataValidade: Date | null;
  quantidadeSeparar: number;
}

export interface GerarOndaPickingResult {
  pedidoId: string;
  numeroPedido: number;
  roteiroSeparacao: TarefaPicking[];
}

export interface ConfirmarColetaItemDTO {
  estoqueFisicoId: string;
  quantidadeColetada: number;
}

export interface ConfirmarSeparacaoPedidoDTO {
  pedidoId: string;
  docaSaidaCodigo: string;
  usuarioId: string;
  itensColetados: ConfirmarColetaItemDTO[];
}

export interface ExpedirPedidoDTO {
  pedidoId: string;
  docaSaidaCodigo: string;
  usuarioId: string;
}
