import { createTheme } from "@mui/material/styles";
import { colors } from "./colors";
import { typography } from "./typography";
import { spacing, radii } from "./spacing";
import { shadows } from "./shadows";
import { components } from "./components";

declare module "@mui/material/styles" {
  interface Palette {
    financial: Record<string, { bg: string; fg: string }>;
  }
  interface PaletteOptions {
    financial?: Record<string, { bg: string; fg: string }>;
  }
}
export function makeTheme(mode: "light" | "dark") {
  const c = colors[mode];
  return createTheme({
    palette: {
      mode,
      primary: { main: c.primary, contrastText: c.onPrimary },
      secondary: { main: c.secondary },
      background: { default: c.background, paper: c.paper },
      text: { primary: c.text, secondary: c.secondary },
      divider: c.divider,
      success: { main: c.success },
      error: { main: c.error },
      warning: { main: c.warning },
      info: { main: c.info },
      financial: c.financial,
    },
    typography,
    spacing,
    shape: { borderRadius: radii.panel },
    shadows,
    components: {
      ...components,
      MuiCssBaseline: {
        styleOverrides: {
          ":root": {
            colorScheme: mode,
            "--surface": c.paper,
            "--ground": c.background,
            "--rail": c.rail,
            "--ink": c.text,
            "--muted": c.secondary,
            "--line": c.divider,
            "--accent": c.primary,
            "--on-accent": c.onPrimary,
            "--hover": c.hover,
            ...Object.fromEntries(
              c.charts.map((value, i) => [`--chart-${i + 1}`, value]),
            ),
          },
          body: { fontVariantNumeric: "tabular-nums", caretColor: c.primary },
          "::selection": { background: c.rail, color: c.text },
          "*:focus-visible": {
            outline: `3px solid ${c.primary}`,
            outlineOffset: 3,
          },
          "*": {
            scrollbarColor: `${c.secondary} ${c.background}`,
            scrollbarWidth: "thin",
          },
        },
      },
    },
  });
}
