import { describe, expect, it } from 'vitest';
import { dictionaries } from '../ui/i18n';
import { localizedRuleSource } from '../ui/localizedRuleSource';
import { localizeTraceText } from '../ui/traceTranslations';
import { rules } from '../worker/ruleDefinitions';
import type { RuleId } from '../worker/ruleDefinitions';

describe('workbench translations', () => {
  it('provides the same non-empty dictionary entries in both languages', () => {
    const { en, zh } = dictionaries;
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(typeof zh[key]).toBe(typeof en[key]);
      for (const entry of [en[key], zh[key]]) {
        if (typeof entry === 'string') expect(entry.trim()).not.toBe('');
      }
    }
    expect(zh.stepOf(3, 10)).toContain('3');
    expect(zh.stepOf(3, 10)).toContain('10');
  });

  it('translates built-in code comments without changing executable lines or their positions', () => {
    for (const id of Object.keys(rules) as RuleId[]) {
      const original = rules[id].source.split('\n');
      const translated = localizedRuleSource(id, 'zh').split('\n');
      expect(translated).toHaveLength(original.length);
      original.forEach((line, index) => {
        if (line.startsWith('//')) expect(translated[index]).toMatch(/[\u3400-\u9fff]/);
        else expect(translated[index]).toBe(line);
      });
    }
  });

  it('localizes trace messages while preserving values and unknown content', () => {
    expect(localizeTraceText('Shortest path distance: 13.', 'zh')).toBe('最短路径距离为 13。');
    expect(localizeTraceText('[1, 0] = 0 + 0 (weight 2 exceeds 0) = 0', 'zh')).toBe('[1, 0] = 0 + 0 （重量 2 超出容量 0） = 0');
    expect(localizeTraceText('Shortest path distance: 13.', 'en')).toBe('Shortest path distance: 13.');
    expect(localizeTraceText('custom variable', 'zh')).toBe('custom variable');
  });
});
