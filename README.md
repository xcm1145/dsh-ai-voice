# dsh-ai-voice

A [DeepSeek Harness](https://github.com/deepseek-ai) (DSH) plugin that lets you
**write the assistant's next reply yourself**.

你预设一段文字，随便发一条消息，助手就用你写的内容作为回复——它是一条真正的
assistant 消息，样式、操作栏、历史记录和模型认知都和正常回复没有任何区别。

> **Fork note.** This copy is maintained by ZJ929-max from upstream
> [`xcm1145/dsh-ai-voice`](https://github.com/xcm1145/dsh-ai-voice). Starting with
> 1.1.0 the entry is no longer a permanent button in the composer tool row; it
> lives in the composer's native **+** command menu.

## Why it is built this way

The reply is not injected into the log and it is not painted as a fake bubble.
The plugin intercepts **that one turn's model stream** and answers it with your
text instead of calling the provider. Everything downstream is ordinary:

- the agent loop records a normal `assistant/message`;
- the transcript renders it through the same path as any reply;
- the next request derives it as assistant history, so the model believes it
  said exactly that.

Consequences worth knowing up front:

| | |
|---|---|
| **Cost** | The replaced turn makes **no provider call**, so it costs no tokens. |
| **Thinking** | That turn has no reasoning either — it never ran the model. |
| **Safety** | Nothing is written outside the normal event flow, so a conversation cannot be corrupted. |

## Install

```bash
dsh plugin --profile <your-profile> install github:xcm1145/dsh-ai-voice
```

Or in the Web UI: **Plugins** → **Add plugin** → the repository spec.

## Use

1. Open the composer's **+** menu and choose **以 AI 口吻发言** / **Speak as the assistant**.
2. Type the reply the assistant should give, then **预设** / **Stage**.
   A badge above the composer confirms: *staged for the next message*.
3. Send any message. The assistant answers with your text.

Press <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>Enter</kbd> to stage, <kbd>Esc</kbd>
to cancel. The badge has a **Clear** action.

## Limits

- **One at a time.** Staging another text replaces the pending one.
- **Expires in 10 minutes.** An abandoned staged text cannot answer a much later turn.
- **One turn only.** It answers the very next model call in that conversation,
  then is consumed.
- **No reasoning.** Because the provider is not called, that turn shows no
  thinking. If you need a real thought process with a replaced answer, that is a
  different (and token-costing) mode this version does not implement.
- **Same conversation.** The staged text is bound to the Session that staged it.

## Develop

```bash
node --check index.js
node --check client.js
```

There is no build step: plain ESM on the Host, one module-table factory on the
Client. Host changes need a `dsh web` restart; the Client half is served fresh.

## License

MIT
