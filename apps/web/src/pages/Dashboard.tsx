import { useState, type ReactNode } from "react";
import AddRounded from "@mui/icons-material/AddRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import {
  Box,
  Button,
  Divider,
  LinearProgress,
  Link as MuiLink,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import type { Dashboard as DashboardData } from "@meus-15/shared";
import {
  Empty,
  Failure,
  Loading,
  PageTitle,
  StatusChip,
} from "../components/common";
import { useData, type Party, type Preferences } from "../lib/api";
import { dateLabel, money, today } from "../lib/format";

export const WIDGETS = [
  { id: "contracted", label: "Total contratado", group: "summary" },
  { id: "paid", label: "Total pago", group: "summary" },
  { id: "balance", label: "Saldo a pagar", group: "summary" },
  { id: "percentPaid", label: "Percentual pago", group: "summary" },
  { id: "discounts", label: "Descontos", group: "summary" },
  { id: "additions", label: "Acréscimos", group: "summary" },
  { id: "loss", label: "Prejuízos com cancelamentos", group: "summary" },
  { id: "refunded", label: "Devoluções recebidas", group: "summary" },
  { id: "overdue", label: "Valores atrasados", group: "commitments" },
  { id: "today", label: "Vencendo hoje", group: "commitments" },
  { id: "thisMonth", label: "A pagar neste mês", group: "commitments" },
  { id: "nextMonth", label: "A pagar no próximo mês", group: "commitments" },
  { id: "upcoming", label: "Próximos vencimentos", group: "commitments" },
  { id: "services", label: "Serviços", group: "counts" },
  { id: "products", label: "Produtos", group: "counts" },
  { id: "suppliers", label: "Fornecedores", group: "counts" },
  { id: "paidItems", label: "Contratações quitadas", group: "counts" },
  { id: "pendingItems", label: "Contratações pendentes", group: "counts" },
  { id: "cancelledItems", label: "Contratações canceladas", group: "counts" },
  { id: "byCategory", label: "Gastos por categoria", group: "charts" },
  { id: "monthlyPayments", label: "Pagamentos por mês", group: "charts" },
  { id: "paidEvolution", label: "Evolução do total pago", group: "charts" },
  { id: "forecast", label: "Previsão de pagamentos", group: "charts" },
] as const;
export const DEFAULT_WIDGETS = [
  "summary",
  "commitments",
  "counts",
  "byCategory",
  "monthlyPayments",
  "paidEvolution",
  "forecast",
];
export function widgetVisible(visible: string[], id: string) {
  const group = WIDGETS.find((widget) => widget.id === id)?.group;
  return (
    visible.includes(id) ||
    (group !== "charts" && !!group && visible.includes(group))
  );
}

const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));
const color = (index: number) => `var(--chart-${(index % 6) + 1})`;
function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{ p: { xs: 2.5, md: 3.5 }, minWidth: 0 }}
    >
      <Typography variant="h2">{title}</Typography>
      {subtitle && (
        <Typography color="text.secondary" variant="body2" sx={{ mt: 0.75 }}>
          {subtitle}
        </Typography>
      )}
      <Box sx={{ mt: 3 }}>{children}</Box>
    </Paper>
  );
}
function ChartValues({ rows }: { rows: { label: string; amount: number }[] }) {
  return (
    <Box
      component="details"
      sx={{
        mt: 2,
        "& summary": {
          cursor: "pointer",
          color: "primary.main",
          fontSize: "0.875rem",
          minHeight: 44,
          paddingBlock: "12px",
        },
        "& table": { width: "100%", borderCollapse: "collapse", mt: 1 },
        "& th, & td": { py: 0.75, textAlign: "left", fontSize: "0.875rem" },
        "& td": { textAlign: "right" },
      }}
    >
      <summary>Ver valores do gráfico</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">Período</th>
            <th scope="col" style={{ textAlign: "right" }}>
              Valor
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{money(row.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
  );
}
function MonthlyChart({
  rows,
  line = false,
}: {
  rows: { month: string; amount: number }[];
  line?: boolean;
}) {
  const max = Math.max(0, ...rows.map((row) => row.amount));
  if (!max)
    return (
      <Empty
        title="Ainda sem valores"
        text="Os registros aparecerão aqui conforme você organizar os pagamentos."
      />
    );
  const width = Math.max(320, rows.length * 50);
  const chartRows = rows.map((row, index) => ({
    ...row,
    x:
      rows.length === 1
        ? width / 2
        : 30 + (index * (width - 60)) / (rows.length - 1),
    y: 150 - (row.amount / max) * 120,
  }));
  return (
    <>
      <Box sx={{ overflowX: "auto" }}>
        <svg
          viewBox={`0 0 ${width} 185`}
          aria-hidden="true"
          style={{
            display: "block",
            width: "100%",
            minWidth: width,
            height: 220,
          }}
        >
          <line
            x1="10"
            x2={width - 10}
            y1="150"
            y2="150"
            stroke="var(--line)"
          />
          {line ? (
            <>
              <polyline
                points={chartRows.map((row) => `${row.x},${row.y}`).join(" ")}
                fill="none"
                stroke={color(0)}
                strokeWidth="3"
              />
              {chartRows.map((row) => (
                <circle
                  key={row.month}
                  cx={row.x}
                  cy={row.y}
                  r="4"
                  fill={color(0)}
                />
              ))}
            </>
          ) : (
            chartRows.map((row, index) => (
              <rect
                key={row.month}
                x={row.x - 14}
                y={row.y}
                width="28"
                height={150 - row.y}
                rx="4"
                fill={color(index % 2)}
              >
                <title>{`${monthLabel(row.month)}: ${money(row.amount)}`}</title>
              </rect>
            ))
          )}
          {chartRows.map((row) => (
            <text
              key={row.month}
              x={row.x}
              y="176"
              textAnchor="middle"
              fontSize="11"
              fill="var(--muted)"
            >
              {monthLabel(row.month)}
            </text>
          ))}
        </svg>
      </Box>
      <ChartValues
        rows={rows.map((row) => ({
          label: monthLabel(row.month),
          amount: row.amount,
        }))}
      />
    </>
  );
}
function CategoryChart({
  rows,
}: {
  rows: DashboardData["charts"]["byCategory"];
}) {
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  if (!total)
    return (
      <Empty
        title="Seu álbum começa vazio"
        text="Adicione o primeiro item para acompanhar os gastos por categoria."
      />
    );
  let offset = 0;
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      sx={{ alignItems: "center", gap: 3 }}
    >
      <Box sx={{ width: 190, flexShrink: 0 }}>
        <svg
          viewBox="0 0 200 200"
          aria-hidden="true"
          style={{ display: "block", width: "100%" }}
        >
          {rows.map((row, index) => {
            if (row.amount <= 0) return null;
            const length = (row.amount / total) * 100;
            const start = offset;
            offset += length;
            return (
              <circle
                key={row.id ?? "none"}
                cx="100"
                cy="100"
                r="75"
                pathLength="100"
                fill="none"
                stroke={color(index)}
                strokeWidth="25"
                strokeDasharray={`${length} ${100 - length}`}
                strokeDashoffset={-start}
                transform="rotate(-90 100 100)"
              />
            );
          })}
        </svg>
      </Box>
      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, width: "100%" }}>
        {rows.map((row, index) => (
          <Box
            component="li"
            key={row.id ?? "none"}
            sx={{ display: "flex", gap: 1, alignItems: "baseline", py: 1 }}
          >
            <Box
              aria-hidden="true"
              sx={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                bgcolor: color(index),
                flexShrink: 0,
              }}
            />
            <Typography variant="body2" sx={{ flex: 1 }}>
              {row.name}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {money(row.amount)}
            </Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  );
}

export default function Dashboard() {
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const query = useData<DashboardData>("/dashboard");
  const partyQuery = useData<Party>("/festa");
  const preferencesQuery = useData<Preferences>("/preferencias");
  if (query.isPending || partyQuery.isPending || preferencesQuery.isPending)
    return <Loading />;
  if (!query.data || !partyQuery.data || !preferencesQuery.data)
    return (
      <Failure
        error={query.error ?? partyQuery.error ?? preferencesQuery.error}
      />
    );
  const data = query.data;
  const party = partyQuery.data;
  const visible = (id: string) =>
    widgetVisible(preferencesQuery.data.visibleWidgets, id);
  const days = party.date
    ? Math.round(
        (Date.parse(`${party.date}T00:00:00Z`) -
          Date.parse(`${today()}T00:00:00Z`)) /
          86400000,
      )
    : null;
  const countdown =
    days === null
      ? null
      : days > 0
        ? `${days} ${days === 1 ? "dia" : "dias"} para a festa`
        : days === 0
          ? "Hoje é o grande dia!"
          : `A festa foi há ${Math.abs(days)} ${days === -1 ? "dia" : "dias"}`;
  const primaryMetrics = [
    {
      id: "contracted",
      label: "Total contratado",
      value: data.totals.contracted,
    },
    { id: "paid", label: "Já foi pago", value: data.totals.paid },
    { id: "balance", label: "Falta pagar", value: data.totals.balance },
  ].filter((row) => visible(row.id));
  const summaryExtras = [
    { id: "discounts", label: "Descontos", value: data.totals.discounts },
    { id: "additions", label: "Acréscimos", value: data.totals.additions },
    {
      id: "loss",
      label: "Prejuízos com cancelamentos",
      value: data.totals.loss,
    },
    {
      id: "refunded",
      label: "Devoluções recebidas",
      value: data.totals.refunded,
    },
  ].filter((row) => visible(row.id));
  const commitmentMetrics = [
    { id: "overdue", label: "Atrasados", value: data.commitments.overdue },
    { id: "today", label: "Vencem hoje", value: data.commitments.today },
    { id: "thisMonth", label: "Neste mês", value: data.commitments.thisMonth },
    {
      id: "nextMonth",
      label: "Próximo mês",
      value: data.commitments.nextMonth,
    },
  ].filter((row) => visible(row.id));
  const countRows = [
    { id: "services", label: "Serviços", value: data.counts.services },
    { id: "products", label: "Produtos", value: data.counts.products },
    { id: "suppliers", label: "Fornecedores", value: data.counts.suppliers },
    { id: "paidItems", label: "Quitadas", value: data.counts.paid },
    { id: "pendingItems", label: "Pendentes", value: data.counts.pending },
    { id: "cancelledItems", label: "Canceladas", value: data.counts.cancelled },
  ].filter((row) => visible(row.id));
  const hasMain = visible("upcoming") || visible("monthlyPayments");
  return (
    <>
      <PageTitle
        title="Seu grande dia começa aqui."
        description={
          party.name
            ? `O planejamento da festa de ${party.name}, em cada detalhe.`
            : "Todos os detalhes da festa, bem cuidados."
        }
        action={
          <Button
            component={Link}
            to="/itens/novo"
            variant="contained"
            startIcon={<AddRounded />}
          >
            Adicionar item
          </Button>
        }
      />
      {(party.name || countdown) && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          sx={{ gap: 1, justifyContent: "space-between", mb: 3 }}
        >
          <Typography color="text.secondary">
            {party.name && `Festa de ${party.name}`}
            {party.date && ` · ${dateLabel(party.date)}`}
          </Typography>
          {countdown && (
            <Typography color="primary.main" sx={{ fontWeight: 700 }}>
              {countdown}
            </Typography>
          )}
        </Stack>
      )}
      {(!party.name || !party.date) && (
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            mb: 3,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Box sx={{ flex: 1, minWidth: 180 }}>
            <Typography sx={{ fontWeight: 700 }}>
              Dê um nome a este momento
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Complete os dados da festa para acompanhar a contagem regressiva.
            </Typography>
          </Box>
          <Button
            component={Link}
            to="/configuracoes"
            endIcon={<ArrowForwardRounded />}
          >
            Configurar festa
          </Button>
        </Paper>
      )}
      {!!primaryMetrics.length && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs:
                primaryMetrics.length > 1 ? "repeat(2, minmax(0, 1fr))" : "1fr",
              md:
                primaryMetrics.length === 3
                  ? "1.3fr 1fr 1fr"
                  : `repeat(${primaryMetrics.length}, minmax(0, 1fr))`,
            },
            gap: { xs: 1.5, md: 2.5 },
            mb: 3,
          }}
        >
          {primaryMetrics.map((row) => (
            <Paper
              key={row.id}
              variant="outlined"
              sx={{
                p: { xs: 2.5, md: 3.5 },
                gridColumn: {
                  xs: row.id === "contracted" ? "1 / -1" : "auto",
                  md: "auto",
                },
                ...(row.id === "contracted" && {
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  borderColor: "primary.main",
                }),
              }}
            >
              <Typography variant="body2">{row.label}</Typography>
              <Typography
                component="p"
                sx={{
                  fontSize: {
                    xs: row.id === "contracted" ? "1.8rem" : "1.25rem",
                    md: "1.8rem",
                    lg: "2.2rem",
                  },
                  fontWeight: 700,
                  mt: { xs: 1, md: 1.5 },
                  overflowWrap: "anywhere",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {money(row.value)}
              </Typography>
              {row.id === "contracted" && visible("percentPaid") && (
                <Box sx={{ mt: { xs: 1.5, md: 2.5 } }}>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(data.totals.percentPaid, 100)}
                    aria-label="Percentual do contrato pago"
                    sx={{
                      bgcolor: "primary.light",
                      "& .MuiLinearProgress-bar": {
                        bgcolor: "primary.contrastText",
                      },
                    }}
                  />
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    {data.totals.percentPaid.toLocaleString("pt-BR", {
                      maximumFractionDigits: 1,
                    })}
                    % pagos
                  </Typography>
                </Box>
              )}
            </Paper>
          ))}
        </Box>
      )}
      {!visible("contracted") && visible("percentPaid") && (
        <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
          <Typography sx={{ mb: 1 }}>
            Percentual pago:{" "}
            {data.totals.percentPaid.toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            })}
            %
          </Typography>
          <LinearProgress
            variant="determinate"
            value={Math.min(data.totals.percentPaid, 100)}
            aria-label="Percentual do contrato pago"
          />
        </Paper>
      )}
      {hasMain && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              lg:
                visible("upcoming") && visible("monthlyPayments")
                  ? "1.4fr 1fr"
                  : "1fr",
            },
            alignItems: "start",
            gap: 3,
            mb: 3,
          }}
        >
          {visible("upcoming") && (
            <Panel
              title="Próximos compromissos"
              subtitle="O saldo restante de cada parcela, pela data de vencimento."
            >
              {data.commitments.upcoming.length ? (
                <>
                  <Box
                    id="upcoming-list"
                    component="ul"
                    sx={{ listStyle: "none", p: 0, m: 0 }}
                  >
                    {(showAllUpcoming
                      ? data.commitments.upcoming
                      : data.commitments.upcoming.slice(0, 3)
                    ).map((row, index) => (
                      <Box component="li" key={row.installmentId}>
                        {index > 0 && <Divider />}
                        <Stack
                          direction="row"
                          sx={{
                            gap: 2,
                            alignItems: "center",
                            justifyContent: "space-between",
                            py: 2,
                          }}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <MuiLink
                              component={Link}
                              to={`/itens/${row.itemId}`}
                              color="text.primary"
                              underline="hover"
                              sx={{ fontWeight: 700 }}
                            >
                              {row.itemName}
                            </MuiLink>
                            <Typography
                              color="text.secondary"
                              variant="body2"
                              sx={{ mt: 0.5 }}
                            >
                              {dateLabel(row.dueDate)}
                            </Typography>
                            <Box sx={{ mt: 1 }}>
                              <StatusChip status={row.status} />
                            </Box>
                          </Box>
                          <Typography sx={{ fontWeight: 700, flexShrink: 0 }}>
                            {money(row.balance)}
                          </Typography>
                        </Stack>
                      </Box>
                    ))}
                  </Box>
                  {data.commitments.upcoming.length > 3 && (
                    <Button
                      sx={{ mt: 1 }}
                      aria-expanded={showAllUpcoming}
                      aria-controls="upcoming-list"
                      onClick={() => setShowAllUpcoming((value) => !value)}
                    >
                      {showAllUpcoming
                        ? "Mostrar menos"
                        : `Mostrar todos (${data.commitments.upcoming.length})`}
                    </Button>
                  )}
                </>
              ) : (
                <Empty
                  title="Tudo em seu tempo"
                  text="Você ainda não tem parcelas com vencimento em aberto. Os valores sem data continuam no saldo a pagar."
                  action={
                    <Button component={Link} to="/itens">
                      Ver serviços e produtos
                    </Button>
                  }
                />
              )}
            </Panel>
          )}
          {visible("monthlyPayments") && (
            <Panel
              title="Pagamentos por mês"
              subtitle="Os pagamentos válidos das contratações ativas."
            >
              <MonthlyChart rows={data.charts.monthlyPayments} />
            </Panel>
          )}
        </Box>
      )}
      {!!summaryExtras.length && (
        <Box
          component="dl"
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: { xs: 2.5, md: 5 },
            m: 0,
            mb: 4,
          }}
        >
          {summaryExtras.map((row) => (
            <Box key={row.id}>
              <Typography component="dt" variant="body2" color="text.secondary">
                {row.label}
              </Typography>
              <Typography
                component="dd"
                sx={{ m: 0, mt: 0.5, fontWeight: 700 }}
              >
                {money(row.value)}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
      {!!commitmentMetrics.length && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="h2" sx={{ mb: 2 }}>
            Seus compromissos
          </Typography>
          <Box
            component="dl"
            sx={{
              m: 0,
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                md: `repeat(${commitmentMetrics.length}, minmax(0, 1fr))`,
              },
              gap: 2.5,
            }}
          >
            {commitmentMetrics.map((row) => (
              <Box key={row.id}>
                <Typography
                  component="dt"
                  variant="body2"
                  color="text.secondary"
                >
                  {row.label}
                </Typography>
                <Typography
                  component="dd"
                  sx={{
                    m: 0,
                    mt: 0.75,
                    fontSize: "1.25rem",
                    fontWeight: 700,
                    color:
                      row.id === "overdue" && row.value > 0
                        ? "error.main"
                        : "text.primary",
                  }}
                >
                  {money(row.value)}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
      {(visible("byCategory") ||
        visible("forecast") ||
        visible("paidEvolution")) && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" },
            gap: 3,
            mb: 3,
          }}
        >
          {visible("byCategory") && (
            <Panel
              title="Gastos por categoria"
              subtitle="Como o valor contratado ativo está distribuído."
            >
              <CategoryChart rows={data.charts.byCategory} />
            </Panel>
          )}
          {visible("forecast") && (
            <Panel
              title="Previsão de pagamentos"
              subtitle="Saldos com vencimento a partir de hoje. Valores sem data ficam fora desta previsão."
            >
              <MonthlyChart rows={data.charts.forecast} />
            </Panel>
          )}
          {visible("paidEvolution") && (
            <Box sx={{ gridColumn: { lg: "1 / -1" } }}>
              <Panel
                title="Cada pagamento, um passo"
                subtitle="Evolução acumulada do total pago nas contratações ativas."
              >
                <MonthlyChart rows={data.charts.paidEvolution} line />
              </Panel>
            </Box>
          )}
        </Box>
      )}
      {!!countRows.length && (
        <Paper component="section" variant="outlined" sx={{ p: 3, mb: 3 }}>
          <Typography variant="h2" sx={{ mb: 2.5 }}>
            O que já está no álbum
          </Typography>
          <Box
            component="dl"
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: { xs: 3, md: 5 },
              m: 0,
            }}
          >
            {countRows.map((row) => (
              <Box key={row.id}>
                <Typography
                  component="dd"
                  sx={{ m: 0, fontSize: "1.5rem", fontWeight: 700 }}
                >
                  {row.value}
                </Typography>
                <Typography
                  component="dt"
                  color="text.secondary"
                  variant="body2"
                >
                  {row.label}
                </Typography>
              </Box>
            ))}
          </Box>
        </Paper>
      )}
      {!WIDGETS.some((widget) => visible(widget.id)) && (
        <Empty
          title="Seu painel, do seu jeito"
          text="Escolha os indicadores que deseja acompanhar nas configurações."
          action={
            <Button component={Link} to="/configuracoes" variant="outlined">
              Personalizar painel
            </Button>
          }
        />
      )}
      <Typography variant="body2" color="text.secondary">
        Os totais contratados e pagos consideram os itens ativos. Prejuízos e
        devoluções de itens cancelados aparecem separadamente.
      </Typography>
    </>
  );
}
