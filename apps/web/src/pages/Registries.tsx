import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import { Link } from "react-router-dom";
import {
  categoryInputSchema,
  supplierInputSchema,
  type Category,
  type Supplier,
  type SupplierInput,
} from "@meus-15/shared";
import { useCommand, useData } from "../lib/api";
import { maskPhone, maskTaxId } from "../lib/format";
import { Empty, Failure, Loading, PageTitle } from "../components/common";

export function SupplierForm({
  initial,
  onSave,
  onCancel,
  pending,
  error,
}: {
  initial?: Supplier;
  onSave: (values: z.output<typeof supplierInputSchema>) => Promise<void>;
  onCancel: () => void;
  pending: boolean;
  error: Error | null;
}) {
  const { control, handleSubmit } = useForm<
    SupplierInput,
    unknown,
    z.output<typeof supplierInputSchema>
  >({
    resolver: zodResolver(supplierInputSchema),
    defaultValues: initial ?? {
      name: "",
      contactName: "",
      phone: "",
      email: "",
      instagram: "",
      taxId: "",
      address: "",
      pixKey: "",
      notes: "",
    },
  });
  const fields = [
    ["name", "Nome do fornecedor ou empresa"],
    ["contactName", "Pessoa de contato"],
    ["phone", "Telefone ou WhatsApp"],
    ["email", "E-mail"],
    ["instagram", "Instagram"],
    ["taxId", "CPF ou CNPJ"],
    ["pixKey", "Chave Pix"],
    ["address", "Endereço"],
    ["notes", "Observações"],
  ] as const;
  return (
    <Box
      component="form"
      onSubmit={(event) => {
        event.stopPropagation();
        void handleSubmit(async (values) => {
          try {
            await onSave(values);
          } catch {
            /* Mutation error is shown below. */
          }
        })(event);
      }}
      noValidate
    >
      <Box className="form-grid">
        {fields.map(([name, label]) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                value={field.value ?? ""}
                label={label}
                required={name === "name"}
                fullWidth
                type={
                  name === "email" ? "email" : name === "phone" ? "tel" : "text"
                }
                autoFocus={name === "name"}
                multiline={name === "notes" || name === "address"}
                minRows={name === "notes" ? 3 : undefined}
                sx={
                  name === "notes" || name === "address"
                    ? { gridColumn: "1 / -1" }
                    : undefined
                }
                onChange={(event) =>
                  field.onChange(
                    name === "taxId"
                      ? maskTaxId(event.target.value)
                      : name === "phone"
                        ? maskPhone(event.target.value)
                        : event.target.value,
                  )
                }
                error={!!fieldState.error}
                helperText={
                  fieldState.error?.message ??
                  (name === "taxId"
                    ? "Opcional. CPF ou CNPJ, inclusive alfanumérico."
                    : name === "instagram"
                      ? "@perfil ou endereço do Instagram"
                      : undefined)
                }
              />
            )}
          />
        ))}
      </Box>
      <Failure error={error} />
      <Stack direction="row" sx={{ gap: 1, justifyContent: "flex-end", mt: 3 }}>
        <Button onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" variant="contained" disabled={pending}>
          {pending ? "Salvando…" : "Salvar fornecedor"}
        </Button>
      </Stack>
    </Box>
  );
}

function RegistryEditor({
  kind,
  initial,
  onClose,
  onSaved,
}: {
  kind: "suppliers" | "categories";
  initial: Supplier | Category | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const route = kind === "suppliers" ? "/fornecedores" : "/categorias";
  const command = useCommand<
    Supplier | Category,
    SupplierInput | { name: string }
  >(initial ? `${route}/${initial.id}` : route, initial ? "PATCH" : "POST");
  const category = useForm<{ name: string }>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: { name: initial?.name ?? "" },
  });
  const save = async (values: SupplierInput | { name: string }) => {
    await command.mutateAsync(values);
    onSaved();
  };
  return (
    <Dialog
      open
      onClose={command.isPending ? undefined : onClose}
      fullWidth
      maxWidth={kind === "suppliers" ? "sm" : "xs"}
      aria-labelledby="registry-editor-title"
    >
      <DialogTitle id="registry-editor-title">
        {initial ? "Editar" : "Adicionar"}{" "}
        {kind === "suppliers" ? "fornecedor" : "categoria"}
      </DialogTitle>
      <DialogContent>
        {kind === "suppliers" ? (
          <SupplierForm
            initial={initial ? (initial as Supplier) : undefined}
            onSave={save}
            onCancel={onClose}
            pending={command.isPending}
            error={command.error}
          />
        ) : (
          <Box
            component="form"
            noValidate
            onSubmit={category.handleSubmit(async (values) => {
              try {
                await save(values);
              } catch {
                /* Mutation error is shown below. */
              }
            })}
          >
            <Controller
              name="name"
              control={category.control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  ref={undefined}
                  inputRef={field.ref}
                  label="Nome da categoria"
                  autoFocus
                  required
                  fullWidth
                  sx={{ mt: 1 }}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                />
              )}
            />
            <Failure error={command.error} />
            <Stack
              direction="row"
              sx={{ gap: 1, justifyContent: "flex-end", mt: 3 }}
            >
              <Button onClick={onClose} disabled={command.isPending}>
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={command.isPending}
              >
                {command.isPending ? "Salvando…" : "Salvar categoria"}
              </Button>
            </Stack>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SupplierContacts({
  supplier,
  onNotice,
}: {
  supplier: Supplier;
  onNotice: (message: string, error?: boolean) => void;
}) {
  const digits = supplier.phone.replace(/\D/g, "");
  const whatsapp =
    digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  const instagram = supplier.instagram.startsWith("https://")
    ? supplier.instagram
    : `https://www.instagram.com/${supplier.instagram.replace(/^@/, "")}/`;
  return (
    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5 }}>
      {supplier.phone && (
        <>
          <Button
            size="small"
            href={`tel:${supplier.phone.startsWith("+") ? "+" : ""}${digits}`}
          >
            Ligar
          </Button>
          <Button
            size="small"
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </Button>
        </>
      )}
      {supplier.email && (
        <Button size="small" href={`mailto:${supplier.email}`}>
          Enviar e-mail
        </Button>
      )}
      {supplier.instagram && (
        <Button
          size="small"
          href={instagram}
          target="_blank"
          rel="noopener noreferrer"
        >
          Instagram
        </Button>
      )}
      {supplier.pixKey && (
        <Button
          size="small"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(supplier.pixKey);
              onNotice("Chave Pix copiada.");
            } catch {
              onNotice(
                "Não foi possível copiar. Selecione a chave Pix nos detalhes do fornecedor.",
                true,
              );
            }
          }}
        >
          Copiar chave Pix
        </Button>
      )}
    </Stack>
  );
}

export default function Registries({
  kind,
}: {
  kind: "suppliers" | "categories";
}) {
  const suppliers = kind === "suppliers";
  const route = suppliers ? "/fornecedores" : "/categorias";
  const query = useData<(Supplier | Category)[]>(route);
  const [editor, setEditor] = useState<
    Supplier | Category | null | undefined
  >();
  const [deleting, setDeleting] = useState<Supplier | Category | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(
    null,
  );
  const remove = useCommand<unknown, string>(
    (id) => `${route}/${id}`,
    "DELETE",
  );
  const showNotice = (text: string, error = false) =>
    setNotice({ text, error });
  const add = (
    <Button
      variant="contained"
      startIcon={<AddRounded />}
      onClick={() => setEditor(null)}
    >
      Adicionar {suppliers ? "fornecedor" : "categoria"}
    </Button>
  );
  return (
    <>
      <PageTitle
        title={suppliers ? "Fornecedores" : "Categorias"}
        description={
          suppliers
            ? "Contatos e documentos começam com uma boa organização."
            : "Uma forma simples de reunir os detalhes da festa."
        }
        action={add}
      />
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <Failure error={query.error} />
      ) : (
        <Paper
          variant="outlined"
          className="panel"
          sx={{ p: { xs: 2, sm: 3 } }}
        >
          {!query.data.length ? (
            <Empty
              title={
                suppliers
                  ? "Seus contatos ficam aqui"
                  : "Cada detalhe no seu lugar"
              }
              text={
                suppliers
                  ? "Adicione o primeiro fornecedor. Você também pode fazer isso ao cadastrar um serviço ou produto."
                  : "Adicione categorias para organizar e filtrar suas contratações."
              }
              action={add}
            />
          ) : (
            <Stack divider={<Divider />}>
              {query.data.map((registry) => (
                <Stack
                  key={registry.id}
                  direction={{ xs: "column", md: "row" }}
                  sx={{
                    py: 2.5,
                    gap: 2,
                    justifyContent: "space-between",
                    alignItems: { xs: "stretch", md: "flex-start" },
                  }}
                >
                  <Box sx={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>
                    <Typography variant="h3">{registry.name}</Typography>
                    {suppliers && (
                      <>
                        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                          {(registry as Supplier).contactName ||
                            "Sem pessoa de contato informada"}
                          {(registry as Supplier).phone &&
                            ` · ${(registry as Supplier).phone}`}
                        </Typography>
                        <SupplierContacts
                          supplier={registry as Supplier}
                          onNotice={showNotice}
                        />
                        {Object.entries({
                          "CPF / CNPJ": (registry as Supplier).taxId,
                          Endereço: (registry as Supplier).address,
                          "Chave Pix": (registry as Supplier).pixKey,
                          Observações: (registry as Supplier).notes,
                        })
                          .filter(([, value]) => value)
                          .map(([label, value]) => (
                            <Typography
                              key={label}
                              variant="body2"
                              color="text.secondary"
                              sx={{ mt: 0.5 }}
                            >
                              <Box component="span" sx={{ fontWeight: 600 }}>
                                {label}:{" "}
                              </Box>
                              {value}
                            </Typography>
                          ))}
                      </>
                    )}
                  </Box>
                  <Stack
                    direction="row"
                    sx={{ flexWrap: "wrap", gap: 0.5, alignItems: "center" }}
                  >
                    <Button
                      component={Link}
                      to={`/itens?${suppliers ? "supplierId" : "categoryId"}=${encodeURIComponent(registry.id)}`}
                    >
                      Ver itens
                    </Button>
                    <Button onClick={() => setEditor(registry)}>Editar</Button>
                    <Button
                      color="error"
                      onClick={() => {
                        remove.reset();
                        setDeleting(registry);
                      }}
                    >
                      Excluir
                    </Button>
                  </Stack>
                </Stack>
              ))}
            </Stack>
          )}
        </Paper>
      )}
      {editor !== undefined && (
        <RegistryEditor
          key={`${kind}:${editor?.id ?? "new"}`}
          kind={kind}
          initial={editor}
          onClose={() => setEditor(undefined)}
          onSaved={() => {
            setEditor(undefined);
            showNotice(suppliers ? "Fornecedor salvo." : "Categoria salva.");
          }}
        />
      )}
      <Dialog
        open={!!deleting}
        onClose={remove.isPending ? undefined : () => setDeleting(null)}
        aria-labelledby="registry-delete-title"
      >
        <DialogTitle id="registry-delete-title">
          Excluir {suppliers ? "fornecedor" : "categoria"}?
        </DialogTitle>
        <DialogContent>
          <Typography>
            “{deleting?.name}” será excluído. Os serviços, produtos e seus
            históricos serão preservados e ficarão sem este vínculo.
          </Typography>
          <Failure error={remove.error} />
        </DialogContent>
        <DialogActions>
          <Button disabled={remove.isPending} onClick={() => setDeleting(null)}>
            Manter cadastro
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={remove.isPending}
            onClick={async () => {
              if (deleting) {
                try {
                  await remove.mutateAsync(deleting.id);
                  setDeleting(null);
                  showNotice("Cadastro excluído. Os itens foram preservados.");
                } catch {
                  /* Mutation error is shown in the dialog. */
                }
              }
            }}
          >
            {remove.isPending ? "Excluindo…" : "Confirmar exclusão"}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={!!notice}
        autoHideDuration={6000}
        onClose={() => setNotice(null)}
      >
        <Alert
          severity={notice?.error ? "error" : "success"}
          onClose={() => setNotice(null)}
        >
          {notice?.text}
        </Alert>
      </Snackbar>
    </>
  );
}
