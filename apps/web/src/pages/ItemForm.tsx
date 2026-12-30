import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createItem,
  itemInputSchema,
  type Category,
  type Item,
  type ItemInput,
  type Supplier,
  type SupplierInput,
} from "@meus-15/shared";
import { api, useCommand, useData } from "../lib/api";
import {
  dateLabel,
  money,
  moneyInput,
  parseMoney,
  today,
  METHOD_LABELS,
} from "../lib/format";
import { BackToItems, Failure, Loading, PageTitle } from "../components/common";
import { SupplierForm } from "./Registries";

const moneyText = z.string().transform((value, context) => {
  try {
    return parseMoney(value);
  } catch (error) {
    context.addIssue({
      code: "custom",
      message:
        error instanceof Error ? error.message : "Informe um valor válido.",
    });
    return z.NEVER;
  }
});
const formSchema = z
  .object({
    ...itemInputSchema.shape,
    unitAmount: moneyText,
    customInstallments: z
      .array(
        z.object({
          amount: moneyText,
          dueDate: itemInputSchema.shape.firstDueDate,
        }),
      )
      .max(600),
  })
  .transform((value, context) => {
    const parsed = itemInputSchema.safeParse(value);
    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        context.addIssue({
          code: "custom",
          path: issue.path,
          message: issue.message,
        });
      return z.NEVER;
    }
    return parsed.data;
  })
  .superRefine((value, context) => {
    if (value.paymentMethod === "credit" && !value.creditTreatment)
      context.addIssue({
        code: "custom",
        path: ["creditTreatment"],
        message: "Escolha como acompanhar a compra no crédito.",
      });
  });
type FormValues = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;
type ItemMetadata = Pick<
  ItemInput,
  | "type"
  | "name"
  | "description"
  | "notes"
  | "categoryId"
  | "supplierId"
  | "quantity"
  | "unitAmount"
  | "contractedOn"
  | "deliveryOn"
>;

function ItemEditor({ item }: { item?: Item }) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const categories = useData<Category[]>("/categorias");
  const suppliers = useData<Supplier[]>("/fornecedores");
  const [supplierDialog, setSupplierDialog] = useState(false);
  const command = useCommand<Item, ItemInput | ItemMetadata>(
    item ? `/itens/${item.id}` : "/itens",
    item ? "PATCH" : "POST",
  );
  const createSupplier = useCommand<Supplier, SupplierInput>("/fornecedores");
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: item?.type ?? "service",
      name: item?.name ?? "",
      description: item?.description ?? "",
      notes: item?.notes ?? "",
      categoryId: item?.categoryId ?? null,
      supplierId: item?.supplierId ?? null,
      quantity: item?.quantity ?? 1,
      unitAmount: moneyInput(item?.unitAmount ?? 0),
      contractedOn: item?.contractedOn ?? null,
      deliveryOn: item?.deliveryOn ?? null,
      mode: "unscheduled",
      installmentCount: 1,
      firstDueDate: null,
      periodicity: "monthly",
      customInstallments: [],
      payImmediately: false,
      creditTreatment: null,
      paymentDate: today(),
      paymentMethod: null,
    },
  });
  const installments = useFieldArray({ control, name: "customInstallments" });
  const watched = useWatch({ control });
  let total = 0;
  try {
    total = createItem({
      type: "service",
      name: "Prévia",
      quantity: watched.quantity,
      unitAmount: parseMoney(watched.unitAmount ?? ""),
      mode: "unscheduled",
    }).originalAmount;
  } catch {
    /* Field validation explains incomplete amounts. */
  }
  let preview: Item | undefined;
  let previewError = "";
  const parsed = formSchema.safeParse({
    ...watched,
    name: watched.name?.trim() || "Prévia",
  });
  if (!item && parsed.success) {
    try {
      preview = createItem(parsed.data);
    } catch (error) {
      previewError =
        error instanceof Error ? error.message : "Confira a programação.";
    }
  }
  const dateField = (
    name: "contractedOn" | "deliveryOn" | "firstDueDate" | "paymentDate",
    label: string,
    required = false,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          ref={undefined}
          inputRef={field.ref}
          value={field.value ?? ""}
          onChange={(event) => field.onChange(event.target.value || null)}
          type="date"
          label={label}
          required={required}
          fullWidth
          slotProps={{ inputLabel: { shrink: true } }}
          error={!!fieldState.error}
          helperText={fieldState.error?.message}
        />
      )}
    />
  );
  const submit = async (values: FormOutput) => {
    if (!item) {
      try {
        createItem(values);
      } catch (error) {
        setError("root", {
          message:
            error instanceof Error ? error.message : "Confira a programação.",
        });
        return;
      }
    }
    let payload: ItemInput | ItemMetadata;
    if (item) {
      const {
        type,
        name,
        description,
        notes,
        categoryId,
        supplierId,
        quantity,
        unitAmount,
        contractedOn,
        deliveryOn,
      } = values;
      payload = {
        type,
        name,
        description,
        notes,
        categoryId,
        supplierId,
        quantity,
        unitAmount,
        contractedOn,
        deliveryOn,
      };
    } else payload = values;
    try {
      const saved = await command.mutateAsync(payload);
      navigate(`/itens/${saved.id}`);
    } catch {
      /* Mutation error is shown below. */
    }
  };
  const choicesError = categories.error ?? suppliers.error;
  return (
    <>
      <BackToItems />
      <PageTitle
        title={item ? "Editar item" : "Um novo detalhe da festa"}
        description={
          item
            ? "Atualize os dados da contratação. O histórico financeiro permanece preservado."
            : "Registre o que foi contratado e organize os próximos passos."
        }
      />
      <Failure error={choicesError} />
      <Box component="form" noValidate onSubmit={handleSubmit(submit)}>
        <Stack sx={{ gap: 3 }}>
          <Paper
            variant="outlined"
            className="panel"
            sx={{ p: { xs: 2, sm: 3 } }}
          >
            <Typography variant="h2" sx={{ mb: 3 }}>
              A contratação
            </Typography>
            <Box className="form-grid">
              <Controller
                name="type"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    ref={undefined}
                    inputRef={field.ref}
                    select
                    label="Tipo"
                    required
                    fullWidth
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  >
                    <MenuItem value="service">Serviço</MenuItem>
                    <MenuItem value="product">Produto</MenuItem>
                  </TextField>
                )}
              />
              <Controller
                name="name"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    ref={undefined}
                    inputRef={field.ref}
                    label="Nome do serviço ou produto"
                    required
                    fullWidth
                    autoFocus
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                name="categoryId"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    ref={undefined}
                    inputRef={field.ref}
                    value={field.value ?? ""}
                    onChange={(event) =>
                      field.onChange(event.target.value || null)
                    }
                    select
                    label="Categoria"
                    fullWidth
                    disabled={categories.isPending || categories.isError}
                    error={!!fieldState.error}
                    helperText={
                      fieldState.error?.message ??
                      (categories.isPending
                        ? "Carregando categorias…"
                        : "Opcional")
                    }
                  >
                    <MenuItem value="">Sem categoria</MenuItem>
                    {categories.data?.map((category) => (
                      <MenuItem key={category.id} value={category.id}>
                        {category.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Box>
                <Controller
                  name="supplierId"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      ref={undefined}
                      inputRef={field.ref}
                      value={field.value ?? ""}
                      onChange={(event) =>
                        field.onChange(event.target.value || null)
                      }
                      select
                      label="Fornecedor"
                      fullWidth
                      disabled={suppliers.isPending || suppliers.isError}
                      error={!!fieldState.error}
                      helperText={
                        fieldState.error?.message ??
                        (suppliers.isPending
                          ? "Carregando fornecedores…"
                          : "Opcional")
                      }
                    >
                      <MenuItem value="">Sem fornecedor</MenuItem>
                      {suppliers.data?.map((supplier) => (
                        <MenuItem key={supplier.id} value={supplier.id}>
                          {supplier.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
                <Button
                  size="small"
                  startIcon={<AddRounded />}
                  onClick={() => {
                    createSupplier.reset();
                    setSupplierDialog(true);
                  }}
                >
                  Cadastrar fornecedor agora
                </Button>
              </Box>
              <Controller
                name="description"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    ref={undefined}
                    inputRef={field.ref}
                    value={field.value ?? ""}
                    label="Descrição"
                    multiline
                    minRows={3}
                    fullWidth
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                name="notes"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    ref={undefined}
                    inputRef={field.ref}
                    value={field.value ?? ""}
                    label="Observações"
                    multiline
                    minRows={3}
                    fullWidth
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
              {dateField("contractedOn", "Data da contratação ou compra")}
              {dateField("deliveryOn", "Data prevista de execução ou entrega")}
            </Box>
          </Paper>
          <Paper
            variant="outlined"
            className="panel"
            sx={{ p: { xs: 2, sm: 3 } }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              sx={{ justifyContent: "space-between", gap: 2, mb: 3 }}
            >
              <Typography variant="h2">Valores e pagamento</Typography>
              <Box>
                <Typography variant="body2" color="text.secondary">
                  Valor original contratado
                </Typography>
                <Typography
                  variant="h3"
                  sx={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {money(item?.originalAmount ?? total)}
                </Typography>
              </Box>
            </Stack>
            <Box className="form-grid">
              <Controller
                name="quantity"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    ref={undefined}
                    inputRef={field.ref}
                    value={Number.isFinite(field.value) ? field.value : ""}
                    onChange={(event) =>
                      field.onChange(
                        (event.target as HTMLInputElement).valueAsNumber,
                      )
                    }
                    type="number"
                    label="Quantidade"
                    required
                    fullWidth
                    disabled={!!item}
                    slotProps={{ htmlInput: { min: 0.001, step: "any" } }}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                name="unitAmount"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    ref={undefined}
                    inputRef={field.ref}
                    label="Valor unitário (R$)"
                    required
                    fullWidth
                    disabled={!!item}
                    slotProps={{ htmlInput: { inputMode: "decimal" } }}
                    error={!!fieldState.error}
                    helperText={
                      fieldState.error?.message ??
                      "Em reais, por exemplo: 1.200,00"
                    }
                  />
                )}
              />
            </Box>
            {item ? (
              <Alert severity="info" sx={{ mt: 3 }}>
                O valor original é preservado. Altere parcelas e registre
                ajustes nos{" "}
                <Link to={`/itens/${item.id}`}>detalhes do item</Link>.
              </Alert>
            ) : (
              <>
                <Divider sx={{ my: 3 }} />
                <Box className="form-grid">
                  <Controller
                    name="mode"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        ref={undefined}
                        inputRef={field.ref}
                        label="Modalidade de pagamento"
                        select
                        fullWidth
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                        onChange={(event) => {
                          field.onChange(event.target.value);
                          setValue("payImmediately", false);
                          if (event.target.value !== "automatic")
                            setValue("installmentCount", 1);
                          if (event.target.value !== "custom")
                            installments.replace([]);
                          else if (!installments.fields.length)
                            installments.append({
                              amount: moneyInput(total),
                              dueDate: null,
                            });
                        }}
                      >
                        <MenuItem value="unscheduled">
                          Sem programação definida
                        </MenuItem>
                        <MenuItem value="cash">À vista</MenuItem>
                        <MenuItem value="automatic">
                          Parcelamento automático
                        </MenuItem>
                        <MenuItem value="custom">
                          Parcelamento personalizado
                        </MenuItem>
                      </TextField>
                    )}
                  />
                  <Controller
                    name="paymentMethod"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        ref={undefined}
                        inputRef={field.ref}
                        value={field.value ?? ""}
                        label="Forma de pagamento"
                        select
                        fullWidth
                        onChange={(event) => {
                          field.onChange(event.target.value || null);
                          setValue("creditTreatment", null);
                          setValue("payImmediately", false);
                        }}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message ?? "Opcional"}
                      >
                        <MenuItem value="">Não informada</MenuItem>
                        {Object.entries(METHOD_LABELS).map(([value, label]) => (
                          <MenuItem key={value} value={value}>
                            {label}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  />
                  {watched.mode === "cash" &&
                    dateField("firstDueDate", "Vencimento (opcional)")}
                  {watched.mode === "automatic" && (
                    <>
                      <Controller
                        name="installmentCount"
                        control={control}
                        render={({ field, fieldState }) => (
                          <TextField
                            {...field}
                            ref={undefined}
                            inputRef={field.ref}
                            onChange={(event) =>
                              field.onChange(Number(event.target.value))
                            }
                            label="Quantidade de parcelas"
                            type="number"
                            required
                            fullWidth
                            slotProps={{
                              htmlInput: { min: 1, max: 600, step: 1 },
                            }}
                            error={!!fieldState.error}
                            helperText={fieldState.error?.message}
                          />
                        )}
                      />
                      {dateField("firstDueDate", "Primeiro vencimento", true)}
                      <Controller
                        name="periodicity"
                        control={control}
                        render={({ field, fieldState }) => (
                          <TextField
                            {...field}
                            ref={undefined}
                            inputRef={field.ref}
                            label="Periodicidade"
                            select
                            fullWidth
                            error={!!fieldState.error}
                            helperText={fieldState.error?.message}
                          >
                            <MenuItem value="weekly">Semanal</MenuItem>
                            <MenuItem value="fortnightly">Quinzenal</MenuItem>
                            <MenuItem value="monthly">Mensal</MenuItem>
                          </TextField>
                        )}
                      />
                    </>
                  )}
                  {watched.paymentMethod === "credit" && (
                    <Controller
                      name="creditTreatment"
                      control={control}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          ref={undefined}
                          inputRef={field.ref}
                          value={field.value ?? ""}
                          label="Como contabilizar o cartão de crédito"
                          select
                          required
                          fullWidth
                          onChange={(event) => {
                            field.onChange(event.target.value || null);
                            setValue("payImmediately", false);
                          }}
                          error={!!fieldState.error}
                          helperText={
                            fieldState.error?.message ??
                            "Escolha um único tratamento para esta compra."
                          }
                        >
                          <MenuItem value="">Escolha o tratamento</MenuItem>
                          <MenuItem value="full">
                            Valor integral pago na compra
                          </MenuItem>
                          <MenuItem value="installments">
                            Somente as parcelas quitadas
                          </MenuItem>
                        </TextField>
                      )}
                    />
                  )}
                </Box>
                {watched.mode === "custom" && (
                  <Box sx={{ mt: 3 }}>
                    <Typography variant="h3" sx={{ mb: 1 }}>
                      Suas parcelas
                    </Typography>
                    <Typography color="text.secondary" sx={{ mb: 2 }}>
                      Inclua a entrada e distribua o valor contratado. As datas
                      podem ficar em aberto.
                    </Typography>
                    <Stack sx={{ gap: 2 }}>
                      {installments.fields.map((part, index) => (
                        <Stack
                          key={part.id}
                          direction={{ xs: "column", sm: "row" }}
                          sx={{
                            gap: 1.5,
                            alignItems: { xs: "stretch", sm: "flex-start" },
                          }}
                        >
                          <Controller
                            name={`customInstallments.${index}.amount`}
                            control={control}
                            render={({ field, fieldState }) => (
                              <TextField
                                {...field}
                                ref={undefined}
                                inputRef={field.ref}
                                label={`Valor da parcela ${index + 1} (R$)`}
                                fullWidth
                                required
                                slotProps={{
                                  htmlInput: { inputMode: "decimal" },
                                }}
                                error={!!fieldState.error}
                                helperText={fieldState.error?.message}
                              />
                            )}
                          />
                          <Box sx={{ width: "100%" }}>
                            <Controller
                              name={`customInstallments.${index}.dueDate`}
                              control={control}
                              render={({ field, fieldState }) => (
                                <TextField
                                  {...field}
                                  ref={undefined}
                                  inputRef={field.ref}
                                  value={field.value ?? ""}
                                  onChange={(event) =>
                                    field.onChange(event.target.value || null)
                                  }
                                  label={`Vencimento da parcela ${index + 1}`}
                                  type="date"
                                  fullWidth
                                  slotProps={{ inputLabel: { shrink: true } }}
                                  error={!!fieldState.error}
                                  helperText={fieldState.error?.message}
                                />
                              )}
                            />
                            <Button
                              size="small"
                              onClick={() =>
                                setValue(
                                  `customInstallments.${index}.dueDate`,
                                  null,
                                )
                              }
                            >
                              Remover vencimento
                            </Button>
                          </Box>
                          <Button
                            color="error"
                            sx={{ flexShrink: 0 }}
                            disabled={installments.fields.length === 1}
                            aria-label={`Excluir parcela ${index + 1}`}
                            onClick={() => installments.remove(index)}
                          >
                            Excluir parcela
                          </Button>
                        </Stack>
                      ))}
                    </Stack>
                    <Button
                      startIcon={<AddRounded />}
                      sx={{ mt: 2 }}
                      disabled={installments.fields.length >= 600}
                      onClick={() =>
                        installments.append({ amount: "0,00", dueDate: null })
                      }
                    >
                      Adicionar parcela
                    </Button>
                    {errors.customInstallments?.root?.message && (
                      <Alert severity="error">
                        {errors.customInstallments.root.message}
                      </Alert>
                    )}
                  </Box>
                )}
                {watched.mode === "unscheduled" && (
                  <Typography color="text.secondary" sx={{ mt: 2 }}>
                    O saldo ficará sem vencimento. Você poderá registrar
                    pagamentos parciais e organizar as parcelas depois.
                  </Typography>
                )}
                {watched.mode === "cash" && !watched.creditTreatment && (
                  <Controller
                    name="payImmediately"
                    control={control}
                    render={({ field }) => (
                      <FormControlLabel
                        sx={{ mt: 2 }}
                        control={
                          <Checkbox
                            checked={!!field.value}
                            onChange={(event) =>
                              field.onChange(event.target.checked)
                            }
                          />
                        }
                        label="Registrar o pagamento agora"
                      />
                    )}
                  />
                )}
                {(watched.payImmediately ||
                  watched.creditTreatment === "full") && (
                  <Box sx={{ mt: 2, maxWidth: 360 }}>
                    {dateField(
                      "paymentDate",
                      "Data do pagamento realizado",
                      true,
                    )}
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 1 }}
                    >
                      Será registrado um único pagamento de {money(total)}.
                    </Typography>
                  </Box>
                )}
                {previewError && (
                  <Alert severity="warning" sx={{ mt: 3 }}>
                    {previewError}
                  </Alert>
                )}
                {preview && (
                  <Box sx={{ mt: 3 }}>
                    <Typography variant="h3" sx={{ mb: 1 }}>
                      Confira a programação
                    </Typography>
                    <Box sx={{ overflowX: "auto" }}>
                      <Table size="small" aria-label="Prévia das parcelas">
                        <TableHead>
                          <TableRow>
                            <TableCell>Parcela</TableCell>
                            <TableCell>Vencimento</TableCell>
                            <TableCell align="right">Valor previsto</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {preview.installments.map((part, index) => (
                            <TableRow key={index}>
                              <TableCell>{index + 1}</TableCell>
                              <TableCell>{dateLabel(part.dueDate)}</TableCell>
                              <TableCell align="right">
                                {money(part.amount)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>
                )}
              </>
            )}
          </Paper>
          <Failure error={command.error} />
          {errors.root?.message && (
            <Alert severity="error">{errors.root.message}</Alert>
          )}
          <Stack
            direction={{ xs: "column-reverse", sm: "row" }}
            sx={{ gap: 1.5, justifyContent: "flex-end" }}
          >
            <Button
              component={Link}
              to={item ? `/itens/${item.id}` : "/itens"}
              disabled={command.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={
                command.isPending ||
                categories.isPending ||
                suppliers.isPending ||
                !!choicesError
              }
            >
              {command.isPending
                ? "Salvando…"
                : item
                  ? "Salvar alterações"
                  : "Salvar item"}
            </Button>
          </Stack>
        </Stack>
      </Box>
      <Dialog
        open={supplierDialog}
        onClose={
          createSupplier.isPending ? undefined : () => setSupplierDialog(false)
        }
        maxWidth="sm"
        fullWidth
        aria-labelledby="quick-supplier-title"
      >
        <DialogTitle id="quick-supplier-title">
          Cadastrar fornecedor
        </DialogTitle>
        <DialogContent>
          {supplierDialog && (
            <SupplierForm
              pending={createSupplier.isPending}
              error={createSupplier.error}
              onCancel={() => setSupplierDialog(false)}
              onSave={async (values) => {
                const saved = await createSupplier.mutateAsync(values);
                cache.setQueryData<Supplier[]>(["/fornecedores"], (rows) => [
                  ...(rows ?? []).filter((row) => row.id !== saved.id),
                  saved,
                ]);
                setValue("supplierId", saved.id, { shouldDirty: true });
                setSupplierDialog(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function ItemForm() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery<Item>({
    queryKey: [`/itens/${id}`],
    queryFn: () => api<Item>(`/itens/${id}`),
    enabled: !!id,
  });
  if (id && query.isPending) return <Loading />;
  if (id && query.isError)
    return (
      <>
        <BackToItems />
        <Failure error={query.error} />
      </>
    );
  return <ItemEditor key={id ?? "new"} item={query.data} />;
}
