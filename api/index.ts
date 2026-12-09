/**
 * Vercel Function: every /api/* request is rewritten here (see vercel.json)
 * and handled by the same Hono app used in local development.
 */
import { handle } from "hono/vercel";
import app from "../apps/api/src/app";

const handler = handle(app);

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
