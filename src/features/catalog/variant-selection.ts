import type { ProductAttributeGroup, VariantView } from './types';

export type VariantSelection = Record<string, string>;

export function selectionKey(selection: VariantSelection): string {
  return Object.keys(selection)
    .sort()
    .map((name) => `${name}=${selection[name]}`)
    .join('|');
}

export function findVariant(
  variants: VariantView[],
  selection: VariantSelection,
): VariantView | undefined {
  return variants.find((variant) =>
    Object.entries(selection).every(([name, value]) =>
      variant.attributes.some((attribute) => attribute.name === name && attribute.value === value),
    ),
  );
}

/** A value is available if any in-stock variant carries it (optionally ignoring one group). */
export function isValueAvailable(
  variants: VariantView[],
  selection: VariantSelection,
  attributeName: string,
  value: string,
  ignoreGroup = true,
): boolean {
  return variants.some((variant) => {
    if (!variant.inStock) return false;
    const hasValue = variant.attributes.some(
      (attribute) => attribute.name === attributeName && attribute.value === value,
    );
    if (!hasValue) return false;
    if (!ignoreGroup) return true;
    return Object.entries(selection).every(([name, selectedValue]) => {
      if (name === attributeName) return true;
      return variant.attributes.some(
        (attribute) => attribute.name === name && attribute.value === selectedValue,
      );
    });
  });
}

/**
 * Pick a sensible initial selection: the first in-stock combination, falling back to
 * the first combination when everything is out of stock.
 */
export function defaultSelection(
  variants: VariantView[],
  groups: ProductAttributeGroup[],
): VariantSelection {
  const build = (variant: VariantView): VariantSelection =>
    Object.fromEntries(variant.attributes.map((attribute) => [attribute.name, attribute.value]));

  const preferred =
    variants.find((variant) => variant.inStock && variant.available > 0) ?? variants[0];
  if (!preferred) return {};

  const selection = build(preferred);
  // Ensure every declared group has a value so the UI never shows an empty selector.
  for (const group of groups) {
    if (!selection[group.name]) {
      const firstValue = group.values[0];
      if (firstValue) selection[group.name] = firstValue.value;
    }
  }
  return selection;
}

export function findGroupValue(
  group: ProductAttributeGroup,
  value: string,
): ProductAttributeGroup['values'][number] | undefined {
  return group.values.find((entry) => entry.value === value);
}
