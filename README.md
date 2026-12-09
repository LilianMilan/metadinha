# Metadinha

PWA para dividir as contas da casa meio a meio entre duas pessoas.

- Lê a fatura do cartão em PDF **no navegador** (pdf.js): o arquivo nunca sai do aparelho,
  só os lançamentos extraídos vão para o banco.
- Classifica os lançamentos por categoria e aprende as escolhas de divisão.
- Planeja quanto a outra pessoa paga em cada data e controla os adiantamentos.
- Dois papéis: dona (edita tudo) e leitor (só visualiza), garantidos por Row Level Security.

## Stack

Vite · React · TypeScript · Supabase (Auth com link mágico, Postgres, RLS, Edge Functions) ·
pdf.js · Vitest · oxlint · Prettier · Netlify

## Rodando localmente

```bash
nvm use            # Node 24
npm install
cp .env.example .env.local   # preencha com os dados do seu projeto Supabase
npm run dev
```

| Script               | O que faz                              |
| -------------------- | -------------------------------------- |
| `npm run dev`        | servidor de desenvolvimento            |
| `npm run check`      | typecheck + lint + formatação + testes |
| `npm run build`      | build de produção                      |
| `npm run test:watch` | testes em modo watch                   |

## Estrutura

```
src/
  app/         App, rotas e layout
  features/    uma pasta por tela
  domain/      regras de negócio puras (parser da fatura, divisão, plano de pagamentos)
  lib/         cliente Supabase e utilitários
  components/  UI compartilhada
  styles/      CSS global
supabase/      config e migrations SQL
```

## Dados de teste

Os testes que usam uma fatura real procuram o PDF em `fixtures/`, que não faz parte deste
repositório. Sem ele, esses testes são pulados e os demais rodam normalmente.
