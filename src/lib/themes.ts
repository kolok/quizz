export type ThemeId = "violet" | "ocean" | "forest" | "sunset" | "night";

export const THEMES: Record<ThemeId, { label: string; background: string; accent: string }> = {
  violet: {
    label: "Violet",
    background: "linear-gradient(135deg, #46178f 0%, #6b2fd6 100%)",
    accent: "#46178f",
  },
  ocean: {
    label: "Océan",
    background: "linear-gradient(135deg, #0b3d91 0%, #1ca3c4 100%)",
    accent: "#0b3d91",
  },
  forest: {
    label: "Forêt",
    background: "linear-gradient(135deg, #14532d 0%, #3f9b4f 100%)",
    accent: "#14532d",
  },
  sunset: {
    label: "Coucher de soleil",
    background: "linear-gradient(135deg, #b4233c 0%, #f08a24 100%)",
    accent: "#b4233c",
  },
  night: {
    label: "Nuit",
    background: "linear-gradient(135deg, #0f172a 0%, #334155 100%)",
    accent: "#0f172a",
  },
};

export function getTheme(id: string | undefined) {
  return THEMES[(id as ThemeId) in THEMES ? (id as ThemeId) : "violet"];
}
