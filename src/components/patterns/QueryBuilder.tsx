import { SectionLabel, Text } from '@jankrajewskiit/ui/bare';
import { createControllable, cx } from '@jankrajewskiit/ui/common';
import { Show, untrack } from 'solid-js';

import { useTranslate } from '../../i18n/useTranslate';
import { withDefaults } from '../../withDefaults';
import styles from './QueryBuilder.module.css';
import { QueryGroupEditor } from './QueryGroupEditor';
import { clearQuery, describeQuery, emptyQuery, type QueryField, type QueryGroup } from './queryModel';

export interface QueryBuilderProps {
  fields: QueryField[];
  value?: QueryGroup;
  defaultValue?: QueryGroup;
  onChange?: (query: QueryGroup) => void;
  /** Preferred name — same callback as onChange (onChange stays as an alias). */
  onValueChange?: (query: QueryGroup) => void;
  /** 1 = flat list, 2 = one level of groups. @default 2 */
  maxDepth?: number;
  /** Readable one-line version under the builder */
  showSummary?: boolean;
  disabled?: boolean;
  /** Offer accessible move-up/down controls for rules and groups. @default true */
  reorderable?: boolean;
  /** @default false */
  clearable?: boolean;
  onClear?: (query: QueryGroup) => void;
  class?: string;
}

/**
 * Visual condition builder for segments, automations and advanced search: "Where Status is Active AND (Plan is Pro OR Seats > 10)".
 * Operators follow the field type; the combinator toggles on the second row of each group. Groups nest up to `maxDepth`.
 * For quick faceted filtering use FilterBar; QueryBuilder is for saved, precise rules.
 */
export const QueryBuilder = (props: QueryBuilderProps) => {
  const p = withDefaults(
    { maxDepth: 2, showSummary: false, reorderable: true } satisfies Partial<QueryBuilderProps>,
    props,
  );
  const translate = useTranslate();
  const [query, setQuery] = createControllable<QueryGroup>({
    value: () => p.value,
    defaultValue: untrack(() => p.defaultValue ?? emptyQuery(p.fields)),
    onChange: (next) => (p.onChange ?? p.onValueChange)?.(next),
  });

  return (
    <div class={cx(styles.root, p.class)} aria-disabled={p.disabled ? 'true' : undefined}>
      <QueryGroupEditor
        group={query()}
        fields={p.fields}
        depth={0}
        maxDepth={p.maxDepth}
        disabled={p.disabled}
        reorderable={p.reorderable}
        onChange={(next) => {
          if (!p.disabled) setQuery(next);
        }}
        onRemove={() => undefined}
        clearable={p.clearable}
        onClear={() => {
          if (p.disabled) return;
          const next = clearQuery(query());
          setQuery(next);
          p.onClear?.(next);
        }}
      />
      <Show when={p.showSummary}>
        <div class={styles.summary}>
          <SectionLabel as="span">{translate('velvetData.queryBuilder.query')}</SectionLabel>
          <Text as="code" variant="code" tone="primary" class={styles.description}>
            {describeQuery(query(), p.fields, translate)}
          </Text>
        </div>
      </Show>
    </div>
  );
};
