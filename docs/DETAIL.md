# Speak as the assistant

Lets the operator write the assistant's next reply.

## How it works

The plugin does **not** write log events, inject hidden messages, or fake a
bubble. It hooks `llm/stream` — the waterfall around every model call — and for
one staged turn it returns a synthetic, already-finished stream instead of
calling the provider:

```
llm/stream ──► staged text
   │
   └─(all other turns)─► provider
```

Everything after that point is ordinary: the agent loop assembles the blocks,
records an `assistant/message`, and the transcript and the next request derive
from that one event like they do for any reply.

This is why the plugin cannot corrupt a Session. Earlier approaches that wrote
turn/step events directly had to manufacture a turn, and a plugin cannot share an
increasing turn counter with the agent loop: a higher number made the timeline
re-order, an equal number merged two turns and overwrote the reply. Answering the
stream removes the whole class of problem.

## Staging

| Piece | Detail |
|---|---|
| Where | `POST /api/local/dsh-ai-voice/pending` with `{ sessionId, text }` |
| Scope | one Session, consumed by that Session's next model call |
| Lifetime | 10 minutes, then dropped |
| Cancel | `DELETE` on the same route |
| Restore | `GET` returns the pending text so a page reload keeps the badge |

The replacement is one-shot: the hook clears the staged text before returning the
synthetic stream, so a second turn goes back to the provider.

## What it deliberately does not do

- **No reasoning.** The provider is not called, so that turn has no thinking.
  Keeping a real thought process and replacing only the answer is a different
  mode; it costs tokens and needs care around tool calls, which this version does
  not implement.
- **No history editing.** Nothing is appended outside the normal event flow.
- **No cross-Session staging.** One pending text, bound to one Session.

## Verification

- `node --check` on both halves.
- The synthetic stream is a well-formed sequence: `block-start`, one
  `text-delta`, `block-end`, `finish` — the shape the driver expects, so block
  assembly is balanced.
- Rendering and the next-request history were confirmed against a live
  conversation: the reply appears as a normal AI message with its action row, and
  the following question about its content is answered from it.
