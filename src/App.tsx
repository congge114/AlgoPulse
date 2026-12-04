import { useEffect, useState } from 'react';
import { TimelineEngine } from './core/timeline/TimelineEngine';
import { createDemoTrace } from './core/tracer/demoTrace';
import type { TimelineController } from './core/types/timeline';
import { LossCurveChart } from './renderer/svg/LossCurveChart';
import { useTimeline } from './ui/hooks/useTimeline';
import { useTraceRunner } from './ui/hooks/useTraceRunner';
import { CodeSandboxPanel } from './ui/inspector/CodeSandboxPanel';
import type { WorkbenchModule } from './ui/layout/ModuleSwitcher';
import { WorkbenchLayout } from './ui/layout/WorkbenchLayout';
import { DPVisualizer } from './ui/visualizers/DPVisualizer';
import { GraphVisualizer } from './ui/visualizers/GraphVisualizer';
import { NeuralVisualizer } from './ui/visualizers/NeuralVisualizer';
import { useI18n } from './ui/i18n';
import { localizedRuleSource } from './ui/localizedRuleSource';
import type { RuleId } from './worker/ruleDefinitions';

function Demo({ timeline }: { readonly timeline: TimelineController }) {
  useEffect(() => { timeline.loadTrace(createDemoTrace()); }, [timeline]);
  return null;
}

export function App() {
  const { locale } = useI18n();
  const [timeline] = useState(() => new TimelineEngine());
  const [view, setView] = useState<WorkbenchModule>('graph');
  const [drafts, setDrafts] = useState<Partial<Record<RuleId, string>>>({});
  const { meta, snapshot } = useTimeline(timeline);
  const runner = useTraceRunner(timeline);
  const algorithm = runner.job?.algorithmId;
  const defaultSource = algorithm ? localizedRuleSource(algorithm, locale) : '';
  const final = view === 'neural' ? timeline.getSnapshotAt(meta.totalSteps - 1) : null;

  function switchView(next: WorkbenchModule): void {
    if (next === view) return;
    runner.resetView();
    setView(next);
  }

  return (
    <WorkbenchLayout module={view} onModuleChange={switchView} timeline={timeline} meta={meta} snapshot={snapshot}
      visualizer={
        view === 'graph' ? <GraphVisualizer onTrace={runner.onTrace} snapshot={snapshot?.kind === 'graph' ? snapshot : null} /> :
        view === 'dp' ? <DPVisualizer onTrace={runner.onTrace} snapshot={snapshot?.kind === 'dp' ? snapshot : null} /> :
        view === 'neural' ? <NeuralVisualizer onTrace={runner.onTrace} snapshot={snapshot?.kind === 'neural' ? snapshot : null} /> :
        <Demo timeline={timeline} />
      }
      chart={view === 'neural' ? <LossCurveChart timeline={timeline} currentStep={meta.currentStep} totalSteps={meta.totalSteps}
        points={final?.kind === 'neural' ? final.state.lossHistory : []} /> : undefined}
      editor={algorithm ? (
        <CodeSandboxPanel key={algorithm} algorithmId={algorithm} draft={drafts[algorithm] ?? defaultSource} defaultSource={defaultSource}
          traceSource={runner.traceSource} codeLine={snapshot?.codeLine ?? 0} running={runner.status.type === 'running'}
          error={runner.status.type === 'error' ? runner.status.error : null}
          onDraft={(draft) => setDrafts((prior) => ({ ...prior, [algorithm]: draft }))}
          onRun={runner.runCode}
          onReset={() => {
            setDrafts((prior) => ({ ...prior, [algorithm]: undefined }));
            runner.runCode();
          }} />
      ) : undefined} />
  );
}
