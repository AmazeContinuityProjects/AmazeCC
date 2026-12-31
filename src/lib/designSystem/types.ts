export type BuiltInDesignSystemId = "classic" | "neobrutalism" | "minimalist";
export type DesignSystemId = BuiltInDesignSystemId | (string & {});

export type PrimitiveName =
  "badge" | "button" | "card" | "dialog" | "input" | "separator" | "sheet" | "skeleton" | "tabs" | "toggle-group";

/** Variant name -> class string. */
export type VariantMap = Record<string, string>;

/** Primitive name -> its variant class map. */
export type PrimitiveVariantMap = Partial<Record<PrimitiveName, VariantMap>>;

export interface DesignSystemDef {
  id: DesignSystemId;
  label: string;
  variants: PrimitiveVariantMap;
  description?: string;
  defaultProviders?: Partial<Record<string, string>>;
  defaultComponents?: Partial<Record<string, string>>;
  defaultUx?: Partial<Record<string, string>>;
}
