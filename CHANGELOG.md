# Changelog

## 1.1.0 — ZJ929-max fork

- Forked from `xcm1145/dsh-ai-voice` 1.0.0 (upstream `main` at `fc2120b`).
- Removed the permanent **Speak as the assistant** button from the composer tool row.
- The entry now lives in the composer's native **+** command menu as the `ai-voice` action.
- The staging panel and the staged-for-next-message badge float above the composer. The host route, 10-minute expiry and one-shot reply replacement are unchanged.

## 1.0.0

First release.

- Stage the assistant's next reply from the composer tool row.
- The staged text answers that turn's model stream, so the reply is recorded by
  the agent as an ordinary `assistant/message` — native shape, native render,
  native history.
- No provider call for the replaced turn, so it costs no tokens.
- Staged text is bound to one Session, expires after 10 minutes, and can be
  cleared from the badge.
