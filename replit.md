# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Voice AI Agent application with real-time voice conversation using OpenAI gpt-audio speech-to-speech.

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
- **AI**: OpenAI via Replit AI Integrations (gpt-audio for voice, gpt-5.2 for text)

## Artifacts

- **voice-ai-agent** (previewPath: `/`) — Main React+Vite frontend with voice AI interface
- **api-server** (previewPath: `/api`) — Express backend with OpenAI routes

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Architecture

### Frontend (`artifacts/voice-ai-agent/`)
- React + Vite + Tailwind CSS + shadcn/ui
- Dark theme with electric cyan accent (#00CCFF-ish)
- Pages: `/` (VoiceAgent main screen), `/history` (conversation history)
- Voice recording via `@workspace/integrations-openai-ai-react`'s `useVoiceStream` hook
- Audio playback worklet at `public/audio-playback-worklet.js`

### Backend (`artifacts/api-server/`)
- Express 5 API at `/api`
- OpenAI routes at `/api/openai/conversations/*`
- Voice messages endpoint: `POST /api/openai/conversations/:id/voice-messages`
- Text messages endpoint: `POST /api/openai/conversations/:id/messages`
- Uses `gpt-audio` model for speech-to-speech voice, `gpt-5.2` for text chat

### Database
- Tables: `conversations`, `messages` (see `lib/db/src/schema/`)

## Environment Variables
- `AI_INTEGRATIONS_OPENAI_BASE_URL` — set by Replit AI Integrations
- `AI_INTEGRATIONS_OPENAI_API_KEY` — set by Replit AI Integrations
- `DATABASE_URL` — PostgreSQL connection string

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
