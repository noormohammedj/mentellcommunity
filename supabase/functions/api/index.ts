// Mentell API layer ("api" Edge Function). See handler.ts for what it does and routes.ts for every route.
// Deploy: supabase functions deploy api --no-verify-jwt
import { handle } from './handler.ts';

Deno.serve(handle);
