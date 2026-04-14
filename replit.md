# Workspace

## Overview

pnpm workspace monorepo using TypeScript. **Customer Support Voice Agent Platform** with two parallel voice stacks:
1. Browser-based push-to-talk via OpenAI gpt-audio (WebSocket streaming)
2. Real-time live call via LiveKit Python agent (`main.py`) with Deepgram STT, Google Gemini LLM, Cartesia TTS

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI (browser)**: OpenAI via Replit AI Integrations (gpt-audio for voice)
- **AI (LiveKit)**: Deepgram STT + Google Gemini Flash + Cartesia TTS

## Artifacts

- **voice-ai-agent** (previewPath: `/`) — React+Vite frontend: home, history, tickets, admin pages
- **api-server** (previewPath: `/api`) — Express backend with OpenAI + support routes
- **LiveKit Voice Agent** — Python worker (`main.py`) that joins LiveKit rooms

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Architecture

### Frontend (`artifacts/voice-ai-agent/`)
- React + Vite + Tailwind CSS + shadcn/ui
- Dark theme with electric cyan accent
- Pages:
  - `/` — Live Voice Call (LiveKit) + Chat Session (OpenAI push-to-talk)
  - `/history` — Conversation history
  - `/tickets` — Support tickets dashboard (view, filter, update status, delete)
  - `/admin` — Agent config + knowledge base editor (YAML + Markdown)
- Voice recording via `useVoiceChat` hook at `src/hooks/useVoiceChat.ts`
- LiveKit room client via `@livekit/components-react` + `livekit-client`

### Backend (`artifacts/api-server/`)
- Express 5 API at `/api`
- **OpenAI routes** at `/api/openai/conversations/*`
- **Support routes** at `/api/support/`:
  - `GET/POST /support/tickets` — list / create tickets
  - `GET/PATCH/DELETE /support/tickets/:id` — get / update / delete ticket
  - `POST /support/escalate` — log escalation
  - `GET/PUT /support/config` — read / write agent config YAML + knowledge base MD
  - `POST /support/livekit-token` — generate signed LiveKit room JWT for browser client
- Token generation uses `livekit-server-sdk`

### LiveKit Python Agent (`main.py`)
- Connects to LiveKit cloud via `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- Loads `config/agent_config.yaml` for persona/tone/escalation rules
- Loads `config/knowledge_base.md` for FAQ answers
- Function tools: `create_support_ticket`, `escalate_to_human`, `search_knowledge_base`
- Room naming convention: `support-{timestamp}` (auto-created by frontend)

### Configuration Files
- `config/agent_config.yaml` — company name, agent persona, tone, escalation triggers, ticket triggers
- `config/knowledge_base.md` — FAQs, policies, SLA table (Markdown, edited via Admin page)

### Database
- `conversations` — id, title, status, summary, createdAt
- `messages` — id, conversationId, role, content, createdAt
- `support_tickets` — id, conversationId, title, description, status, priority, createdAt, updatedAt

## Environment Variables
- `AI_INTEGRATIONS_OPENAI_BASE_URL` — set by Replit AI Integrations
- `AI_INTEGRATIONS_OPENAI_API_KEY` — set by Replit AI Integrations
- `DATABASE_URL` — PostgreSQL connection string
- `LIVEKIT_URL` — LiveKit cloud WebSocket URL
- `LIVEKIT_API_KEY` — LiveKit API key
- `LIVEKIT_API_SECRET` — LiveKit API secret
- `DEEPGRAM_API_KEY` — Deepgram STT
- `GOOGLE_API_KEY` — Google Gemini
- `CARTESIA_API_KEY` — Cartesia TTS

## Important Notes
- Never import `zod` directly in `api-server` routes — use `@workspace/api-zod` generated schemas instead
- LiveKit agent uses `python3 main.py dev` (dev mode avoids port conflict with mockup-sandbox on 8081)
- `useVoiceChat` hook lives at `artifacts/voice-ai-agent/src/hooks/useVoiceChat.ts` — do NOT import from workspace packages (causes React duplication)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
