import { useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { api, uploadFile, useData, type Attachment } from "../lib/api";
import { fileError } from "../lib/format";
import { Empty, Failure, Loading } from "./common";
const kinds: Record<string, string> = {
  contrato: "Contrato",
  orcamento: "Orçamento",
  nota_fiscal: "Nota fiscal",
  cupom_fiscal: "Cupom fiscal",
  foto_referencia: "Foto de referência",
  outros: "Outros documentos",
  comprovante_pagamento: "Comprovante de pagamento",
  comprovante_devolucao: "Comprovante de devolução",
};
const accept = ".jpg,.jpeg,.png,.webp,.heic,.heif,.pdf";
interface Pending {
  file: File;
  key: string;
  progress: number;
  error: string | null;
  done: boolean;
  attempted: boolean;
  fields: Record<string, string>;
}
export function Attachments({
  itemId,
  paymentId,
  refundId,
}: {
  itemId: string;
  paymentId?: string;
  refundId?: string;
}) {
  const query = new URLSearchParams({
    itemId,
    ...(paymentId
      ? {
          paymentId,
        }
      : {}),
    ...(refundId
      ? {
          refundId,
        }
      : {}),
  });
  const records = useData<Attachment[]>(`/anexos?${query}`);
  const cache = useQueryClient();
  const [kind, setKind] = useState("contrato");
  const [pending, setPending] = useState<Pending[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [preview, setPreview] = useState<Attachment | null>(null);
  const [edit, setEdit] = useState<Attachment | null>(null);
  const [remove, setRemove] = useState<Attachment | null>(null);
  const [busy, setBusy] = useState(false);
  const selection = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const fixedKind = paymentId
    ? "comprovante_pagamento"
    : refundId
      ? "comprovante_devolucao"
      : undefined;
  function select(files: FileList | null) {
    if (!files) return;
    const selected = Array.from(files).map((file) => ({
      file,
      key: crypto.randomUUID(),
      progress: 0,
      error: fileError(file),
      done: false,
      attempted: false,
      fields: {
        itemId,
        ...(paymentId
          ? {
              paymentId,
            }
          : {}),
        ...(refundId
          ? {
              refundId,
            }
          : {}),
        kind: fixedKind ?? kind,
        description: "",
      },
    }));
    setPending((current) => [...current, ...selected]);
    if (selection.current) selection.current.value = "";
    if (camera.current) camera.current.value = "";
  }
  async function send() {
    setSending(true);
    setError(null);
    for (const entry of pending.filter(
      (entry) => !entry.done && !fileError(entry.file),
    )) {
      const update = (change: Partial<Pending>) =>
        setPending((rows) =>
          rows.map((row) =>
            row.key === entry.key
              ? {
                  ...row,
                  ...change,
                }
              : row,
          ),
        );
      update({
        error: null,
        progress: 0,
        attempted: true,
      });
      try {
        await uploadFile(entry.file, entry.fields, entry.key, (progress) =>
          update({
            progress,
          }),
        );
        update({
          done: true,
          progress: 100,
        });
      } catch (error) {
        update({
          error:
            error instanceof Error
              ? error.message
              : "Falha no envio. Tente novamente.",
        });
      }
    }
    await cache.invalidateQueries();
    setSending(false);
  }
  async function saveMetadata() {
    if (!edit) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/anexos/${edit.id}`, {
        method: "PATCH",
        body: {
          name: edit.name,
          description: edit.description,
        },
        key: crypto.randomUUID(),
      });
      await cache.invalidateQueries();
      setEdit(null);
    } catch (error) {
      setError(error as Error);
    } finally {
      setBusy(false);
    }
  }
  async function deleteFile() {
    if (!remove) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/anexos/${remove.id}`, {
        method: "DELETE",
        key: crypto.randomUUID(),
      });
      await cache.invalidateQueries();
      setRemove(null);
    } catch (error) {
      setError(error as Error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h3">
          {fixedKind ? kinds[fixedKind] : "Documentos e fotos"}
        </Typography>
        <Typography
          color="text.secondary"
          sx={{
            mt: 1,
          }}
        >
          Arquivos privados. Imagens até 10 MB, HEIC/HEIF até 15 MB e PDF até 20
          MB.
        </Typography>
      </Box>
      <Paper
        variant="outlined"
        sx={{
          p: {
            xs: 2,
            sm: 3,
          },
        }}
      >
        <Stack spacing={2}>
          <Box className="form-grid">
            {!fixedKind && (
              <TextField
                select
                label="Tipo de documento"
                value={kind}
                onChange={(event) => setKind(event.target.value)}
                disabled={sending}
              >
                {Object.entries(kinds)
                  .filter(([key]) => !key.startsWith("comprovante"))
                  .map(([key, label]) => (
                    <MenuItem key={key} value={key}>
                      {label}
                    </MenuItem>
                  ))}
              </TextField>
            )}
          </Box>
          <Stack
            direction="row"
            sx={{
              gap: 1,
              flexWrap: "wrap",
            }}
          >
            <Button
              variant="outlined"
              onClick={() => selection.current?.click()}
              disabled={sending}
            >
              Selecionar arquivos
            </Button>
            <Button onClick={() => camera.current?.click()} disabled={sending}>
              Usar câmera
            </Button>
          </Stack>
          <input
            ref={selection}
            hidden
            type="file"
            multiple
            accept={accept}
            onChange={(event) => select(event.target.files)}
          />
          <input
            ref={camera}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            capture="environment"
            onChange={(event) => select(event.target.files)}
          />
          {pending.map((entry) => (
            <Box key={entry.key}>
              <Stack
                direction="row"
                sx={{
                  gap: 1,
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Typography
                  sx={{
                    overflowWrap: "anywhere",
                  }}
                >
                  {entry.file.name} ·{" "}
                  {entry.done ? "Enviado" : `${entry.progress}%`}
                </Typography>
                {!sending && (
                  <Button
                    size="small"
                    onClick={() =>
                      setPending((rows) =>
                        rows.filter((row) => row.key !== entry.key),
                      )
                    }
                    aria-label={`Remover ${entry.file.name} da seleção`}
                  >
                    Retirar
                  </Button>
                )}
              </Stack>
              <TextField
                fullWidth
                size="small"
                label={`Descrição de ${entry.file.name} (opcional)`}
                value={entry.fields.description}
                disabled={sending || entry.attempted}
                onChange={(event) =>
                  setPending((rows) =>
                    rows.map((row) =>
                      row.key === entry.key
                        ? {
                            ...row,
                            fields: {
                              ...row.fields,
                              description: event.target.value,
                            },
                          }
                        : row,
                    ),
                  )
                }
                slotProps={{ htmlInput: { maxLength: 2000 } }}
                sx={{ my: 1 }}
              />
              <LinearProgress
                aria-label={`Envio de ${entry.file.name}`}
                variant="determinate"
                value={entry.progress}
              />
              {entry.error && (
                <Alert
                  severity="error"
                  sx={{
                    mt: 1,
                  }}
                >
                  {entry.error}
                </Alert>
              )}
            </Box>
          ))}
          {pending.some((entry) => !entry.done && !fileError(entry.file)) && (
            <Button
              variant="contained"
              onClick={() => void send()}
              disabled={sending}
            >
              {sending ? "Enviando…" : "Enviar arquivos pendentes"}
            </Button>
          )}
        </Stack>
      </Paper>
      <Failure error={error} />
      {records.isPending ? (
        <Loading />
      ) : records.isError ? (
        <Failure error={records.error} />
      ) : records.data.length === 0 ? (
        <Empty
          title="Nenhum arquivo por aqui"
          text="Guarde contratos, fotos e comprovantes junto deste registro."
        />
      ) : (
        <Stack divider={<Divider />}>
          {records.data.map((file) => (
            <Box
              key={file.id}
              sx={{
                py: 2,
              }}
            >
              <Stack
                direction={{
                  xs: "column",
                  sm: "row",
                }}
                sx={{
                  alignItems: {
                    sm: "center",
                  },
                  justifyContent: "space-between",
                  gap: 1,
                }}
              >
                <Box
                  sx={{
                    minWidth: 0,
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 600,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {file.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {kinds[file.kind] ?? file.kind} ·{" "}
                    {(file.size / 1024 / 1024).toLocaleString("pt-BR", {
                      maximumFractionDigits: 2,
                    })}{" "}
                    MB
                  </Typography>
                  {file.description && (
                    <Typography
                      sx={{
                        mt: 1,
                      }}
                    >
                      {file.description}
                    </Typography>
                  )}
                </Box>
                <Stack
                  direction="row"
                  sx={{
                    gap: 1,
                    flexWrap: "wrap",
                  }}
                >
                  <Button onClick={() => setPreview(file)}>Visualizar</Button>
                  <Button
                    component="a"
                    href={`/api/v1/anexos/${file.id}/conteudo`}
                    download
                  >
                    Baixar
                  </Button>
                  <Button
                    onClick={() => {
                      setError(null);
                      setEdit({
                        ...file,
                      });
                    }}
                  >
                    Renomear
                  </Button>
                  <Button
                    color="error"
                    onClick={() => {
                      setError(null);
                      setRemove(file);
                    }}
                  >
                    Excluir
                  </Button>
                </Stack>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
      <Dialog
        open={!!preview}
        onClose={() => setPreview(null)}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle
          sx={{
            overflowWrap: "anywhere",
          }}
        >
          {preview?.name}
        </DialogTitle>
        <DialogContent>
          {preview &&
            (preview.mime === "application/pdf" ? (
              <Box
                component="iframe"
                title={preview.name}
                src={`/api/v1/anexos/${preview.id}/conteudo?preview=true`}
                sx={{
                  width: "100%",
                  height: "70vh",
                  border: 0,
                }}
              />
            ) : (
              <Box
                component="img"
                alt={preview.description || preview.name}
                src={`/api/v1/anexos/${preview.id}/conteudo?preview=true`}
                sx={{
                  display: "block",
                  maxWidth: "100%",
                  maxHeight: "70vh",
                  mx: "auto",
                }}
              />
            ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreview(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!edit}
        onClose={() => !busy && setEdit(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Renomear arquivo</DialogTitle>
        <DialogContent>
          <Stack
            spacing={2}
            sx={{
              pt: 1,
            }}
          >
            <Failure error={error} />
            <TextField
              autoFocus
              label="Nome do arquivo"
              value={edit?.name ?? ""}
              onChange={(event) =>
                setEdit((file) =>
                  file
                    ? {
                        ...file,
                        name: event.target.value,
                      }
                    : null,
                )
              }
              slotProps={{
                htmlInput: {
                  maxLength: 240,
                },
              }}
            />
            <TextField
              label="Descrição (opcional)"
              multiline
              value={edit?.description ?? ""}
              onChange={(event) =>
                setEdit((file) =>
                  file
                    ? {
                        ...file,
                        description: event.target.value,
                      }
                    : null,
                )
              }
              slotProps={{
                htmlInput: {
                  maxLength: 2000,
                },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setEdit(null)}>
            Voltar
          </Button>
          <Button
            variant="contained"
            disabled={busy || !edit?.name.trim()}
            onClick={() => void saveMetadata()}
          >
            Salvar
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!remove}
        onClose={() => !busy && setRemove(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Excluir este arquivo?</DialogTitle>
        <DialogContent>
          <Typography
            sx={{
              overflowWrap: "anywhere",
            }}
          >
            {remove?.name}
          </Typography>
          <Typography
            color="text.secondary"
            sx={{
              mt: 2,
            }}
          >
            O arquivo sai da lista. Uma cópia privada é conservada para
            auditoria e continua contando no espaço utilizado.
          </Typography>
          <Failure error={error} />
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setRemove(null)}>
            Voltar
          </Button>
          <Button
            color="error"
            disabled={busy}
            onClick={() => void deleteFile()}
          >
            Excluir arquivo
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
