import type { ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { STATUS_LABELS } from "../lib/format";

export function PageTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      sx={{
        justifyContent: "space-between",
        alignItems: { xs: "stretch", sm: "center" },
        gap: 2,
        mb: { xs: 3, md: 4 },
      }}
    >
      <Box>
        <Typography variant="h1">{title}</Typography>
        {description && (
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            {description}
          </Typography>
        )}
      </Box>
      {action}
    </Stack>
  );
}
export function Loading() {
  return (
    <Box
      role="status"
      aria-label="Carregando"
      sx={{ py: 8, textAlign: "center" }}
    >
      <CircularProgress size={28} />
      <Typography sx={{ mt: 2 }} color="text.secondary">
        Só um instante…
      </Typography>
    </Box>
  );
}
export function Failure({ error }: { error: Error | null }) {
  return error ? (
    <Alert severity="error" sx={{ my: 2 }}>
      {error.message}
    </Alert>
  ) : null;
}
export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <Box sx={{ py: 5, px: { xs: 2, sm: 4 }, textAlign: "center" }}>
      <Typography variant="h3">{title}</Typography>
      <Typography
        color="text.secondary"
        sx={{ mt: 1, mb: 3, maxWidth: 470, mx: "auto" }}
      >
        {text}
      </Typography>
      {action}
    </Box>
  );
}
export function StatusChip({ status }: { status: keyof typeof STATUS_LABELS }) {
  return (
    <Chip
      size="small"
      label={STATUS_LABELS[status]}
      sx={(theme) => ({
        bgcolor: theme.palette.financial[status].bg,
        color: theme.palette.financial[status].fg,
      })}
    />
  );
}
export function BackToItems() {
  return (
    <Button
      component={Link}
      to="/itens"
      variant="outlined"
      startIcon={
        <ArrowLeftIcon
          size={20}
          weight="bold"
          aria-hidden="true"
          focusable="false"
        />
      }
      sx={{ mb: 2 }}
    >
      Voltar para serviços e produtos
    </Button>
  );
}
