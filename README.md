# Votação Jantar de Natal • Worten

Aplicação web simples para votação dos 5 prémios do Jantar de Natal entre colaboradores da loja, pronta para deploy na **Vercel**.

## Funcionalidades

- **Link de Votação (`/`)**:
  - Interface mobile-first com pesquisa de colaboradores por categoria.
  - Barra de progresso e validação de todas as categorias.
  - Proteção contra votos duplicados no mesmo dispositivo.
- **Acesso Restrito (`/admin`)**:
  - Protegido por password (default: `worten2026`, configurável via variável de ambiente `ADMIN_PASSWORD`).
  - **Resultados em tempo real** com ranking, percentagens e exportação para CSV.
  - **Modo Revelação (Jantar)** para anunciar os vencedores um a um.
  - **Configurar**: editar as 5 categorias, colar a lista completa de colaboradores e abrir/fechar a votação.

## Desenvolvimento Local

```bash
npm install
npm run dev
```

Localmente os votos são guardados em `.local-votes.json` (ignorado pelo Git).

## Deploy na Vercel

1. Faz push deste repositório para o GitHub e importa o projeto na Vercel.
2. Em **Storage** na Vercel, cria uma base de dados **Upstash Redis** (gratuita) e liga ao projeto — isso adiciona automaticamente `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` (ou `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
3. (Opcional) Define `ADMIN_PASSWORD` em **Settings → Environment Variables** para alterar a password padrão (`worten2026`).
4. Faz Redeploy e partilha o link com a equipa!
