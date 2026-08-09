# AM Craft Aviation Sales Copilot

AI-powered sales intelligence over AM Craft aviation datasets (Airlines, Engine MRO, MRO Companies). Natural-language search retrieves relevant rows with **pgvector**, then grounds answers with OpenAI — never the full database.

## Stack

Next.js 15 · React 19 · TypeScript · Tailwind · Prisma · PostgreSQL + pgvector · OpenAI

## Quick start (local Docker)

1. Start Postgres with pgvector:

```bash
docker compose up -d
```

2. Configure env:

```bash
cp .env.example .env
# set OPENAI_API_KEY
```

3. Install, migrate, import, run:

```bash
npm install
npx prisma migrate dev --name init
npm run db:import
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Neon + Vercel

### Neon

1. Create a Neon project and enable pgvector (`CREATE EXTENSION vector;` — also applied by migration).
2. Copy the **pooled** connection string → `DATABASE_URL`.
3. Copy the **direct** connection string → `DIRECT_URL`.
4. Set `OPENAI_API_KEY`.
5. From your machine:

```bash
npx prisma migrate deploy
npm run db:import
```

### Vercel

1. Import this Git repo into Vercel.
2. Set env vars: `DATABASE_URL`, `DIRECT_URL`, `OPENAI_API_KEY`.
3. Deploy. Build runs `prisma generate && next build`.

Excel import is a local/CI one-shot against Neon — not executed inside Vercel request handlers.

## Example questions

- Which airlines operate more than 200 aircraft?
- Which engine MROs support LEAP engines?
- Find companies in Europe.
- Show warm prospects.
- Find similar companies to Turkish Technic.

## Architecture

- **Domain tables:** `Airline`, `EngineMro`, `Mro` (+ join tables for linkages)
- **Shared search index:** `SearchDocument` with `vector(1536)` embeddings
- **RAG:** embed query → top-k documents → hydrate entities → GPT structured answer

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run db:import` | Parse `data/*.xlsx`, resolve links, score, embed |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run dev` | Local Next.js |
