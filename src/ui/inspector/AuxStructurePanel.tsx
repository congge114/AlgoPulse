import { useI18n } from '../i18n';
import { localizeTraceText } from '../traceTranslations';
import type { AuxStructureView } from '../../core/types/snapshot';

export function AuxStructurePanel({ structures }: { readonly structures: readonly AuxStructureView[] }) {
  const { locale, text } = useI18n();
  if (structures.length === 0) return null;

  return (
    <section className="panel aux-panel" aria-labelledby="aux-title">
      <h2 id="aux-title">{text.auxiliary}</h2>
      {structures.map(({ title, items, kind }, index) => (
        <div key={`${kind}-${index}`} className="aux-view">
          <h3>{localizeTraceText(title, locale)}</h3>
          {kind === 'formula' ? (
            <div className="formula-card">
              {items.map(({ id, label, value }) => <p key={id}>{label && <strong>{label} </strong>}{typeof value === 'string' ? localizeTraceText(value, locale) : value}</p>)}
            </div>
          ) : items.length === 0 ? <p className="muted">{text.empty}</p> : (
            <ol className="structure-pills" aria-label={kind === 'min-heap' ? text.heapOrder : localizeTraceText(title, locale)}>
              {items.map(({ id, label, value, highlight }) => (
                <li key={id} data-highlight={highlight}><b>{label}</b><span>{typeof value === 'number' ? Number(value.toFixed(2)) : value}</span></li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </section>
  );
}
