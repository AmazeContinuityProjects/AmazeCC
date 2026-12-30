import type { DesignSystemDef, PrimitiveVariantMap } from "./types";

const SHARED_BADGE_VARIANTS = {
  default: "bg-primary text-primary-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  outline: "border border-input bg-background",
};

const SHARED_BUTTON_VARIANTS = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  link: "text-primary underline-offset-4 hover:underline",
};

export const CLASSIC_VARIANTS: PrimitiveVariantMap = {
  badge: {
    ...SHARED_BADGE_VARIANTS,
    default: "bg-primary text-primary-foreground rounded-full",
    secondary: "bg-secondary text-secondary-foreground rounded-full",
    outline: "border border-input bg-background rounded-full",
    destructive: "bg-red-500 text-red-50 rounded-full",
  },
  button: {
    ...SHARED_BUTTON_VARIANTS,
    default: "bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl shadow-sm",
    outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-xl shadow-sm",
    secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-xl shadow-sm",
    ghost: "hover:bg-accent hover:text-accent-foreground rounded-xl",
    link: "text-primary underline-offset-4 hover:underline rounded-md",
    destructive: "bg-red-500 text-red-50 hover:bg-red-500/90 focus-visible:ring-red-500/20 rounded-xl shadow-sm",
  },
};

export const NEOBRUTALISM_VARIANTS: PrimitiveVariantMap = {
  badge: {
    ...SHARED_BADGE_VARIANTS,
    default: "bg-primary text-primary-foreground rounded-[8px] border-2 border-border-ink shadow-brutal-sm",
    secondary: "bg-secondary text-secondary-foreground rounded-[8px] border-2 border-border-ink shadow-brutal-sm",
    outline: "border-2 border-border-ink bg-background rounded-[8px] shadow-brutal-sm",
    destructive: "bg-coral text-danger-foreground rounded-[8px] border-2 border-border-ink shadow-brutal-sm",
  },
  button: {
    ...SHARED_BUTTON_VARIANTS,
    default:
      "bg-primary text-primary-foreground hover:bg-primary/90 rounded-[10px] border-2 border-border-ink shadow-brutal-sm brutal-press",
    outline:
      "border-2 border-border-ink bg-surface hover:bg-surface-hover text-text-primary rounded-[10px] shadow-brutal-sm brutal-press",
    secondary:
      "bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-[10px] border-2 border-border-ink shadow-brutal-sm brutal-press",
    ghost: "hover:bg-surface-hover text-text-primary rounded-[10px]",
    link: "text-primary underline-offset-4 hover:underline rounded-md",
    destructive:
      "bg-coral text-danger-foreground hover:bg-danger-surface focus-visible:ring-coral rounded-[10px] border-2 border-border-ink shadow-brutal-sm brutal-press",
  },
};

export const MINIMALIST_VARIANTS: PrimitiveVariantMap = {
  badge: {
    ...SHARED_BADGE_VARIANTS,
    default: "bg-primary text-primary-foreground rounded-full",
    secondary: "bg-secondary text-secondary-foreground rounded-full",
    outline: "border border-border-muted bg-surface text-text-secondary rounded-full",
    destructive: "bg-red-600 text-white rounded-full",
  },
  button: {
    ...SHARED_BUTTON_VARIANTS,
    default: "bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg font-semibold shadow-none",
    outline: "border border-border-muted bg-surface hover:bg-surface-hover text-text-primary rounded-lg shadow-none",
    secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-lg shadow-none",
    ghost: "hover:bg-surface-hover text-text-primary rounded-lg",
    link: "text-primary underline-offset-4 hover:underline rounded-sm",
    destructive: "bg-red-600 text-white hover:bg-red-700 rounded-lg shadow-none",
  },
};

export const DESIGN_SYSTEMS: DesignSystemDef[] = [
  { id: "classic", label: "Classic (flat + glassmorphism)", variants: CLASSIC_VARIANTS },
  { id: "neobrutalism", label: "Neobrutalism (Friendly Brutalist)", variants: NEOBRUTALISM_VARIANTS },
  { id: "minimalist", label: "Minimalist / Nostalgic (UniCC)", variants: MINIMALIST_VARIANTS },
];
