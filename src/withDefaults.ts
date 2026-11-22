import { type Merge, merge, omit } from 'solid-js';

/** Resolves defaults for missing props and for props explicitly set to undefined. */
export const withDefaults = <Defaults extends object, Props extends object>(
  defaults: Defaults,
  props: Props,
): Merge<[Defaults, Props]> => {
  const provided = omit(props, (key) => Object.hasOwn(defaults, key) && props[key] === undefined);
  return merge(defaults, provided as Props);
};
