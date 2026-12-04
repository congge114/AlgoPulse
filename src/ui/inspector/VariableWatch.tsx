import { useI18n } from '../i18n';
import { localizeTraceText } from '../traceTranslations';
import type { ScalarValue, VariableEntry } from '../../core/types/snapshot';

function formatScalar(value: ScalarValue): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (Object.is(value, -0)) return '-0';
  return String(value);
}

function formatValue(value: VariableEntry['value']): string {
  if (Array.isArray(value)) return `[${value.map(formatScalar).join(', ')}]`;
  if (value !== null && typeof value === 'object') {
    return `{ ${Object.entries(value).map(([key, item]) => `${key}: ${formatScalar(item)}`).join(', ')} }`;
  }
  return formatScalar(value);
}

export function VariableWatch({ variables }: { readonly variables: readonly VariableEntry[] }) {
  const { locale, text } = useI18n();
  return (
    <section className="panel watch" aria-labelledby="watch-title">
      <h2 id="watch-title">{text.variableWatch}</h2>
      {variables.length === 0 ? <p className="muted mt-4">{text.noVariables}</p> : (
        <table className="w-full text-left">
          <thead><tr><th scope="col">{text.name}</th><th scope="col">{text.value}</th></tr></thead>
          <tbody>
            {variables.map(({ name, value, changed }) => (
              <tr key={name}>
                <th scope="row" title={name}>{localizeTraceText(name, locale)}</th>
                <td className={changed ? 'changed' : ''}>
                  <code>{formatValue(value)}</code>
                  {changed && <span className="change-label">{text.changed}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
