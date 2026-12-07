# ERP + WMS Core (Arquitetura Estilo Consinco & Logística de Armazéns)

Sistema de retaguarda comercial (**ERP**) integrado a um gerenciador de operações logísticas (**WMS**), com conversão automática de embalagens (EAN-13 / DUN-14), conferência cega, regra **FEFO** (*First Expire, First Out*), trilha de auditoria imutável (**Kardex**) e interface de **Coletor Zebra**.

## Como Executar Localmente

```bash
# 1. Subir PostgreSQL e Redis
docker-compose up -d

# 2. Instalar dependências, rodar migrations e popular dados iniciais
npm install
npx prisma migrate dev --name init
npm run db:seed

# 3. Iniciar a API
npm run dev

