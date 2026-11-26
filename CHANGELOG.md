# Changelog

## 1.0.0

First release.

- Stage the assistant's next reply from the composer tool row.
- The staged text answers that turn's model stream, so the reply is recorded by
  the agent as an ordinary `assistant/message` — native shape, native render,
  native history.
- No provider call for the replaced turn, so it costs no tokens.
- Staged text is bound to one Session, expires after 10 minutes, and can be
  cleared from the badge.
