import { useState } from "react";
import {
  Alert,
  Button,
  ListItemIcon,
  Menu,
  MenuItem,
  Snackbar,
} from "@mui/material";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/csr/DownloadSimple";
import { FilePdfIcon } from "@phosphor-icons/react/dist/csr/FilePdf";
import { FileXlsIcon } from "@phosphor-icons/react/dist/csr/FileXls";
import type { Category, Item, Supplier } from "@meus-15/shared";
import { buildItemsReport, downloadItemsReport } from "../lib/items-export";

export function ExportItems({
  items,
  categories,
  suppliers,
  params,
  disabled,
}: {
  items: Item[];
  categories: Category[];
  suppliers: Supplier[];
  params: URLSearchParams;
  disabled: boolean;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const close = () => setAnchor(null);
  const exportFile = async (format: "pdf" | "xlsx") => {
    close();
    setBusy(true);
    setError(false);
    try {
      await downloadItemsReport(
        format,
        buildItemsReport(items, categories, suppliers, params),
      );
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button
        variant="outlined"
        startIcon={<DownloadSimpleIcon aria-hidden size={20} />}
        disabled={disabled || busy || !items.length}
        id="export-items-button"
        aria-haspopup="menu"
        aria-controls={anchor ? "export-items-menu" : undefined}
        aria-expanded={!!anchor}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ whiteSpace: "nowrap" }}
      >
        {busy ? "Exportando…" : "Exportar"}
      </Button>
      <Menu
        id="export-items-menu"
        anchorEl={anchor}
        open={!!anchor}
        onClose={close}
        slotProps={{ list: { "aria-labelledby": "export-items-button" } }}
      >
        <MenuItem onClick={() => void exportFile("pdf")}>
          <ListItemIcon>
            <FilePdfIcon aria-hidden size={22} />
          </ListItemIcon>
          Exportar PDF
        </MenuItem>
        <MenuItem onClick={() => void exportFile("xlsx")}>
          <ListItemIcon>
            <FileXlsIcon aria-hidden size={22} />
          </ListItemIcon>
          Exportar Excel (.xlsx)
        </MenuItem>
      </Menu>
      <Snackbar
        open={error}
        autoHideDuration={6000}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        onClose={(_, reason) => {
          if (reason !== "clickaway") setError(false);
        }}
      >
        <Alert
          variant="filled"
          severity="error"
          closeText="Fechar notificação"
          onClose={() => setError(false)}
        >
          Não foi possível exportar. Tente novamente.
        </Alert>
      </Snackbar>
    </>
  );
}
