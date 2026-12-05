import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/server/better-auth";

/** #11 Better Auth's HTTP endpoints (sign-in, sign-up, sign-out, session) under /api/auth. */
export const { GET, POST } = toNextJsHandler(auth);
