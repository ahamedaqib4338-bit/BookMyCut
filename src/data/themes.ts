import type { CSSProperties } from "react";
import type { ThemeId } from "@/lib/types";

interface Theme {
  name: string;
  /** Buttons and links. Dark enough for white text. */
  accent: string;
  tint: string;
  soft: string;
  paper: string;
  sand: string;
  line: string;
}

export const THEMES: Record<ThemeId, Theme> = {
  rose: { name: "Rose", accent: "#96484f", tint: "#f7e6e2", soft: "#ecc9c2", paper: "#fbf8f4", sand: "#f2eae0", line: "#e7ddd1" },
  sage: { name: "Sage", accent: "#4a6650", tint: "#e6eee4", soft: "#c5d6c3", paper: "#f9faf6", sand: "#ebeee3", line: "#dce2d4" },
  ocean: { name: "Ocean", accent: "#2b6176", tint: "#e0eef2", soft: "#b9d7e0", paper: "#f7fafa", sand: "#e8eff0", line: "#d6e1e3" },
  plum: { name: "Plum", accent: "#6d4470", tint: "#f1e6f2", soft: "#dcc3de", paper: "#fbf8fb", sand: "#f0e9f0", line: "#e3d9e4" },
  terracotta: { name: "Terracotta", accent: "#9c4a2c", tint: "#fae8df", soft: "#efc8b5", paper: "#fcf8f4", sand: "#f4e9df", line: "#ebdccf" },
  bronze: { name: "Bronze", accent: "#77591f", tint: "#f5ecd8", soft: "#e2cfa3", paper: "#fbf9f3", sand: "#f1ebdc", line: "#e4dcc8" },
  midnight: { name: "Midnight", accent: "#2f3f63", tint: "#e5e9f3", soft: "#bfc9e0", paper: "#f8f9fb", sand: "#eaedf3", line: "#d9deea" },
};

/** Re-points the design tokens, so every shared component inside picks up the salon's colours. */
export const themeStyle = (id: ThemeId) => {
  const t = THEMES[id] ?? THEMES.rose;
  return {
    "--color-rose": t.accent,
    "--color-primary": t.accent,
    "--color-primary-hover": "#2b2726",
    "--color-blush": t.tint,
    "--color-petal": t.soft,
    "--color-ivory": t.paper,
    "--color-sand": t.sand,
    "--color-line": t.line,
  } as CSSProperties;
};
