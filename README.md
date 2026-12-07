
# 📦 ERP + WMS Core — Gestão Logística & Retaguarda Comercial

![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-5.1-000000?style=for-the-badge&logo=fastify&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge)

Sistema integrado de retaguarda comercial (**ERP** inspirado na arquitetura Consinco) e gerenciamento de armazéns (**WMS**), projetado para operações de distribuição e atacado. O projeto modela o ciclo logístico de ponta a ponta — desde a conferência cega na doca de recebimento com conversão automática de embalagens (**EAN-13 / DUN-14**) até a separação inteligente por **FEFO** (*First Expire, First Out*), trilha de auditoria imutável (**Kardex**) e interface operacional de **Coletor Zebra**.

🔗 **[Acessar Demonstração Interativa (Coletor Zebra + Mapa WMS + Kardex)](https://josecelsodelucas2-lgtm.github.io/erp-wms-core/)**

---

## 🎯 Principais Funcionalidades

* **Hierarquia Multi-Embalagem (EAN-13 & DUN-14):** Conversão automática de fatores entre `UNIDADE`, `CAIXA`, `FARDO` e `PALETE` no ato da bipagem.
* **Recebimento & Conferência Cega:** Validação de lotes, controle rigoroso de *shelf-life* mínimo na entrada e detecção automática de divergências entre o pedido de compra/NF-e e o físico conferido.
* **Endereçamento Inteligente (*Put-Away*):** Sugestão automatizada de armazenagem priorizando consolidação de lotes ou endereços vazios (`DOCA_ENTRADA` → `PULMAO` / `PICKING`).
* **Motor de Picking FEFO & Quebra de Lotes:** Alocação e reserva transacional de estoque priorizando os lotes com data de validade mais próxima, ordenados pelo roteiro físico do galpão (`rua`, `prédio`, `nível`, `apartamento`).
* **Kardex Imutável:** Registro histórico completo de todas as movimentações físicas e contábeis (`ENTRADA_COMPRA`, `SAIDA_VENDA`, `TRANSFERENCIA_INTERNA`, `AJUSTE_INVENTARIO`) com saldo anterior, saldo posterior, documento de referência e operador responsável.
* **Terminal Coletor Zebra (Web UI):** Interface responsiva em tema escuro otimizada para coletores de dados industriais (estilo Zebra TC/MC) com feedback sonoro (*Web Audio API*) e modo *standalone* ou integrado à API.

---

## 🔄 Fluxo Operacional End-to-End

```text
[Fornecedor / NF-e]
       │
       ▼
1. RECEBIMENTO CEGO (Doca Entrada) ──► Valida Shelf-Life & Converte DUN-14 → UN
       │
       ▼
2. PUT-AWAY / GUARDA ───────────────► Transfere Doca → Pulmão / Picking
       │
       ▼
3. ONDA DE PICKING (FEFO) ──────────► Reserva Lotes por Validade & Roteiro
       │
       ▼
4. SEPARAÇÃO & EXPEDIÇÃO ───────────► Baixa Estoque na Doca Saída & Grava Kardex
