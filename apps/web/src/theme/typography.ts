import type { TypographyVariantsOptions } from "@mui/material/styles";

export const typography: TypographyVariantsOptions = {
  fontFamily: '"Nunito Sans", sans-serif',
  fontSize: 15,
  h1: {
    fontFamily: "Marcellus, serif",
    fontSize: "clamp(1.8rem, 2.7vw, 2.5rem)",
    fontWeight: 400,
    lineHeight: 1.25,
    letterSpacing: "-0.025em",
  },
  h2: {
    fontFamily: "Marcellus, serif",
    fontSize: "1.65rem",
    fontWeight: 400,
    lineHeight: 1.35,
  },
  h3: { fontSize: "1.2rem", fontWeight: 650, lineHeight: 1.4 },
  h4: { fontSize: "1.1rem", fontWeight: 650 },
  body1: { fontSize: "1rem", lineHeight: 1.6 },
  body2: { fontSize: ".875rem", lineHeight: 1.6 },
  button: { fontWeight: 650, textTransform: "none", letterSpacing: 0 },
};
