# services

Data-access layer. Each file here wraps Supabase queries or HTTP calls for one
domain (e.g. `students.ts`, `results.ts`) and returns typed data. Components and
hooks call services; they never talk to Supabase directly.

Empty until Phase 2, when the database schema exists.

## AI integration boundary

This project contains no AI code. The AI modules (Zaid, Saif Ullah) will be
integrated later through HTTP APIs only. When that happens, add a typed client
under `services/ai/` and keep it separate from the core result-management
services, so either side can change without breaking the other.
