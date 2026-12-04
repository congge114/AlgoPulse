import { useI18n } from '../i18n';
export type WorkbenchModule = 'graph' | 'dp' | 'neural' | 'demo';

const modules: readonly WorkbenchModule[] = ['graph', 'dp', 'neural', 'demo'];

export function ModuleSwitcher({ value, onChange }: {
  readonly value: WorkbenchModule;
  readonly onChange: (module: WorkbenchModule) => void;
}) {
  const { text } = useI18n();
  return (
    <nav className="view-nav" aria-label={text.workspace}>
      {modules.map((id) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text[id]}</button>
      ))}
    </nav>
  );
}
