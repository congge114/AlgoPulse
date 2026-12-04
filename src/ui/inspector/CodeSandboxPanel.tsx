import { useI18n } from '../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { rules } from '../../worker/ruleDefinitions';
import type { RuleId } from '../../worker/ruleDefinitions';
import type { TraceError } from '../hooks/useTraceRunner';

interface CodeSandboxPanelProps {
  readonly algorithmId: RuleId;
  readonly draft: string;
  readonly defaultSource: string;
  readonly traceSource: string | null;
  readonly codeLine: number;
  readonly running: boolean;
  readonly error: TraceError | null;
  readonly onDraft: (code: string) => void;
  readonly onRun: (code?: string) => void;
  readonly onReset: () => void;
}

const LINE_HEIGHT = 22;

export function CodeSandboxPanel({
  algorithmId, draft, defaultSource, traceSource, codeLine, running, error, onDraft, onRun, onReset,
}: CodeSandboxPanelProps) {
  const { locale, text } = useI18n();
  const editor = useRef<HTMLTextAreaElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const count = useMemo(() => draft.split(/\r\n?|\n/).length, [draft]);
  const definition = rules[algorithmId];
  const defaultDraft = draft === defaultSource;
  const matchingSource = traceSource === draft || (defaultDraft && traceSource === definition.source);
  const executingLine = matchingSource && codeLine > 0 && codeLine <= count ? codeLine : 0;
  const activeLine = error?.line ?? executingLine;
  const errorHelp = {
    SYNTAX: text.syntaxHelp, RUNTIME: text.runtimeHelp, STEP_LIMIT: text.stepLimitHelp, TIMEOUT: text.timeoutHelp,
  };

  useEffect(() => {
    const element = editor.current;
    if (!element || !activeLine || activeLine > count || document.activeElement === element) return;
    const position = (activeLine - 1) * LINE_HEIGHT;
    if (position < element.scrollTop || position + LINE_HEIGHT > element.scrollTop + element.clientHeight - 14) {
      element.scrollTop = Math.max(0, position - LINE_HEIGHT * 2);
    }
    setScrollTop(element.scrollTop);
  }, [activeLine, count]);

  return (
    <section className="panel code-panel" aria-labelledby="code-title">
      <div className="visualizer-heading">
        <h2 id="code-title">{text.codeSandbox}</h2>
        {executingLine > 0 && <span className="muted">{text.line(executingLine)}</span>}
      </div>
      <p className="muted code-arguments" id="code-help">
        {text.codeInputs} <code>{definition.params.join(', ')}</code> · {text.codeReturn}
      </p>
      <div className="code-editor">
        <div className="code-gutter" aria-hidden="true">
          <ol style={{ transform: `translateY(-${scrollTop}px)` }}>
            {Array.from({ length: count }, (_, index) => (
              <li key={index} data-active={activeLine === index + 1} data-error={Boolean(error?.line === index + 1)}>
                {index + 1}
              </li>
            ))}
          </ol>
        </div>
        <div className="code-text">
          {activeLine > 0 && activeLine <= count && <div className="active-code-line" aria-hidden="true"
            data-error={Boolean(error?.line)}
            style={{ top: `calc(0.5rem + ${(activeLine - 1) * LINE_HEIGHT - scrollTop}px)` }} />}
          <textarea ref={editor} className="code-input" aria-label={text.editableRule} aria-describedby="code-help"
            value={draft} onChange={(event) => onDraft(event.currentTarget.value)}
            onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
            wrap="off" spellCheck={false} autoCapitalize="off" autoComplete="off" maxLength={16_000} />
        </div>
      </div>
      <div className="toolbar-row code-actions">
        <button className="control primary" type="button" onClick={() => onRun(defaultDraft ? undefined : draft)}>{text.hotReload}</button>
        <button className="control" type="button" onClick={onReset}>{text.resetCode}</button>
        {running && <span className="muted" role="status">{text.running}</span>}
      </div>
      {error && <div className="trace-error code-error" role="alert">
        <strong>{text[error.errorKind]}{error.line ? ` · ${text.line(error.line)}` : ''}</strong>
        {locale === 'en' ? <p>{error.message}</p> : <>
          <p>{errorHelp[error.errorKind]}</p>
          <details><summary>{text.technicalDetails}</summary><p lang="en">{error.message}</p></details>
        </>}
      </div>}
    </section>
  );
}
