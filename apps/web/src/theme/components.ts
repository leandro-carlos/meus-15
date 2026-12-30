import type { Components, Theme } from "@mui/material/styles";
import { radii } from "./spacing";

export const components: Components<Theme> = {
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: { minHeight: 44, borderRadius: radii.control, paddingInline: 20 },
    },
  },
  MuiIconButton: { styleOverrides: { root: { minWidth: 44, minHeight: 44 } } },
  MuiPaper: {
    defaultProps: { elevation: 0 },
    styleOverrides: {
      root: { backgroundImage: "none", borderRadius: radii.panel },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: { root: { borderRadius: radii.control } },
  },
  MuiTextField: {
    defaultProps: { fullWidth: true, variant: "outlined", size: "small" },
  },
  MuiFormControl: { defaultProps: { fullWidth: true, size: "small" } },
  MuiChip: { styleOverrides: { root: { fontWeight: 650, borderRadius: 20 } } },
  MuiTableCell: {
    styleOverrides: { root: { paddingBlock: 18 }, head: { fontWeight: 650 } },
  },
  MuiDialog: { defaultProps: { fullWidth: true, maxWidth: "sm" } },
  MuiDialogTitle: {
    styleOverrides: {
      root: {
        fontFamily: "Marcellus, serif",
        fontSize: "1.65rem",
        paddingTop: 24,
      },
    },
  },
  MuiDialogActions: { styleOverrides: { root: { padding: 24, gap: 8 } } },
  MuiTabs: { styleOverrides: { root: { minHeight: 48 } } },
  MuiTab: {
    styleOverrides: {
      root: { textTransform: "none", minHeight: 48, fontWeight: 650 },
    },
  },
  MuiAlert: { styleOverrides: { root: { borderRadius: radii.control } } },
};
