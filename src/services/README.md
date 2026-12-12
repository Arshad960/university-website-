# services

The data-access layer. UI code never writes Supabase queries itself; it calls
these functions.

```ts
import { createClient } from "@/lib/supabase/server"; // or ".../client" in Client Components
import { listClasses } from "@/services";

const db = await createClient();
const classes = await listClasses(db);
```

- Every function takes the Supabase client as its **first argument**.
- Every function **throws `ServiceError`** on failure (`error.isPermissionDenied`,
  `isDuplicate`, `isForeignKeyViolation`, `isInvalidData` help you show the right message).
- Security is enforced by **Row Level Security in the database**. A service
  function that the current user is not allowed to run fails or returns fewer rows;
  these functions never check roles themselves.

| File | Covers |
| --- | --- |
| `students.ts` | list/search students, profile updates, class rosters, enrollments |
| `teachers.ts` | list/search teachers, class/section/subject assignments |
| `classes.ts` | classes and sections |
| `subjects.ts` | subjects |
| `academic-years.ts` | academic years |
| `exams.ts` | exams, exam subjects, publish and lock |
| `marks.ts` | read marks, save marks (upsert) |
| `results.ts` | read and store results (no calculation yet) |
| `health.ts` | connection check |
| `base.ts` | `DbClient`, `ServiceError`, pagination helpers |

Status: type-checked, not yet run against a live Supabase project.

## AI integration boundary

This project contains no AI code. The AI modules (Zaid, Saif Ullah) will be
integrated later through HTTP APIs only. When that happens, add a typed client
under `services/ai/` and keep it separate from the core result-management
services, so either side can change without breaking the other.
