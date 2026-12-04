import { useI18n } from '../i18n';
import { localizeTraceText } from '../traceTranslations';
import type { ReactNode } from 'react';
import type { StepSnapshot } from '../../core/types/snapshot';
import type { TimelineController, TimelineMeta } from '../../core/types/timeline';
import { TimelineBar } from '../controls/TimelineBar';
import { AuxStructurePanel } from '../inspector/AuxStructurePanel';
import { VariableWatch } from '../inspector/VariableWatch';
import { ModuleSwitcher } from './ModuleSwitcher';
import type { WorkbenchModule } from './ModuleSwitcher';

interface WorkbenchLayoutProps {
  readonly module: WorkbenchModule;
  readonly onModuleChange: (module: WorkbenchModule) => void;
  readonly timeline: TimelineController;
  readonly meta: TimelineMeta;
  readonly snapshot: StepSnapshot | null;
  readonly visualizer: ReactNode;
  readonly chart?: ReactNode;
  readonly editor?: ReactNode;
}

export function WorkbenchLayout({
  module, onModuleChange, timeline, meta, snapshot, visualizer, chart, editor,
}: WorkbenchLayoutProps) {
  const { locale, setLocale, text } = useI18n();
  return (
    <main className="shell mx-auto workbench">
      <header className="page-header workbench-header">
        <h1>{text.appTitle}</h1>
        <button type="button" className="control language-toggle" aria-pressed={locale === 'zh'}
          aria-label={`${text.language}: EN / 中文`} onClick={() => setLocale(locale === 'en' ? 'zh' : 'en')}>
          <span lang="en" data-selected={locale === 'en'}>EN</span>
          <span className="language-divider" aria-hidden="true">/</span>
          <span lang="zh-CN" data-selected={locale === 'zh'}>中文</span>
        </button>
      </header>
      <ModuleSwitcher value={module} onChange={onModuleChange} />
      <div className="workspace grid gap-5">
        <div className="grid content-start gap-5 min-w-0">
          {visualizer}
          <TimelineBar timeline={timeline} meta={meta} />
          {chart}
          {editor}
        </div>
        <aside className="grid content-start gap-5 min-w-0" aria-label={text.inspector}>
          <section className="panel current" aria-labelledby="current-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="current-title">{text.currentStep}</h2>
              <span className="status" data-status={meta.status}>{text[meta.status]}</span>
            </div>
            <div className="step-count">
              {snapshot ? snapshot.stepIndex + 1 : 0}<span> / {meta.totalSteps}</span>
            </div>
            <p className="annotation">{snapshot?.annotation ? localizeTraceText(snapshot.annotation, locale) : text.noStepLoaded}</p>
            {snapshot && snapshot.codeLine > 0 && <p className="muted mono mt-2">{text.codeLine(snapshot.codeLine)}</p>}
          </section>
          <AuxStructurePanel structures={snapshot?.auxStructures ?? []} />
          <VariableWatch variables={snapshot?.variables ?? []} />
        </aside>
      </div>
    </main>
  );
}
