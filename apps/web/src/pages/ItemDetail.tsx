import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import {
  applyAdjustment,
  installmentBalance,
  installmentStatus,
  PAYMENT_METHODS,
  previewAdjustment,
  recordPayment,
  setSchedule,
  suggestAllocation,
  summarizeItem,
  type AdjustmentInput,
  type Category,
  type Installment,
  type Item,
  type Payment,
  type PaymentInput,
  type Supplier,
} from "@meus-15/shared";
import { useCommand, useData, type Preferences } from "../lib/api";
import {
  dateLabel,
  METHOD_LABELS,
  money,
  moneyInput,
  parseMoney,
  today,
} from "../lib/format";
import {
  BackToItems,
  Empty,
  Failure,
  Loading,
  PageTitle,
  StatusChip,
} from "../components/common";
import { Attachments } from "../components/Attachments";
const dateProps = {
  slotProps: {
    inputLabel: {
      shrink: true,
    },
  },
} as const;
function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Não foi possível concluir. Tente novamente.";
}
function readAmount(value: string) {
  try {
    return parseMoney(value);
  } catch {
    return 0;
  }
}
type DialogName =
  "payment" | "schedule" | "adjustment" | "cancel" | "refund" | null;
export default function ItemDetail() {
  const { id = "" } = useParams();
  const query = useData<Item>(`/itens/${id}`);
  const suppliers = useData<Supplier[]>("/fornecedores");
  const categories = useData<Category[]>("/categorias");
  const preferences = useData<Preferences>("/preferencias");
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState<DialogName>(null);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState<Payment | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<Error | null>(null);
  const removeDue = useCommand<Item, string>(
    (partId) => `/itens/${id}/parcelas/${partId}/vencimento`,
    "DELETE",
  );
  const deletePayment = useCommand<Item, string>(
    (paymentId) => `/pagamentos/${paymentId}`,
    "DELETE",
  );
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <>
        <BackToItems />
        <Failure error={query.error} />
      </>
    );
  const item = query.data;
  const totals = summarizeItem(item);
  const active = item.status === "active";
  const supplier = suppliers.data?.find((row) => row.id === item.supplierId);
  const phoneDigits = supplier?.phone.replace(/\D/g, "") ?? "";
  const whatsappPhone =
    phoneDigits.length === 10 || phoneDigits.length === 11
      ? `55${phoneDigits}`
      : phoneDigits;
  const category = categories.data?.find((row) => row.id === item.categoryId);
  const success = (text: string) => {
    setError(null);
    setFeedback(text);
  };
  async function clearDue(partId: string) {
    try {
      await removeDue.mutateAsync(partId);
      success("Vencimento removido. Valores e pagamentos foram preservados.");
    } catch (error) {
      setError(error as Error);
    }
  }
  async function discardPayment() {
    if (!deleting) return;
    try {
      await deletePayment.mutateAsync(deleting.id);
      setDeleting(null);
      success(
        "Pagamento excluído dos cálculos. Histórico e comprovantes preservados.",
      );
    } catch (error) {
      setError(error as Error);
    }
  }
  return (
    <>
      <BackToItems />
      <PageTitle
        title={item.name}
        description={`${item.type === "service" ? "Serviço" : "Produto"} · ${category?.name ?? "Sem categoria"}${!active ? " · Cancelado" : ""}`}
        action={
          <Stack
            direction="row"
            sx={{
              gap: 1,
              flexWrap: "wrap",
            }}
          >
            <Button
              component={Link}
              to={`/itens/${item.id}/editar`}
              variant="outlined"
            >
              Editar dados
            </Button>
            {active && (
              <Button
                variant="contained"
                onClick={() => {
                  setEditing(null);
                  setDialog("payment");
                }}
              >
                Registrar pagamento
              </Button>
            )}
          </Stack>
        }
      />
      {feedback && (
        <Alert
          severity="success"
          onClose={() => setFeedback("")}
          sx={{
            mb: 2,
          }}
        >
          {feedback}
        </Alert>
      )}
      <Failure error={error} />
      <Paper
        variant="outlined"
        sx={{
          p: {
            xs: 2,
            sm: 3,
          },
          mb: 3,
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr 1fr",
              md: "repeat(4,1fr)",
            },
            gap: 3,
          }}
        >
          {[
            ["Original", totals.original],
            ["Contratado final", totals.final],
            ["Pago", totals.paid],
            [
              active ? "Saldo a pagar" : "Prejuízo",
              active ? totals.balance : totals.loss,
            ],
          ].map(([label, value]) => (
            <Box key={label}>
              <Typography variant="body2" color="text.secondary">
                {label}
              </Typography>
              <Typography
                variant="h3"
                sx={{
                  mt: 0.5,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {money(Number(value))}
              </Typography>
            </Box>
          ))}
        </Box>
        {active ? (
          <>
            <LinearProgress
              aria-label="Percentual pago"
              variant="determinate"
              value={
                totals.final
                  ? Math.min(100, (totals.paid / totals.final) * 100)
                  : 0
              }
              sx={{
                mt: 3,
                height: 7,
                borderRadius: 2,
              }}
            />
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                mt: 1,
              }}
            >
              {totals.final
                ? Math.round((totals.paid / totals.final) * 100)
                : 0}
              % pago · {item.quantity.toLocaleString("pt-BR")} ×{" "}
              {money(item.unitAmount)}
            </Typography>
          </>
        ) : (
          <Alert
            severity="info"
            sx={{
              mt: 3,
            }}
          >
            Cancelado em {dateLabel(item.cancellation?.date ?? null)}.{" "}
            {item.cancellation?.reason} · Devolvido: {money(totals.refunded)}.
            Não há dívida ou avisos ativos.
          </Alert>
        )}
      </Paper>
      <Paper
        variant="outlined"
        sx={{
          p: {
            xs: 2,
            sm: 3,
          },
          mb: 3,
        }}
      >
        <Stack spacing={2}>
          <Box>
            <Typography variant="h3">
              {supplier?.name ?? "Sem fornecedor vinculado"}
            </Typography>
            {supplier?.contactName && (
              <Typography color="text.secondary">
                Contato: {supplier.contactName}
              </Typography>
            )}
          </Box>
          {supplier && (
            <>
              <Stack
                direction="row"
                sx={{
                  gap: 1,
                  flexWrap: "wrap",
                }}
              >
                {supplier.phone && (
                  <>
                    <Button
                      component="a"
                      href={`tel:${supplier.phone.replace(/[^+\d]/g, "")}`}
                    >
                      Ligar: {supplier.phone}
                    </Button>
                    <Button
                      component="a"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://wa.me/${whatsappPhone}`}
                    >
                      WhatsApp
                    </Button>
                  </>
                )}
                {supplier.email && (
                  <Button component="a" href={`mailto:${supplier.email}`}>
                    {supplier.email}
                  </Button>
                )}
                {supplier.instagram && (
                  <Button
                    component="a"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={
                      supplier.instagram.startsWith("https://")
                        ? supplier.instagram
                        : `https://instagram.com/${supplier.instagram.replace(/^@/, "")}`
                    }
                  >
                    Instagram
                  </Button>
                )}
                {supplier.pixKey && (
                  <Button
                    onClick={() =>
                      void navigator.clipboard
                        .writeText(supplier.pixKey)
                        .then(() => success("Chave Pix copiada."))
                        .catch(() =>
                          setError(
                            new Error(
                              "Não foi possível copiar. Selecione a chave Pix exibida abaixo.",
                            ),
                          ),
                        )
                    }
                  >
                    Copiar chave Pix
                  </Button>
                )}
              </Stack>
              {supplier.pixKey && (
                <Typography
                  sx={{
                    overflowWrap: "anywhere",
                  }}
                >
                  Pix: {supplier.pixKey}
                </Typography>
              )}
              {supplier.address && (
                <Typography>Endereço: {supplier.address}</Typography>
              )}
              {supplier.notes && (
                <Typography color="text.secondary">{supplier.notes}</Typography>
              )}
            </>
          )}
          {(suppliers.isError || categories.isError) && (
            <Alert severity="warning">
              Não foi possível consultar todos os dados de contato e categoria.
              Recarregue a página para tentar novamente.
            </Alert>
          )}
          {(item.contractedOn || item.deliveryOn) && (
            <Stack
              direction={{
                xs: "column",
                sm: "row",
              }}
              sx={{
                gap: 3,
              }}
            >
              {item.contractedOn && (
                <Typography>
                  Contratação: {dateLabel(item.contractedOn)}
                </Typography>
              )}
              {item.deliveryOn && (
                <Typography>
                  Execução ou entrega: {dateLabel(item.deliveryOn)}
                </Typography>
              )}
            </Stack>
          )}
          {item.description && (
            <Box>
              <Typography
                sx={{
                  fontWeight: 600,
                }}
              >
                Descrição
              </Typography>
              <Typography
                sx={{
                  whiteSpace: "pre-wrap",
                }}
              >
                {item.description}
              </Typography>
            </Box>
          )}
          {item.notes && (
            <Box>
              <Typography
                sx={{
                  fontWeight: 600,
                }}
              >
                Observações
              </Typography>
              <Typography
                sx={{
                  whiteSpace: "pre-wrap",
                }}
              >
                {item.notes}
              </Typography>
            </Box>
          )}
        </Stack>
      </Paper>
      <Tabs
        value={tab}
        onChange={(_, value: number) => setTab(value)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Seções do item"
        sx={{
          borderBottom: 1,
          borderColor: "divider",
          mb: 3,
        }}
      >
        {["Parcelas", "Pagamentos e histórico", "Ajustes", "Documentos"].map(
          (label, index) => (
            <Tab
              key={label}
              label={label}
              id={`item-tab-${index}`}
              aria-controls={`item-panel-${index}`}
            />
          ),
        )}
      </Tabs>
      <Box
        role="tabpanel"
        id={`item-panel-${tab}`}
        aria-labelledby={`item-tab-${tab}`}
      >
        {tab === 0 && (
          <Stack spacing={2}>
            <Stack
              direction={{
                xs: "column",
                sm: "row",
              }}
              sx={{
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Typography variant="h2">Parcelas</Typography>
              {active && (
                <Button
                  variant="outlined"
                  onClick={() => setDialog("schedule")}
                >
                  Organizar parcelas
                </Button>
              )}
            </Stack>
            <Typography color="text.secondary">
              Remover o vencimento mantém a parcela, o saldo e todos os
              pagamentos.
            </Typography>
            <Stack divider={<Divider />}>
              {item.installments.map((part) => {
                const balance = installmentBalance(item, part.id);
                const paid = item.payments
                  .filter((payment) => !payment.deletedAt)
                  .flatMap((payment) => payment.allocations)
                  .filter((allocation) => allocation.installmentId === part.id)
                  .reduce((sum, allocation) => sum + allocation.amount, 0);
                return (
                  <Stack
                    key={part.id}
                    direction={{
                      xs: "column",
                      md: "row",
                    }}
                    sx={{
                      gap: 2,
                      py: 2.5,
                      justifyContent: "space-between",
                      alignItems: {
                        md: "center",
                      },
                    }}
                  >
                    <Box>
                      <Typography
                        sx={{
                          fontWeight: 600,
                        }}
                      >
                        Parcela {part.order} · {dateLabel(part.dueDate)}
                      </Typography>
                      <Box
                        sx={{
                          mt: 1,
                        }}
                      >
                        <StatusChip
                          status={installmentStatus(
                            item,
                            part.id,
                            today(),
                            preferences.data?.noticeDays ?? 7,
                          )}
                        />
                      </Box>
                    </Box>
                    <Box>
                      <Typography>Previsto: {money(part.amount)}</Typography>
                      <Typography color="text.secondary">
                        Pago: {money(paid)} · Saldo: {money(balance)}
                      </Typography>
                    </Box>
                    {part.dueDate && active && (
                      <Button
                        onClick={() => void clearDue(part.id)}
                        disabled={removeDue.isPending}
                      >
                        Remover vencimento
                      </Button>
                    )}
                  </Stack>
                );
              })}
            </Stack>
          </Stack>
        )}
        {tab === 1 && (
          <Stack spacing={3}>
            <Typography variant="h2">Pagamentos e histórico</Typography>
            <Typography color="text.secondary">
              Uma transação aparece uma única vez, mesmo quando distribuída
              entre várias parcelas.
            </Typography>
            {item.payments.length === 0 ? (
              <Empty
                title="Nenhum pagamento registrado"
                text="Registre somente pagamentos já realizados fora do aplicativo."
              />
            ) : (
              <Stack divider={<Divider />}>
                {item.payments.map((payment) => (
                  <Box
                    key={payment.id}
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
                        justifyContent: "space-between",
                        gap: 2,
                      }}
                    >
                      <Box>
                        <Typography variant="h3">
                          {money(payment.amount)}
                          {payment.deletedAt ? " · Excluído" : ""}
                        </Typography>
                        <Typography color="text.secondary">
                          {dateLabel(payment.date)} ·{" "}
                          {payment.method
                            ? METHOD_LABELS[payment.method]
                            : "Forma não informada"}
                        </Typography>
                      </Box>
                      <Stack
                        direction="row"
                        sx={{
                          flexWrap: "wrap",
                          gap: 1,
                        }}
                      >
                        <Button onClick={() => setReceipt(payment)}>
                          Comprovantes
                        </Button>
                        {active && !payment.deletedAt && (
                          <>
                            <Button
                              onClick={() => {
                                setEditing(payment);
                                setDialog("payment");
                              }}
                            >
                              Corrigir pagamento
                            </Button>
                            <Button
                              color="error"
                              onClick={() => {
                                setError(null);
                                setDeleting(payment);
                              }}
                            >
                              Excluir pagamento
                            </Button>
                          </>
                        )}
                      </Stack>
                    </Stack>
                    <Typography
                      variant="body2"
                      sx={{
                        mt: 2,
                      }}
                    >
                      Distribuição:{" "}
                      {payment.allocations
                        .map(
                          (part) =>
                            `parcela ${item.installments.find((row) => row.id === part.installmentId)?.order ?? "preservada"}: ${money(part.amount)}`,
                        )
                        .join(" · ")}
                    </Typography>
                    {payment.history.length > 0 && (
                      <Box
                        component="details"
                        sx={{
                          mt: 2,
                        }}
                      >
                        <Typography
                          component="summary"
                          sx={{
                            cursor: "pointer",
                          }}
                        >
                          Ver {payment.history.length} alteração(ões) no
                          histórico
                        </Typography>
                        <Stack
                          spacing={2}
                          sx={{
                            mt: 2,
                          }}
                        >
                          {payment.history.map((history, index) => (
                            <Box key={`${history.at}-${index}`}>
                              <Typography
                                sx={{
                                  fontWeight: 600,
                                }}
                              >
                                {history.operation === "delete"
                                  ? "Exclusão lógica"
                                  : "Correção"}{" "}
                                em{" "}
                                {new Date(history.at).toLocaleString("pt-BR")}
                              </Typography>
                              <Typography>
                                Valor anterior:{" "}
                                {money(Number(history.previous.amount))} · Data
                                anterior:{" "}
                                {dateLabel(String(history.previous.date))}
                              </Typography>
                              {Array.isArray(history.previous.allocations) && (
                                <Typography variant="body2">
                                  Distribuição anterior:{" "}
                                  {(
                                    history.previous.allocations as {
                                      installmentId: string;
                                      amount: number;
                                    }[]
                                  )
                                    .map(
                                      (part) =>
                                        `parcela ${item.installments.find((row) => row.id === part.installmentId)?.order ?? "preservada"}: ${money(part.amount)}`,
                                    )
                                    .join(" · ")}
                                </Typography>
                              )}
                            </Box>
                          ))}
                        </Stack>
                      </Box>
                    )}
                  </Box>
                ))}
              </Stack>
            )}
          </Stack>
        )}
        {tab === 2 && (
          <Stack spacing={3}>
            <Stack
              direction={{
                xs: "column",
                sm: "row",
              }}
              sx={{
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Typography variant="h2">Ajustes e cancelamento</Typography>
              {active ? (
                <Stack
                  direction="row"
                  sx={{
                    flexWrap: "wrap",
                    gap: 1,
                  }}
                >
                  <Button
                    variant="outlined"
                    onClick={() => setDialog("adjustment")}
                  >
                    Adicionar ajuste
                  </Button>
                  <Button color="error" onClick={() => setDialog("cancel")}>
                    Cancelar contratação
                  </Button>
                </Stack>
              ) : (
                <Button
                  variant="outlined"
                  onClick={() => setDialog("refund")}
                  disabled={totals.refunded >= totals.paid}
                >
                  Registrar devolução recebida
                </Button>
              )}
            </Stack>
            <Typography color="text.secondary">
              O valor original permanece {money(totals.original)}. Descontos:{" "}
              {money(totals.discounts)} · Acréscimos: {money(totals.additions)}.
            </Typography>
            {item.adjustments.length === 0 && (
              <Typography color="text.secondary">
                Nenhum ajuste registrado.
              </Typography>
            )}
            {item.adjustments.map((adjustment) => (
              <Box
                key={adjustment.id}
                sx={{
                  py: 1,
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 600,
                  }}
                >
                  {adjustment.kind === "discount" ? "Desconto" : "Acréscimo"} de{" "}
                  {money(adjustment.amount)} · {dateLabel(adjustment.date)}
                </Typography>
                <Typography>{adjustment.reason}</Typography>
              </Box>
            ))}
            {item.refunds.length > 0 && (
              <>
                <Divider />
                <Typography variant="h3">Devoluções recebidas</Typography>
                {item.refunds.map((refund) => (
                  <Box key={refund.id}>
                    <Typography
                      sx={{
                        fontWeight: 600,
                      }}
                    >
                      {money(refund.amount)} · {dateLabel(refund.date)}
                    </Typography>
                    <Typography
                      sx={{
                        mb: 2,
                      }}
                    >
                      {refund.reason}
                    </Typography>
                    <Attachments itemId={item.id} refundId={refund.id} />
                  </Box>
                ))}
              </>
            )}
          </Stack>
        )}
        {tab === 3 && <Attachments itemId={item.id} />}
      </Box>
      {dialog === "payment" && (
        <PaymentDialog
          item={item}
          payment={editing}
          onClose={() => setDialog(null)}
          onSaved={() =>
            success("Pagamento salvo. Saldos e histórico atualizados.")
          }
        />
      )}
      {dialog === "schedule" && (
        <ScheduleDialog
          item={item}
          onClose={() => setDialog(null)}
          onSaved={() =>
            success("Parcelas atualizadas. Pagamentos preservados.")
          }
        />
      )}
      {dialog === "adjustment" && (
        <AdjustmentDialog
          item={item}
          onClose={() => setDialog(null)}
          onSaved={() => success("Ajuste e redistribuição confirmados.")}
        />
      )}
      {(dialog === "cancel" || dialog === "refund") && (
        <CancellationDialog
          item={item}
          refund={dialog === "refund"}
          onClose={() => setDialog(null)}
          onSaved={() =>
            success(
              dialog === "refund"
                ? "Devolução registrada."
                : "Contratação cancelada. Histórico preservado.",
            )
          }
        />
      )}
      <Dialog
        open={!!deleting}
        onClose={() => !deletePayment.isPending && setDeleting(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Excluir este pagamento?</DialogTitle>
        <DialogContent>
          <Typography>
            {deleting && money(deleting.amount)} deixa de participar dos
            cálculos. O histórico e os comprovantes permanecem guardados.
          </Typography>
          <Failure error={error} />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeleting(null)}
            disabled={deletePayment.isPending}
          >
            Voltar
          </Button>
          <Button
            color="error"
            onClick={() => void discardPayment()}
            disabled={deletePayment.isPending}
          >
            Excluir pagamento
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!receipt}
        onClose={() => setReceipt(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Comprovantes do pagamento</DialogTitle>
        <DialogContent>
          {receipt && <Attachments itemId={item.id} paymentId={receipt.id} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReceipt(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
interface PaymentForm {
  amount: string;
  date: string;
  method: string;
  excessConfirmed: boolean;
  excessReason: string;
  allocations: {
    installmentId: string;
    amount: string;
  }[];
}
function PaymentDialog({
  item,
  payment,
  onClose,
  onSaved,
}: {
  item: Item;
  payment: Payment | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const base = useMemo(
    () =>
      payment
        ? {
            ...item,
            payments: item.payments.filter((row) => row.id !== payment.id),
          }
        : item,
    [item, payment],
  );
  const form = useForm<PaymentForm>({
    defaultValues: {
      amount: payment ? moneyInput(payment.amount) : "",
      date: payment?.date ?? today(),
      method: payment?.method ?? "",
      excessConfirmed: false,
      excessReason: "",
      allocations: [],
    },
  });
  const parts = useFieldArray({
    control: form.control,
    name: "allocations",
  });
  const command = useCommand<Item, PaymentInput>(
    payment ? `/pagamentos/${payment.id}` : `/itens/${item.id}/pagamentos`,
    payment ? "PATCH" : "POST",
  );
  const [saved, setSaved] = useState<string | null>(null);
  const amountText = form.watch("amount");
  const amount = readAmount(amountText);
  const currentParts = form.watch("allocations");
  const excess = Math.max(0, amount - summarizeItem(base).balance);
  const allocationBase = useMemo(() => {
    try {
      return excess
        ? applyAdjustment(base, {
            kind: "addition",
            amount: excess,
            date: today(),
            reason: "Prévia de pagamento excedente",
            strategy: "last",
          })
        : base;
    } catch {
      return base;
    }
  }, [base, excess]);
  useEffect(() => {
    let suggested =
      payment && amount === payment.amount ? payment.allocations : [];
    try {
      if (!suggested.length && amount > 0)
        suggested = suggestAllocation(allocationBase, amount);
    } catch {
      suggested = [];
    }
    parts.replace(
      allocationBase.installments
        .filter((part) => !part.cancelled)
        .map((part) => ({
          installmentId: part.id,
          amount: moneyInput(
            suggested.find((row) => row.installmentId === part.id)?.amount ?? 0,
          ),
        })),
    );
  }, [amount, allocationBase, payment, parts.replace]);
  const distributed = currentParts.reduce(
    (sum, row) => sum + readAmount(row.amount),
    0,
  );
  async function submit(values: PaymentForm) {
    try {
      const allocations = values.allocations
        .map((part) => ({
          installmentId: part.installmentId,
          amount: parseMoney(part.amount),
        }))
        .filter((part) => part.amount > 0);
      const input: PaymentInput = {
        amount: parseMoney(values.amount),
        date: values.date,
        method: (values.method || null) as PaymentInput["method"],
        allocations,
        excessConfirmed: values.excessConfirmed,
        excessReason: values.excessReason,
      };
      recordPayment(base, input);
      const result = await command.mutateAsync(input);
      setSaved(payment?.id ?? result.payments.at(-1)!.id);
      onSaved();
    } catch (error) {
      form.setError("root", {
        message: errorMessage(error),
      });
    }
  }
  return (
    <Dialog
      open
      onClose={() => !command.isPending && onClose()}
      fullWidth
      maxWidth="md"
    >
      <DialogTitle>
        {saved
          ? "Pagamento salvo"
          : payment
            ? "Corrigir pagamento"
            : "Registrar pagamento"}
      </DialogTitle>
      {saved ? (
        <>
          <DialogContent>
            <Alert
              severity="success"
              sx={{
                mb: 3,
              }}
            >
              Valores salvos. O comprovante é opcional; se o envio falhar,
              repita somente o arquivo.
            </Alert>
            <Attachments itemId={item.id} paymentId={saved} />
          </DialogContent>
          <DialogActions>
            <Button variant="contained" onClick={onClose}>
              Concluir
            </Button>
          </DialogActions>
        </>
      ) : (
        <Box component="form" onSubmit={form.handleSubmit(submit)}>
          <DialogContent>
            <Stack spacing={3}>
              <Typography color="text.secondary">
                Registre um pagamento já realizado. A confirmação salva uma
                única transação.
              </Typography>
              <Box className="form-grid">
                <TextField
                  autoFocus
                  required
                  label="Valor pago (R$)"
                  {...form.register("amount", {
                    required: true,
                  })}
                  slotProps={{
                    htmlInput: {
                      inputMode: "decimal",
                    },
                  }}
                />
                <TextField
                  type="date"
                  required
                  label="Data do pagamento"
                  {...dateProps}
                  {...form.register("date", {
                    required: true,
                  })}
                />
                <Controller
                  control={form.control}
                  name="method"
                  render={({ field }) => (
                    <TextField
                      select
                      label="Forma de pagamento (opcional)"
                      {...field}
                    >
                      <MenuItem value="">Não informada</MenuItem>
                      {PAYMENT_METHODS.map((method) => (
                        <MenuItem key={method} value={method}>
                          {METHOD_LABELS[method]}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Box>
              {excess > 0 && (
                <Alert severity="warning">
                  <Typography>
                    Este pagamento excede o saldo em {money(excess)}. O valor
                    será registrado como acréscimo junto do pagamento.
                  </Typography>
                  <FormControlLabel
                    control={<Checkbox {...form.register("excessConfirmed")} />}
                    label="Confirmo o acréscimo ao contrato"
                  />
                  <TextField
                    fullWidth
                    label="Justificativa do acréscimo"
                    {...form.register("excessReason")}
                    sx={{
                      mt: 1,
                    }}
                  />
                </Alert>
              )}
              <Box>
                <Typography
                  variant="h3"
                  sx={{
                    mb: 1,
                  }}
                >
                  Distribuição entre parcelas
                </Typography>
                <Typography
                  color="text.secondary"
                  sx={{
                    mb: 2,
                  }}
                >
                  Sugestão pelos vencimentos mais antigos. Você pode ajustar os
                  valores.
                </Typography>
                {parts.fields.map((field, index) => {
                  const part = allocationBase.installments.find(
                    (row) => row.id === field.installmentId,
                  )!;
                  const before = installmentBalance(allocationBase, part.id);
                  const after =
                    before - readAmount(currentParts[index]?.amount ?? "");
                  return (
                    <Box
                      key={field.id}
                      sx={{
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "1fr",
                          sm: "1fr 160px 1fr",
                        },
                        gap: 2,
                        py: 1.5,
                        alignItems: "center",
                      }}
                    >
                      <Box>
                        <Typography
                          sx={{
                            fontWeight: 600,
                          }}
                        >
                          Parcela {part.order}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {dateLabel(part.dueDate)} · Saldo {money(before)}
                        </Typography>
                      </Box>
                      <TextField
                        label={`Aplicar à parcela ${part.order} (R$)`}
                        {...form.register(`allocations.${index}.amount`)}
                        slotProps={{
                          htmlInput: {
                            inputMode: "decimal",
                          },
                        }}
                      />
                      <Typography
                        color={after < 0 ? "error.main" : "text.secondary"}
                      >
                        Saldo após: {money(after)}
                      </Typography>
                    </Box>
                  );
                })}
                <Typography
                  color={distributed !== amount ? "error.main" : "text.primary"}
                  sx={{
                    mt: 2,
                    fontWeight: 600,
                  }}
                >
                  Distribuído: {money(distributed)} de {money(amount)}
                </Typography>
              </Box>
              {form.formState.errors.root && (
                <Alert severity="error">
                  {form.formState.errors.root.message}
                </Alert>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} disabled={command.isPending}>
              Voltar
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={
                command.isPending || amount <= 0 || distributed !== amount
              }
            >
              {command.isPending
                ? "Salvando…"
                : payment
                  ? "Salvar correção"
                  : "Confirmar pagamento"}
            </Button>
          </DialogActions>
        </Box>
      )}
    </Dialog>
  );
}
interface ScheduleForm {
  installments: {
    id?: string;
    amount: string;
    dueDate: string;
  }[];
}
function ScheduleDialog({
  item,
  onClose,
  onSaved,
}: {
  item: Item;
  onClose: () => void;
  onSaved: () => void;
}) {
  const form = useForm<ScheduleForm>({
    defaultValues: {
      installments: item.installments.map((part) => ({
        id: part.id,
        amount: moneyInput(part.amount),
        dueDate: part.dueDate ?? "",
      })),
    },
  });
  const parts = useFieldArray({
    control: form.control,
    name: "installments",
    keyName: "key",
  });
  const command = useCommand<
    Item,
    {
      installments: {
        id?: string;
        amount: number;
        dueDate: string | null;
      }[];
    }
  >(`/itens/${item.id}/parcelas`, "PUT");
  const rows = form.watch("installments");
  const total = rows.reduce((sum, row) => sum + readAmount(row.amount), 0);
  async function submit(values: ScheduleForm) {
    try {
      const installments = values.installments.map((part) => ({
        ...part,
        amount: parseMoney(part.amount),
        dueDate: part.dueDate || null,
      }));
      setSchedule(item, installments);
      await command.mutateAsync({
        installments,
      });
      onSaved();
      onClose();
    } catch (error) {
      form.setError("root", {
        message: errorMessage(error),
      });
    }
  }
  return (
    <Dialog
      open
      onClose={() => !command.isPending && onClose()}
      fullWidth
      maxWidth="md"
    >
      <DialogTitle>Organizar parcelas</DialogTitle>
      <Box component="form" onSubmit={form.handleSubmit(submit)}>
        <DialogContent>
          <Typography
            color="text.secondary"
            sx={{
              mb: 3,
            }}
          >
            Mantenha os valores já pagos. Datas podem ficar em branco, sem gerar
            avisos.
          </Typography>
          <Stack spacing={2}>
            {parts.fields.map((part, index) => {
              const existing = item.installments.find(
                (row) => row.id === part.id,
              );
              const paid = existing
                ? existing.amount - installmentBalance(item, existing.id)
                : 0;
              return (
                <Box
                  key={part.key}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "1fr 1fr auto",
                    },
                    gap: 2,
                    alignItems: "start",
                  }}
                >
                  <TextField
                    label={`Valor da parcela ${index + 1} (R$)`}
                    {...form.register(`installments.${index}.amount`)}
                    helperText={
                      paid > 0 ? `Já pago: ${money(paid)}` : undefined
                    }
                    slotProps={{
                      htmlInput: {
                        inputMode: "decimal",
                      },
                    }}
                  />
                  <TextField
                    type="date"
                    label="Vencimento (opcional)"
                    {...dateProps}
                    {...form.register(`installments.${index}.dueDate`)}
                  />
                  <Button
                    color="error"
                    onClick={() => parts.remove(index)}
                    disabled={paid > 0 || parts.fields.length === 1}
                  >
                    Retirar parcela {index + 1}
                  </Button>
                </Box>
              );
            })}
          </Stack>
          <Button
            onClick={() =>
              parts.append({
                amount: "0,00",
                dueDate: "",
              })
            }
            sx={{
              mt: 2,
            }}
          >
            Adicionar parcela
          </Button>
          <Typography
            color={
              total !== summarizeItem(item).final
                ? "error.main"
                : "text.primary"
            }
            sx={{
              mt: 3,
              fontWeight: 600,
            }}
          >
            Programado: {money(total)} · Contratado:{" "}
            {money(summarizeItem(item).final)}
          </Typography>
          {form.formState.errors.root && (
            <Alert
              severity="error"
              sx={{
                mt: 2,
              }}
            >
              {form.formState.errors.root.message}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={command.isPending} onClick={onClose}>
            Voltar
          </Button>
          <Button
            variant="contained"
            type="submit"
            disabled={command.isPending || total !== summarizeItem(item).final}
          >
            Salvar parcelas
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
interface AdjustmentForm {
  kind: "discount" | "addition";
  amount: string;
  date: string;
  reason: string;
  strategy: "proportional" | "last";
}
function AdjustmentDialog({
  item,
  onClose,
  onSaved,
}: {
  item: Item;
  onClose: () => void;
  onSaved: () => void;
}) {
  const form = useForm<AdjustmentForm>({
    defaultValues: {
      kind: "discount",
      amount: "",
      date: today(),
      reason: "",
      strategy: "proportional",
    },
  });
  const [proposal, setProposal] = useState<Installment[] | null>(null);
  const [input, setInput] = useState<AdjustmentInput | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const command = useCommand<Item, AdjustmentInput>(
    `/itens/${item.id}/ajustes`,
  );
  let proposalError: string | null = null;
  if (input && proposal) {
    try {
      applyAdjustment(item, { ...input, installments: proposal });
    } catch (error) {
      proposalError = errorMessage(error);
    }
  }
  async function preview(values: AdjustmentForm) {
    try {
      const data: AdjustmentInput = {
        ...values,
        amount: parseMoney(values.amount),
      };
      setProposal(previewAdjustment(item, data));
      setInput(data);
      setError(null);
    } catch (error) {
      setError(error as Error);
    }
  }
  async function confirm() {
    if (!input || !proposal) return;
    try {
      const data = {
        ...input,
        installments: proposal,
      };
      applyAdjustment(item, data);
      await command.mutateAsync(data);
      onSaved();
      onClose();
    } catch (error) {
      setError(error as Error);
    }
  }
  return (
    <Dialog
      open
      onClose={() => !command.isPending && onClose()}
      fullWidth
      maxWidth="md"
    >
      <DialogTitle>Renegociar contrato</DialogTitle>
      <DialogContent>
        {!proposal ? (
          <Box
            component="form"
            id="adjustment-form"
            onSubmit={form.handleSubmit(preview)}
          >
            <Stack
              spacing={2}
              sx={{
                pt: 1,
              }}
            >
              <Box className="form-grid">
                <Controller
                  control={form.control}
                  name="kind"
                  render={({ field }) => (
                    <TextField select label="Tipo de ajuste" {...field}>
                      <MenuItem value="discount">Desconto</MenuItem>
                      <MenuItem value="addition">Acréscimo</MenuItem>
                    </TextField>
                  )}
                />
                <TextField
                  required
                  label="Valor do ajuste (R$)"
                  {...form.register("amount", {
                    required: true,
                  })}
                  slotProps={{
                    htmlInput: {
                      inputMode: "decimal",
                    },
                  }}
                />
                <TextField
                  type="date"
                  required
                  label="Data do ajuste"
                  {...dateProps}
                  {...form.register("date", {
                    required: true,
                  })}
                />
                <Controller
                  control={form.control}
                  name="strategy"
                  render={({ field }) => (
                    <TextField
                      select
                      label="Redistribuir a diferença"
                      {...field}
                    >
                      <MenuItem value="proportional">
                        Proporcional às parcelas abertas
                      </MenuItem>
                      <MenuItem value="last">
                        Nas últimas parcelas abertas
                      </MenuItem>
                    </TextField>
                  )}
                />
              </Box>
              <TextField
                required
                label="Motivo"
                multiline
                minRows={2}
                {...form.register("reason", {
                  required: true,
                })}
              />
              <Typography color="text.secondary">
                Original: {money(item.originalAmount)}. Pagamentos já realizados
                serão preservados.
              </Typography>
            </Stack>
          </Box>
        ) : (
          <Stack spacing={2}>
            <Alert severity="info">
              Revise a proposta antes de confirmar. Você pode editar valores e
              vencimentos.
            </Alert>
            {proposal.map((part, index) => (
              <Box key={part.id} className="form-grid">
                <TextField
                  label={`Parcela ${part.order} (R$)`}
                  defaultValue={moneyInput(part.amount)}
                  onBlur={(event) => {
                    try {
                      const amount = parseMoney(event.target.value);
                      setProposal(
                        (rows) =>
                          rows?.map((row, i) =>
                            i === index
                              ? {
                                  ...row,
                                  amount,
                                }
                              : row,
                          ) ?? null,
                      );
                      setError(null);
                    } catch (error) {
                      setError(error as Error);
                    }
                  }}
                  slotProps={{
                    htmlInput: {
                      inputMode: "decimal",
                    },
                  }}
                />
                <TextField
                  type="date"
                  label="Vencimento (opcional)"
                  {...dateProps}
                  value={part.dueDate ?? ""}
                  onChange={(event) =>
                    setProposal(
                      (rows) =>
                        rows?.map((row, i) =>
                          i === index
                            ? {
                                ...row,
                                dueDate: event.target.value || null,
                              }
                            : row,
                        ) ?? null,
                    )
                  }
                />
              </Box>
            ))}
            <Typography
              sx={{
                fontWeight: 600,
              }}
            >
              Novo valor contratado:{" "}
              {money(proposal.reduce((sum, part) => sum + part.amount, 0))}
            </Typography>
          </Stack>
        )}
        {proposalError && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {proposalError}
          </Alert>
        )}
        <Failure error={error} />
      </DialogContent>
      <DialogActions>
        <Button
          onClick={
            proposal
              ? () => {
                  setProposal(null);
                  setError(null);
                }
              : onClose
          }
          disabled={command.isPending}
        >
          Voltar
        </Button>
        {proposal ? (
          <Button
            variant="contained"
            onClick={() => void confirm()}
            disabled={command.isPending || !!error || !!proposalError}
          >
            Confirmar ajuste
          </Button>
        ) : (
          <Button type="submit" form="adjustment-form" variant="contained">
            Revisar proposta
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
function CancellationDialog({
  item,
  refund,
  onClose,
  onSaved,
}: {
  item: Item;
  refund: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const form = useForm<{
    amount: string;
    date: string;
    reason: string;
  }>({
    defaultValues: {
      amount: "",
      date: today(),
      reason: "",
    },
  });
  const [savedRefund, setSavedRefund] = useState<string | null>(null);
  const command = useCommand<
    Item,
    {
      date: string;
      reason: string;
      amount?: number;
    }
  >(`/itens/${item.id}/${refund ? "devolucoes" : "cancelamento"}`);
  const totals = summarizeItem(item);
  async function submit(values: {
    amount: string;
    date: string;
    reason: string;
  }) {
    try {
      const amount = refund ? parseMoney(values.amount) : undefined;
      if (
        amount !== undefined &&
        (amount <= 0 || amount > totals.paid - totals.refunded)
      )
        throw new Error(
          "A devolução deve ser positiva e não pode exceder o valor pago ainda não devolvido.",
        );
      const result = await command.mutateAsync({
        date: values.date,
        reason: values.reason,
        ...(refund
          ? {
              amount,
            }
          : {}),
      });
      onSaved();
      if (refund) setSavedRefund(result.refunds.at(-1)!.id);
      else onClose();
    } catch (error) {
      form.setError("root", {
        message: errorMessage(error),
      });
    }
  }
  return (
    <Dialog
      open
      onClose={() => !command.isPending && onClose()}
      fullWidth
      maxWidth={savedRefund ? "md" : "sm"}
    >
      <DialogTitle>
        {savedRefund
          ? "Devolução registrada"
          : refund
            ? "Registrar devolução recebida"
            : "Cancelar contratação"}
      </DialogTitle>
      {savedRefund ? (
        <>
          <DialogContent>
            <Attachments itemId={item.id} refundId={savedRefund} />
          </DialogContent>
          <DialogActions>
            <Button variant="contained" onClick={onClose}>
              Concluir
            </Button>
          </DialogActions>
        </>
      ) : (
        <Box component="form" onSubmit={form.handleSubmit(submit)}>
          <DialogContent>
            <Stack spacing={2}>
              <Alert severity={refund ? "info" : "warning"}>
                {refund
                  ? `Registre somente um valor efetivamente recebido. Disponível para devolver: ${money(totals.paid - totals.refunded)}.`
                  : "O cancelamento encerra a dívida e todos os avisos deste item. O histórico é preservado. Esta ação é permanente."}
              </Alert>
              {refund && (
                <TextField
                  autoFocus
                  required
                  label="Valor devolvido (R$)"
                  {...form.register("amount", {
                    required: true,
                  })}
                  slotProps={{
                    htmlInput: {
                      inputMode: "decimal",
                    },
                  }}
                />
              )}
              <TextField
                type="date"
                required
                label={refund ? "Data do recebimento" : "Data do cancelamento"}
                {...dateProps}
                {...form.register("date", {
                  required: true,
                })}
              />
              <TextField
                required
                label="Motivo"
                multiline
                minRows={2}
                {...form.register("reason", {
                  required: true,
                })}
              />
              {form.formState.errors.root && (
                <Alert severity="error">
                  {form.formState.errors.root.message}
                </Alert>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button disabled={command.isPending} onClick={onClose}>
              Voltar
            </Button>
            <Button
              type="submit"
              variant="contained"
              color={refund ? "primary" : "error"}
              disabled={command.isPending}
            >
              {refund ? "Registrar devolução" : "Confirmar cancelamento"}
            </Button>
          </DialogActions>
        </Box>
      )}
    </Dialog>
  );
}
