import {
  AddOutlined,
  ArrowForwardOutlined,
  SearchOutlined,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  InputAdornment,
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
import { Link, useSearchParams } from "react-router-dom";
import {
  summarizeItem,
  type Category,
  type Item,
  type Supplier,
} from "@meus-15/shared";
import { useData } from "../lib/api";
import { money } from "../lib/format";
import { Empty, Failure, Loading, PageTitle } from "../components/common";
import { ExportItems } from "../components/ExportItems";

export default function Items() {
  const [params, setParams] = useSearchParams();
  const items = useData<Item[]>(`/itens?${params.toString()}`);
  const categories = useData<Category[]>("/categorias");
  const suppliers = useData<Supplier[]>("/fornecedores");
  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(name, value) : next.delete(name);
    setParams(next, { replace: true });
  };
  const add = (
    <Button
      component={Link}
      to="/itens/novo"
      variant="contained"
      startIcon={<AddOutlined />}
    >
      Adicionar item
    </Button>
  );
  return (
    <>
      <PageTitle
        title="Serviços e produtos"
        description="Cada contratação, seus pagamentos e tudo o que falta cuidar."
        action={
          <Stack
            direction="row"
            sx={{ gap: 1, flexWrap: "wrap", flexShrink: 0 }}
          >
            <ExportItems
              items={items.data ?? []}
              categories={categories.data ?? []}
              suppliers={suppliers.data ?? []}
              params={params}
              disabled={
                items.isFetching ||
                categories.isFetching ||
                suppliers.isFetching ||
                !!items.error ||
                !!categories.error ||
                !!suppliers.error
              }
            />
            {add}
          </Stack>
        }
      />
      <Paper variant="outlined" className="panel">
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          sx={{ mb: 3 }}
        >
          <TextField
            label="Buscar item"
            value={params.get("q") ?? ""}
            onChange={(event) => setFilter("q", event.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchOutlined />
                  </InputAdornment>
                ),
              },
            }}
          />
          <TextField
            select
            label="Categoria"
            value={params.get("categoryId") ?? ""}
            onChange={(event) => setFilter("categoryId", event.target.value)}
          >
            <MenuItem value="">Todas as categorias</MenuItem>
            <MenuItem value="none">Sem categoria</MenuItem>
            {categories.data?.map((category) => (
              <MenuItem key={category.id} value={category.id}>
                {category.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Fornecedor"
            value={params.get("supplierId") ?? ""}
            onChange={(event) => setFilter("supplierId", event.target.value)}
          >
            <MenuItem value="">Todos os fornecedores</MenuItem>
            {suppliers.data?.map((supplier) => (
              <MenuItem key={supplier.id} value={supplier.id}>
                {supplier.name}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        <Failure error={items.error} />
        {items.isPending ? (
          <Loading />
        ) : items.data?.length ? (
          <>
            <div className="items-desktop table-wrap">
              <Table aria-label="Serviços e produtos">
                <TableHead>
                  <TableRow>
                    <TableCell>Item e fornecedor</TableCell>
                    <TableCell>Categoria</TableCell>
                    <TableCell align="right">Contratado</TableCell>
                    <TableCell align="right">Pago</TableCell>
                    <TableCell align="right">Saldo</TableCell>
                    <TableCell>
                      <span className="visually-hidden">Detalhes</span>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.data.map((item) => {
                    const totals = summarizeItem(item);
                    const supplier = suppliers.data?.find(
                      (row) => row.id === item.supplierId,
                    );
                    return (
                      <TableRow key={item.id} hover>
                        <TableCell>
                          <Link
                            to={`/itens/${item.id}`}
                            style={{ fontWeight: 700, textDecoration: "none" }}
                          >
                            {item.name}
                          </Link>
                          <Typography variant="body2" color="text.secondary">
                            {supplier?.name ?? "Sem fornecedor"}
                          </Typography>
                          {supplier?.phone && (
                            <a
                              href={`tel:${supplier.phone.replace(/[^+\d]/g, "")}`}
                            >
                              {supplier.phone}
                            </a>
                          )}
                          {item.status === "cancelled" && (
                            <Chip
                              label="Cancelado"
                              size="small"
                              sx={{ ml: 1 }}
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          {categories.data?.find(
                            (row) => row.id === item.categoryId,
                          )?.name ?? "Sem categoria"}
                        </TableCell>
                        <TableCell align="right" className="money">
                          {money(totals.final)}
                        </TableCell>
                        <TableCell align="right" className="money">
                          {money(totals.paid)}
                        </TableCell>
                        <TableCell align="right" className="money">
                          {money(totals.balance)}
                        </TableCell>
                        <TableCell>
                          <Button
                            component={Link}
                            to={`/itens/${item.id}`}
                            aria-label={`Abrir ${item.name}`}
                          >
                            <ArrowForwardOutlined fontSize="small" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <div className="items-mobile">
              {items.data.map((item) => {
                const summary = summarizeItem(item);
                const supplier = suppliers.data?.find(
                  (row) => row.id === item.supplierId,
                );
                return (
                  <Box
                    key={item.id}
                    sx={{ borderBottom: 1, borderColor: "divider", py: 2 }}
                  >
                    <Stack
                      direction="row"
                      sx={{ justifyContent: "space-between", gap: 1 }}
                    >
                      <Typography
                        component={Link}
                        to={`/itens/${item.id}`}
                        sx={{ textDecoration: "none", fontWeight: 700 }}
                      >
                        {item.name}
                      </Typography>
                      <Chip
                        size="small"
                        label={
                          item.status === "cancelled"
                            ? "Cancelado"
                            : item.type === "service"
                              ? "Serviço"
                              : "Produto"
                        }
                      />
                    </Stack>
                    <Typography
                      color="text.secondary"
                      variant="body2"
                      sx={{ mt: 1 }}
                    >
                      {supplier?.name ?? "Sem fornecedor"} ·{" "}
                      {categories.data?.find(
                        (row) => row.id === item.categoryId,
                      )?.name ?? "Sem categoria"}
                    </Typography>
                    {supplier?.phone && (
                      <Typography
                        component="a"
                        variant="body2"
                        href={`tel:${supplier.phone.replace(/[^+\d]/g, "")}`}
                      >
                        {supplier.phone}
                      </Typography>
                    )}
                    <Stack
                      direction="row"
                      sx={{ justifyContent: "space-between", mt: 2, gap: 1 }}
                    >
                      <Box>
                        <Typography color="text.secondary" variant="caption">
                          Contratado
                        </Typography>
                        <Typography className="money" variant="body2">
                          {money(summary.final)}
                        </Typography>
                      </Box>
                      <Box>
                        <Typography color="text.secondary" variant="caption">
                          Pago
                        </Typography>
                        <Typography className="money" variant="body2">
                          {money(summary.paid)}
                        </Typography>
                      </Box>
                      <Box>
                        <Typography color="text.secondary" variant="caption">
                          Saldo
                        </Typography>
                        <Typography
                          className="money"
                          variant="body2"
                          sx={{ fontWeight: 700 }}
                        >
                          {money(summary.balance)}
                        </Typography>
                      </Box>
                    </Stack>
                    <Button
                      component={Link}
                      to={`/itens/${item.id}`}
                      endIcon={<ArrowForwardOutlined />}
                      sx={{ mt: 1, px: 0 }}
                    >
                      Ver detalhes
                    </Button>
                  </Box>
                );
              })}
            </div>
          </>
        ) : (
          !items.isError && (
            <Empty
              title={
                params.size
                  ? "Nenhum item por aqui."
                  : "Vamos cuidar do primeiro detalhe?"
              }
              text={
                params.size
                  ? "Tente outra busca ou remova os filtros para encontrar suas contratações."
                  : "Adicione um serviço ou produto. Os valores e os próximos pagamentos vão aparecer aqui."
              }
              action={
                params.size ? (
                  <Button onClick={() => setParams({})}>Limpar filtros</Button>
                ) : (
                  add
                )
              }
            />
          )
        )}
      </Paper>
    </>
  );
}
