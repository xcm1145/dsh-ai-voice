/**
 * Client half of the "speak as the assistant" bundle.
 *
 * One entry in the composer tool row: stage the text the next reply should
 * contain. The Host answers the next model stream with it, so the reply is
 * recorded by the agent itself and looks exactly like any other.
 *
 * @module dsh-ai-voice/client
 */

window.__ModuleLoader__.load({
  id: 'dsh-ai-voice',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /** Authenticated Host route that holds the staged text. */
    const ROUTE = '/api/local/dsh-ai-voice/pending';

    /** Copy, keyed by interface language. */
    const STRINGS = {
      en: {
        trigger: 'Speak as the assistant',
        heading: 'Stage the next reply',
        hint: 'Send any message after this; the assistant will answer with your text.',
        placeholder: 'Type what the assistant should reply...',
        stage: 'Stage',
        staging: 'Staging...',
        cancel: 'Cancel',
        staged: 'Staged for the next message',
        clear: 'Clear',
        empty: 'Type something before staging.',
        noSession: 'No conversation is open.',
        failed: 'Could not stage the text. Try again.',
      },
      zh: {
        trigger: '以 AI 口吻发言',
        heading: '预设下一条回复',
        hint: '写完后随便发一条消息，助手就会用这段文字作为回复。',
        placeholder: '输入 AI 应该回复的内容…',
        stage: '预设',
        staging: '提交中…',
        cancel: '取消',
        staged: '已预设，发一条消息即生效',
        clear: '清除',
        empty: '请先输入内容。',
        noSession: '当前没有打开的会话。',
        failed: '预设失败，请重试。',
      },
    };

    /** Resolve the dictionary for the current interface language. */
    function strings() {
      const language = typeof navigator === 'object' && typeof navigator.language === 'string'
        ? navigator.language
        : 'en';
      return language.toLowerCase().startsWith('zh') ? STRINGS.zh : STRINGS.en;
    }

    /** Styles for this entry only; every color is a theme token. */
    const styles = {
      root: {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        padding: '2px 2px 0',
        maxWidth: '420px',
        font: 'inherit',
        color: 'var(--dsw-alias-label-secondary)',
      },
      trigger: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        alignSelf: 'flex-start',
        padding: '2px 8px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '999px',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        fontSize: '12px',
        lineHeight: '18px',
        cursor: 'pointer',
      },
      panel: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '10px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '12px',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
      },
      heading: {
        fontSize: '12px',
        fontWeight: '600',
        lineHeight: '18px',
      },
      hint: {
        fontSize: '11px',
        lineHeight: '16px',
        color: 'var(--dsw-alias-label-secondary)',
      },
      input: {
        width: '100%',
        minHeight: '54px',
        maxHeight: '160px',
        resize: 'vertical',
        boxSizing: 'border-box',
        padding: '8px 10px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '8px',
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '13px',
        lineHeight: '20px',
        outline: 'none',
      },
      row: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: '8px',
      },
      note: {
        marginRight: 'auto',
        fontSize: '11px',
        lineHeight: '16px',
        color: 'var(--dsw-alias-state-error-primary)',
      },
      ghost: {
        padding: '4px 10px',
        border: '1px solid transparent',
        borderRadius: '8px',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
        font: 'inherit',
        fontSize: '12px',
        lineHeight: '18px',
        cursor: 'pointer',
      },
      primary: {
        padding: '4px 12px',
        border: '1px solid transparent',
        borderRadius: '8px',
        background: 'var(--dsw-alias-brand-primary)',
        color: 'var(--dsw-alias-bg-base)',
        font: 'inherit',
        fontSize: '12px',
        lineHeight: '18px',
        fontWeight: '600',
        cursor: 'pointer',
      },
      badge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        alignSelf: 'flex-start',
        padding: '2px 8px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '999px',
        fontSize: '11px',
        lineHeight: '18px',
        color: 'var(--dsw-alias-label-secondary)',
      },
    };

    /** Shorten a staged text for the badge. */
    function preview(text) {
      const oneLine = text.replace(/\s+/g, ' ').trim();
      return oneLine.length > 18 ? `${oneLine.slice(0, 18)}...` : oneLine;
    }

    /**
     * The tool-row entry: stage, or show what is staged.
     * @param props - slot props; `sessionId` selects the Session to answer.
     * @returns The entry element.
     */
    function VoiceEntry(props) {
      const [open, setOpen] = React.useState(false);
      const [text, setText] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [note, setNote] = React.useState('');
      const [staged, setStaged] = React.useState(null);
      const inputRef = React.useRef(null);

      const sessionId = typeof props?.sessionId === 'string' ? props.sessionId : '';
      const copy = strings();

      // Recover a staged text after a reload.
      React.useEffect(() => {
        let live = true;
        fetch(ROUTE, { credentials: 'include' })
          .then((response) => (response.ok ? response.json() : null))
          .then((body) => {
            if (!live) return;
            const next = body?.pending;
            setStaged(next !== null && next !== undefined && next.sessionId === sessionId ? next : null);
          })
          .catch(() => {});
        return () => {
          live = false;
        };
      }, [sessionId]);

      React.useEffect(() => {
        if (open && inputRef.current !== null) inputRef.current.focus();
      }, [open]);

      const close = () => {
        setOpen(false);
        setNote('');
        setText('');
      };

      const stage = async () => {
        if (busy) return;
        if (text.trim().length === 0) {
          setNote(copy.empty);
          return;
        }
        if (sessionId === '') {
          setNote(copy.noSession);
          return;
        }
        setBusy(true);
        setNote('');
        try {
          const response = await fetch(ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, text }),
          });
          const body = await response.json().catch(() => ({}));
          if (body?.ok === true) {
            setStaged(body.pending ?? null);
            close();
            return;
          }
          setNote(copy.failed);
        } catch {
          setNote(copy.failed);
        } finally {
          setBusy(false);
        }
      };

      const clear = async () => {
        try {
          await fetch(ROUTE, { method: 'DELETE', credentials: 'include' });
        } catch {
          // Clearing is best-effort; the staged text expires on its own.
        }
        setStaged(null);
      };

      const onKeyDown = (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          close();
          return;
        }
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          void stage();
        }
      };

      if (!open && staged !== null) {
        return h(
          'div',
          { style: styles.root },
          h(
            'div',
            { style: styles.badge },
            h('span', null, `${copy.staged}：${preview(staged.text ?? '')}`),
            h(
              'button',
              { type: 'button', style: styles.ghost, onClick: () => void clear() },
              copy.clear,
            ),
          ),
        );
      }

      if (!open) {
        return h(
          'div',
          { style: styles.root },
          h(
            'button',
            {
              type: 'button',
              style: styles.trigger,
              title: copy.hint,
              onClick: () => setOpen(true),
            },
            h('span', { 'aria-hidden': true, style: { fontSize: '13px', lineHeight: '14px' } }, '✎'),
            h('span', null, copy.trigger),
          ),
        );
      }

      return h(
        'div',
        { style: styles.root },
        h(
          'div',
          { style: styles.panel },
          h('div', { style: styles.heading }, copy.heading),
          h('div', { style: styles.hint }, copy.hint),
          h('textarea', {
            ref: inputRef,
            style: styles.input,
            value: text,
            placeholder: copy.placeholder,
            spellCheck: false,
            onInput: (event) => setText(event.target.value),
            onKeyDown,
          }),
          h(
            'div',
            { style: styles.row },
            note.length > 0 ? h('div', { style: styles.note }, note) : null,
            h(
              'button',
              { type: 'button', style: styles.ghost, onClick: close, disabled: busy },
              copy.cancel,
            ),
            h(
              'button',
              { type: 'button', style: styles.primary, onClick: () => void stage(), disabled: busy },
              busy ? copy.staging : copy.stage,
            ),
          ),
        ),
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.input.left', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.left',
              id: 'ai-voice',
              order: 40,
              label: () => strings().trigger,
            },
            VoiceEntry,
          ),
        );
      },
    };
  },
});
