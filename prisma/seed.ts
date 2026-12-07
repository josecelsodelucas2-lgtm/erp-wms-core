import {
  PrismaClient,
  StatusPedido,
  TipoEmbalagem,
  TipoEndereco,
  TipoMovimentacao,
  TipoPedido,
} from '@prisma/client';
import { createHash } from 'crypto';

const prisma = new PrismaClient();

function hashSenha(senha: string): string {
  return createHash('sha256').update(senha).digest('hex');
}

async function main() {
  console.log('Iniciando seed do banco ERP + WMS...');

  await prisma.movimentacaoEstoque.deleteMany();
  await prisma.estoqueFisico.deleteMany();
  await prisma.lote.deleteMany();
  await prisma.pedidoItem.deleteMany();
  await prisma.pedido.deleteMany();
  await prisma.produtoEmbalagem.deleteMany();
  await prisma.produto.deleteMany();
  await prisma.endereco.deleteMany();
  await prisma.parceiro.deleteMany();
  await prisma.usuario.deleteMany();

  const admin = await prisma.usuario.create({
    data: {
      nome: 'Carlos Silva (Supervisor Logística)',
      email: 'admin@wms.local',
      senhaHash: hashSenha('123456'),
      perfil: 'ADMIN',
    },
  });

  const conferente = await prisma.usuario.create({
    data: {
      nome: 'Mariana Souza (Conferente Doca)',
      email: 'conferente@wms.local',
      senhaHash: hashSenha('123456'),
      perfil: 'CONFERENTE',
    },
  });

  const separador = await prisma.usuario.create({
    data: {
      nome: 'João Pereira (Operador Coletor)',
      email: 'operador@wms.local',
      senhaHash: hashSenha('123456'),
      perfil: 'SEPARADOR',
    },
  });

  const fornecedor = await prisma.parceiro.create({
    data: {
      razaoSocial: 'Laticínios e Alimentos Vale Verde S.A.',
      cnpjCpf: '12345678000190',
      tipo: 'FORNECEDOR',
    },
  });

  const clienteLoja = await prisma.parceiro.create({
    data: {
      razaoSocial: 'Supermercado Bom Preço - Filial 04',
      cnpjCpf: '98765432000110',
      tipo: 'CLIENTE',
    },
  });

  const docaEntrada = await prisma.endereco.create({
    data: {
      codigo: 'DOCA-ENT-01',
      rua: 'D0',
      predio: '01',
      nivel: '00',
      apartamento: '01',
      tipo: TipoEndereco.DOCA_ENTRADA,
      ordemRoteiro: 1,
    },
  });

  const docaSaida = await prisma.endereco.create({
    data: {
      codigo: 'DOCA-SAI-01',
      rua: 'D0',
      predio: '02',
      nivel: '00',
      apartamento: '01',
      tipo: TipoEndereco.DOCA_SAIDA,
      ordemRoteiro: 999,
    },
  });

  const endPicking1 = await prisma.endereco.create({
    data: {
      codigo: 'R01-P01-N01-A01',
      rua: 'R01',
      predio: 'P01',
      nivel: 'N01',
      apartamento: 'A01',
      tipo: TipoEndereco.PICKING,
      capacidadeMaxKg: 500,
      ordemRoteiro: 10,
    },
  });

  const endPicking2 = await prisma.endereco.create({
    data: {
      codigo: 'R01-P02-N01-A01',
      rua: 'R01',
      predio: 'P02',
      nivel: 'N01',
      apartamento: 'A01',
      tipo: TipoEndereco.PICKING,
      capacidadeMaxKg: 500,
      ordemRoteiro: 20,
    },
  });

  const endPulmao1 = await prisma.endereco.create({
    data: {
      codigo: 'R01-P01-N03-A01',
      rua: 'R01',
      predio: 'P01',
      nivel: 'N03',
      apartamento: 'A01',
      tipo: TipoEndereco.PULMAO,
      capacidadeMaxKg: 1200,
      ordemRoteiro: 30,
    },
  });

  const produtoLeite = await prisma.produto.create({
    data: {
      sku: 'BEB-00105',
      descricao: 'LEITE INTEGRAL UHT LONGA VIDA 1L',
      descricaoCurta: 'LEITE UHT 1L',
      controlaLote: true,
      controlaValidade: true,
      diasShelfLife: 60,
      pesoLiquidoKg: 1.03,
      embalagens: {
        create: [
          {
            tipo: TipoEmbalagem.UNIDADE,
            codigoBarras: '7891000100101',
            fatorConversao: 1,
            pesoBrutoKg: 1.05,
            embalagemPadrao: false,
          },
          {
            tipo: TipoEmbalagem.CAIXA,
            codigoBarras: '17891000100108',
            fatorConversao: 12,
            pesoBrutoKg: 12.8,
            embalagemPadrao: true,
          },
        ],
      },
    },
  });

  const produtoCafe = await prisma.produto.create({
    data: {
      sku: 'MER-00240',
      descricao: 'CAFE TORRADO E MOIDO TRADICIONAL 500G',
      descricaoCurta: 'CAFE TRAD 500G',
      controlaLote: true,
      controlaValidade: true,
      diasShelfLife: 90,
      pesoLiquidoKg: 0.5,
      embalagens: {
        create: [
          {
            tipo: TipoEmbalagem.UNIDADE,
            codigoBarras: '7892000200205',
            fatorConversao: 1,
            pesoBrutoKg: 0.52,
            embalagemPadrao: false,
          },
          {
            tipo: TipoEmbalagem.FARDO,
            codigoBarras: '17892000200202',
            fatorConversao: 10,
            pesoBrutoKg: 5.3,
            embalagemPadrao: true,
          },
        ],
      },
    },
  });

  const loteLeiteMaisAntigo = await prisma.lote.create({
    data: {
      produtoId: produtoLeite.id,
      numeroLote: 'LT-2026-09A',
      dataFabricacao: new Date('2026-09-10'),
      dataValidade: new Date('2027-03-10'),
    },
  });

  const loteLeiteMaisNovo = await prisma.lote.create({
    data: {
      produtoId: produtoLeite.id,
      numeroLote: 'LT-2026-11B',
      dataFabricacao: new Date('2026-11-15'),
      dataValidade: new Date('2027-05-15'),
    },
  });

  await prisma.estoqueFisico.create({
    data: {
      produtoId: produtoLeite.id,
      enderecoId: endPicking2.id,
      loteId: loteLeiteMaisAntigo.id,
      quantidadeDisponivel: 24,
      quantidadeReservada: 0,
    },
  });

  await prisma.estoqueFisico.create({
    data: {
      produtoId: produtoLeite.id,
      enderecoId: endPicking1.id,
      loteId: loteLeiteMaisNovo.id,
      quantidadeDisponivel: 120,
      quantidadeReservada: 0,
    },
  });

  await prisma.movimentacaoEstoque.createMany({
    data: [
      {
        tipo: TipoMovimentacao.AJUSTE_INVENTARIO,
        produtoId: produtoLeite.id,
        loteId: loteLeiteMaisAntigo.id,
        enderecoDestinoId: endPicking2.id,
        quantidade: 24,
        saldoAnterior: 0,
        saldoPosterior: 24,
        documentoRef: 'SALDO-INICIAL-SEED',
        usuarioId: admin.id,
      },
      {
        tipo: TipoMovimentacao.AJUSTE_INVENTARIO,
        produtoId: produtoLeite.id,
        loteId: loteLeiteMaisNovo.id,
        enderecoDestinoId: endPicking1.id,
        quantidade: 120,
        saldoAnterior: 24,
        saldoPosterior: 144,
        documentoRef: 'SALDO-INICIAL-SEED',
        usuarioId: admin.id,
      },
    ],
  });

  const pedidoCompra = await prisma.pedido.create({
    data: {
      tipo: TipoPedido.COMPRA,
      status: StatusPedido.ABERTO,
      chaveNfe: '35261212345678000190550010000045121000045129',
      parceiroId: fornecedor.id,
      usuarioId: admin.id,
      observacao: 'Compra de reposição de café torrado (20 fardos = 200 UN)',
      itens: {
        create: [
          {
            produtoId: produtoCafe.id,
            quantidadeSolicitada: 200,
            valorUnitario: 14.5,
          },
        ],
      },
    },
  });

  const pedidoVenda = await prisma.pedido.create({
    data: {
      tipo: TipoPedido.VENDA,
      status: StatusPedido.ABERTO,
      parceiroId: clienteLoja.id,
      usuarioId: admin.id,
      observacao: 'Pedido loja 04 - Teste de quebra FEFO entre 2 lotes',
      itens: {
        create: [
          {
            produtoId: produtoLeite.id,
            quantidadeSolicitada: 36,
            valorUnitario: 4.89,
          },
        ],
      },
    },
  });

  console.log('Seed concluído com sucesso! IDs gerados:');
  console.table({
    Admin_ID: admin.id,
    Conferente_ID: conferente.id,
    Separador_ID: separador.id,
    Produto_Leite_ID: produtoLeite.id,
    Produto_Cafe_ID: produtoCafe.id,
    Pedido_Compra_ID: pedidoCompra.id,
    Pedido_Venda_ID: pedidoVenda.id,
    Doca_Entrada: docaEntrada.codigo,
    Doca_Saida: docaSaida.codigo,
    Pulmao_Livre: endPulmao1.codigo,
  });
}

main()
  .catch((e) => {
    console.error('Erro ao executar seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
