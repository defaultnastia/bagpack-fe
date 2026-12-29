export type ThemeMode = "light" | "dark";

export const themeSettings = {
  fonts: {
    display: "'Geist Mono', monospace",
    body: "'Geist Mono', monospace",
  },
  modes: {
    light: {
      page: "#f5f5f0",
      surface: "#ffffff",
      surfaceMuted: "#eceee7",
      text: "#202820",
      textMuted: "#747c70",
      border: "#e2e5dc",
      accent: "#e3f140",
      accentText: "#1e2818",
      header: "rgba(245, 245, 240, 0.88)",
      shadow: "0 18px 48px rgba(27, 38, 24, 0.10)",
    },
    dark: {
      page: "#171b17",
      surface: "#222822",
      surfaceMuted: "#2c342c",
      text: "#f0f3e9",
      textMuted: "#a4ada0",
      border: "#394239",
      accent: "#e3f140",
      accentText: "#1e2818",
      header: "rgba(23, 27, 23, 0.88)",
      shadow: "0 18px 48px rgba(0, 0, 0, 0.28)",
    },
  },
} as const;

export function applyTheme(mode: ThemeMode) {
  const palette = themeSettings.modes[mode];
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  root.style.setProperty("--font-display", themeSettings.fonts.display);
  root.style.setProperty("--font-body", themeSettings.fonts.body);
  for (const [token, value] of Object.entries(palette)) {
    root.style.setProperty(
      `--${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
      value,
    );
  }
}
