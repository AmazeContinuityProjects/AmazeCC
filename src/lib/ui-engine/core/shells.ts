import type { BuiltInDesignSystemId, DesignSystemDef, DesignSystemId } from "@/lib/designSystem/types";
import { listDesignSystems } from "@/lib/designSystem/registry";

export type ShellExperienceId = "classic" | "anas" | "unicc" | (string & {});
export type ShellExperienceNavigationLayout = "sidebar-rounded" | "sidebar-modern" | "horizontal-tabs";
export type ShellExperienceCompanionLayout = "floating-bottom" | "inline-content";

export type ShellExperienceDescriptor =
  | {
      designSystemId: "classic";
      shellId: "classic";
      label: "Classic";
      navigationLayout: "sidebar-rounded";
      companionLayout: "floating-bottom";
      description: string;
    }
  | {
      designSystemId: "neobrutalism";
      shellId: "anas";
      label: "Anas Neobrutalism";
      navigationLayout: "sidebar-modern";
      companionLayout: "floating-bottom";
      description: string;
    }
  | {
      designSystemId: "minimalist";
      shellId: "unicc";
      label: "UniCC Minimalist / Nostalgic";
      navigationLayout: "horizontal-tabs";
      companionLayout: "inline-content";
      description: string;
    }
  | {
      designSystemId: DesignSystemId;
      shellId: ShellExperienceId;
      label: string;
      navigationLayout: ShellExperienceNavigationLayout;
      companionLayout: ShellExperienceCompanionLayout;
      description: string;
    };

const SHELL_EXPERIENCES = {
  classic: {
    designSystemId: "classic",
    shellId: "classic",
    label: "Classic",
    navigationLayout: "sidebar-rounded",
    companionLayout: "floating-bottom",
    description: "Familiar rounded shell with a sidebar and floating bottom navigation.",
  },
  neobrutalism: {
    designSystemId: "neobrutalism",
    shellId: "anas",
    label: "Anas Neobrutalism",
    navigationLayout: "sidebar-modern",
    companionLayout: "floating-bottom",
    description: "Anas shell with a modern desktop sidebar and floating mobile navigation.",
  },
  minimalist: {
    designSystemId: "minimalist",
    shellId: "unicc",
    label: "UniCC Minimalist / Nostalgic",
    navigationLayout: "horizontal-tabs",
    companionLayout: "inline-content",
    description: "UniCC shell with horizontal primary tabs and inline dashboard statistics.",
  },
} satisfies { [Id in BuiltInDesignSystemId]: Extract<ShellExperienceDescriptor, { designSystemId: Id }> };

const SHELL_EXPERIENCE_ORDER = [
  "classic",
  "neobrutalism",
  "minimalist",
] as const satisfies readonly BuiltInDesignSystemId[];

function isBuiltInDesignSystemId(id: string): id is BuiltInDesignSystemId {
  return id === "classic" || id === "neobrutalism" || id === "minimalist";
}

function customShellExperience(def: DesignSystemDef): ShellExperienceDescriptor {
  return {
    designSystemId: def.id,
    shellId: def.id,
    label: def.label,
    navigationLayout: "sidebar-rounded",
    companionLayout: "floating-bottom",
    description: def.description ?? "Custom design system shell.",
  };
}

/** Resolve a shell identity from the existing persisted design-system selection. */
export function getShellExperience(id: DesignSystemId): ShellExperienceDescriptor {
  if (isBuiltInDesignSystemId(id)) return SHELL_EXPERIENCES[id];
  const def = listDesignSystems().find((entry) => entry.id === id && !isBuiltInDesignSystemId(entry.id));
  if (def) return customShellExperience(def);
  return {
    designSystemId: id,
    shellId: id,
    label: id,
    navigationLayout: "sidebar-rounded",
    companionLayout: "floating-bottom",
    description: "Unknown design system shell; using the safe rounded fallback.",
  };
}

/** Return all shell experiences: built-ins in persisted order, then registered custom design systems. */
export function listShellExperiences(): ShellExperienceDescriptor[] {
  const builtIns = SHELL_EXPERIENCE_ORDER.map((id) => SHELL_EXPERIENCES[id]);
  const customs = listDesignSystems()
    .filter((entry) => !isBuiltInDesignSystemId(entry.id))
    .map(customShellExperience);
  return [...builtIns, ...customs];
}
