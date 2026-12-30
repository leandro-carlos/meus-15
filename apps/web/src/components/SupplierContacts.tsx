import { useState } from "react";
import { Alert, Box, Button, Snackbar, Stack } from "@mui/material";
import Instagram from "@mui/icons-material/Instagram";
import WhatsApp from "@mui/icons-material/WhatsApp";
import Pix from "@mui/icons-material/Pix";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import type { Supplier } from "@meus-15/shared";

export function SupplierContacts({ supplier }: { supplier: Supplier }) {
  const [notice, setNotice] = useState({
    text: "",
    error: false,
    open: false,
    id: 0,
  });
  const onNotice = (text: string, error = false) =>
    setNotice({ text, error, open: true, id: Date.now() });
  const closeNotice = () =>
    setNotice((current) => ({ ...current, open: false }));
  const digits = supplier.phone.replace(/\D/g, "");
  const whatsapp =
    digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  const profile = supplier.instagram
    .replace(/^https:\/\/(?:www\.)?instagram\.com\//, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
  return (
    <>
      <Stack
        direction="row"
        sx={{
          flexWrap: "wrap",
          gap: 1,
          "& .MuiButton-root": {
            maxWidth: "100%",
            minWidth: 0,
            textAlign: "left",
          },
        }}
      >
        {supplier.phone && (
          <>
            <Button
              href={`tel:${supplier.phone.startsWith("+") ? "+" : ""}${digits}`}
            >
              Ligar: {supplier.phone}
            </Button>
            <Button
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              startIcon={<WhatsApp />}
              aria-label={`WhatsApp: ${supplier.phone}`}
            >
              {supplier.phone}
            </Button>
          </>
        )}
        {supplier.email && (
          <Button href={`mailto:${supplier.email}`}>
            <Box
              component="span"
              sx={{ minWidth: 0, overflowWrap: "anywhere" }}
            >
              {supplier.email}
            </Box>
          </Button>
        )}
        {supplier.instagram && (
          <Button
            href={`https://www.instagram.com/${profile}/`}
            target="_blank"
            rel="noopener noreferrer"
            startIcon={<Instagram />}
            aria-label={`Instagram: @${profile}`}
          >
            <Box
              component="span"
              sx={{ minWidth: 0, overflowWrap: "anywhere" }}
            >
              @{profile}
            </Box>
          </Button>
        )}
        {supplier.pixKey && (
          <Button
            startIcon={<Pix />}
            endIcon={<ContentCopyOutlined fontSize="small" />}
            title="Copiar chave Pix"
            aria-label={`Copiar chave Pix: ${supplier.pixKey}`}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(supplier.pixKey);
                onNotice("Chave Pix copiada.");
              } catch {
                onNotice(
                  "Não foi possível copiar. Selecione a chave Pix exibida nos dados do fornecedor.",
                  true,
                );
              }
            }}
          >
            <Box
              component="span"
              sx={{ minWidth: 0, overflowWrap: "anywhere" }}
            >
              {supplier.pixKey}
            </Box>
          </Button>
        )}
      </Stack>
      <Snackbar
        key={notice.id}
        open={notice.open}
        autoHideDuration={6000}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        onClose={(_, reason) => {
          if (reason !== "clickaway") closeNotice();
        }}
      >
        <Alert
          severity={notice.error ? "error" : "success"}
          variant="filled"
          aria-live={notice.error ? "assertive" : "polite"}
          onClose={closeNotice}
          closeText="Fechar notificação"
        >
          {notice.text}
        </Alert>
      </Snackbar>
    </>
  );
}
