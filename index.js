/**
 * Host half of the "speak as the assistant" bundle.
 *
 * Instead of writing log events, this plugin answers the NEXT turn: the operator
 * stages a text here, sends an ordinary message, and that turn's model stream is
 * produced from the staged text without a provider call. The agent loop then
 * records an ordinary `assistant/message` — the same event, shape, and render
 * path as any real reply, so nothing downstream can tell the difference.
 *
 * @module dsh-ai-voice
 */

/** Authenticated route shared with the Client half; it keeps the `/api` prefix. */
const ROUTE_PATH = '/api/local/dsh-ai-voice/pending';

/** Cordis plugin row name (diagnostics and row identity). */
const name = 'ai-voice';

/** Services this plugin requires; it stays inactive where any is missing. */
const inject = ['connection', 'agents'];

/** How long a staged text waits for its turn before it is dropped, in ms. */
const PENDING_TTL_MS = 10 * 60 * 1000;

/**
 * The staged replacement: the Session whose next reply it answers, its text,
 * and when it was staged. One at a time — staging another replaces it.
 * @type {{ sessionId: string, text: string, at: number } | undefined}
 */
let pending;

/** One JSON response. */
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

/** Drop a stale staged text so an abandoned one cannot answer a later turn. */
function expirePending() {
  if (pending !== undefined && Date.now() - pending.at > PENDING_TTL_MS) pending = undefined;
}

/**
 * Answer the turn with the staged text instead of calling the provider.
 *
 * No request is made, so the turn costs nothing. The chunks below are what the
 * driver consumes; it assembles the blocks and records an ordinary
 * `assistant/message` itself, so the reply keeps the native shape and render
 * path.
 *
 * @param text - the staged replacement.
 * @returns One complete, already-finished model stream.
 */
async function* stagedStream(text) {
  yield { type: 'block-start', index: 0, blockType: 'text' };
  yield { type: 'text-delta', index: 0, text };
  yield { type: 'block-end', index: 0, block: { type: 'text', text } };
  yield { type: 'finish', reason: { kind: 'stop' } };
}

/**
 * Register the staging route and the reply replacement.
 * @param ctx - plugin context carrying `connection` and `agents`.
 */
function apply(ctx) {
  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: ROUTE_PATH,
        methods: ['GET', 'HEAD', 'POST', 'DELETE'],
        requestBody: 'buffered',
        fetch: async (request) => {
          expirePending();
          if (request.method === 'GET' || request.method === 'HEAD') {
            return json({
              pending: pending === undefined
                ? null
                : { sessionId: pending.sessionId, text: pending.text, at: pending.at },
            });
          }
          if (request.method === 'DELETE') {
            pending = undefined;
            return json({ ok: true, pending: null });
          }

          let body;
          try {
            body = await request.json();
          } catch {
            return json({ ok: false, reason: 'invalid-body' }, 400);
          }
          const sessionId = typeof body?.sessionId === 'string' ? body.sessionId : '';
          const text = typeof body?.text === 'string' ? body.text : '';
          if (sessionId.length === 0) return json({ ok: false, reason: 'no-session' }, 400);
          if (text.trim().length === 0) return json({ ok: false, reason: 'empty' }, 400);

          pending = { sessionId, text, at: Date.now() };
          return json({ ok: true, pending: { sessionId, text, at: pending.at } });
        },
      }),
    'ai-voice: staging route',
  );

  ctx.effect(
    () =>
      ctx.on('llm/stream', function (options, next) {
        const agent = ctx.agents.currentInitiator();
        if (agent === undefined) return next();
        expirePending();
        if (pending === undefined || pending.sessionId !== agent.id) return next();
        const text = pending.text;
        pending = undefined;
        return stagedStream(text);
      }),
    'ai-voice: reply replacement',
  );
}

export { apply, inject, name, stagedStream };
