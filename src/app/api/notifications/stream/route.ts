import { getSessionCookie } from "@/lib/auth/session";

// This BFF layer normally goes through Server Actions calling api.ts, but a
// live stream can't be a Server Action — the browser needs a real HTTP
// connection to hold open. This route exists purely to relay that stream:
// it never talks to Supabase itself, just forwards the Express backend's
// SSE response through Next.js using the session's own access token, the
// same auth every other backend call in this app already uses.
const API_URL = process.env.API_URL ?? "http://localhost:4000";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionCookie();
  if (!session) {
    return new Response(null, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/notifications/stream`, {
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        Accept: "text/event-stream",
      },
      cache: "no-store",
    });
  } catch {
    return new Response(null, { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return new Response(null, { status: upstream.status || 502 });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Same reason the backend sets this on its own response: stops an
      // intermediate proxy in front of Next.js from buffering the stream
      // instead of flushing each event as it arrives.
      "X-Accel-Buffering": "no",
    },
  });
}
