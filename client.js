/**
 * Client half of the "speak as the assistant" bundle.
 *
 * Fork note (ZJ929-max): the permanent composer tool-row button is gone.
 * The entry lives in the composer's "+" command menu as the "ai-voice"
 * client action; the staging panel and the staged badge float above the
 * composer. The Host side (answering the next model stream with your text)
 * is unchanged from upstream 1.0.0.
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
        menuDescription: 'Stage the next reply: write what the assistant should answer next.',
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
        menuDescription: '预设下一条回复：写一段文字，让助手用它回答下一条消息。',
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
      floating: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 'calc(100% + 8px)',
        zIndex: 30,
        display: 'flex',
        justifyContent: 'flex-start',
        pointerEvents: 'none',
        font: 'inherit',
      },
      panel: {
        pointerEvents: 'auto',
        boxSizing: 'border-box',
        width: 'min(420px, 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '12px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '14px',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        boxShadow: '0 8px 28px rgba(0, 0, 0, 0.18)',
        font: 'inherit',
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
      badgeBox: {
        pointerEvents: 'auto',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        maxWidth: '100%',
        padding: '2px 4px 2px 10px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '999px',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-secondary)',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.12)',
        fontSize: '11px',
        lineHeight: '18px',
      },
    };

    // ── Action → overlay bridge ─────────────────────────────────────────
    // The "+" command menu calls openPanel(sessionId); the per-session
    // overlay entry mounted inside the composer renders the panel / badge.
    let openSessionId = '';
    const openListeners = new Set();

    function subscribeOpen(listener) {
      openListeners.add(listener);
      return () => openListeners.delete(listener);
    }

    function notifyOpen() {
      for (const listener of Array.from(openListeners)) listener();
    }

    function openPanel(sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return;
      openSessionId = sessionId;
      notifyOpen();
    }

    function closePanel() {
      if (openSessionId === '') return;
      openSessionId = '';
      notifyOpen();
    }

    /** Shorten a staged text for the badge. */
    function preview(text) {
      const oneLine = text.replace(/\s+/g, ' ').trim();
      return oneLine.length > 18 ? `${oneLine.slice(0, 18)}...` : oneLine;
    }

    /** Glyph for the "+" menu row. */
    function VoiceIcon() {
      return h(
        'svg',
        {
          viewBox: '0 0 16 16',
          width: 16,
          height: 16,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        h('path', { d: 'M11.1 2.4l2.5 2.5-7.8 7.8-3 .5.5-3z' }),
        h('path', { d: 'M2.8 13.4h10.4' }),
      );
    }

    /**
     * Overlay entry: when opened from the "+" menu it shows the staging
     * panel above the composer; while a reply is staged it shows a badge.
     * @param props - slot props; `sessionId` selects the Session to answer.
     * @returns The panel, the staged badge, or null.
     */
    function VoiceOverlay(props) {
      const [open, setOpen] = React.useState(false);
      const [text, setText] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [note, setNote] = React.useState('');
      const [staged, setStaged] = React.useState(null);
      const inputRef = React.useRef(null);

      const sessionId = typeof props?.sessionId === 'string' ? props.sessionId : '';
      const copy = strings();

      React.useEffect(() => {
        const sync = () => setOpen(sessionId !== '' && openSessionId === sessionId);
        sync();
        return subscribeOpen(sync);
      }, [sessionId]);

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
        closePanel();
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

      if (open) {
        return h(
          'div',
          { style: styles.floating },
          h(
            'div',
            { style: styles.panel, role: 'dialog', 'aria-label': copy.heading },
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

      if (staged !== null) {
        return h(
          'div',
          { style: styles.floating },
          h(
            'div',
            { style: styles.badgeBox, role: 'status' },
            h('span', null, `${copy.staged}：${preview(staged.text ?? '')}`),
            h(
              'button',
              { type: 'button', style: styles.ghost, onClick: () => void clear() },
              copy.clear,
            ),
          ),
        );
      }

      return null;
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.input.overlay', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.overlay',
              id: 'ai-voice',
              order: 40,
              label: () => strings().trigger,
            },
            VoiceOverlay,
          ),
        );
        ctx.inject(['commandUi'], (scope) => {
          scope.effect(() => scope.get('commandUi').register({
            name: 'ai-voice',
            label: () => strings().trigger,
            description: () => strings().menuDescription,
            icon: VoiceIcon,
            available: () => true,
            ui: { kind: 'action', run: (session) => { openPanel(session && session.sessionId); } },
          }), 'ai-voice: command action');
        });
      },
    };
  },
});
