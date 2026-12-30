import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Button,
  CssBaseline,
  Drawer,
  IconButton,
  Stack,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from "@mui/material";
import {
  CategoryOutlined,
  DashboardOutlined,
  Inventory2Outlined,
  LogoutOutlined,
  MenuOutlined,
  SettingsOutlined,
  StorefrontOutlined,
} from "@mui/icons-material";
import { Link, Navigate, NavLink, Route, Routes } from "react-router-dom";
import {
  ApiError,
  api,
  setCsrfToken,
  type Preferences,
  type Session,
} from "./lib/api";
import { makeTheme } from "./theme";
import { Failure, Loading } from "./components/common";
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Items = lazy(() => import("./pages/Items"));
const ItemForm = lazy(() => import("./pages/ItemForm"));
const ItemDetail = lazy(() => import("./pages/ItemDetail"));
const Registries = lazy(() => import("./pages/Registries"));
const Settings = lazy(() => import("./pages/Settings"));

const links = [
  { path: "/", label: "Visão geral", icon: DashboardOutlined },
  { path: "/itens", label: "Serviços e produtos", icon: Inventory2Outlined },
  { path: "/fornecedores", label: "Fornecedores", icon: StorefrontOutlined },
  { path: "/categorias", label: "Categorias", icon: CategoryOutlined },
  { path: "/configuracoes", label: "Configurações", icon: SettingsOutlined },
];
function cachedTheme() {
  try {
    const value = localStorage.getItem("meus15-theme");
    return value === "dark" || value === "light" ? value : "system";
  } catch {
    return "system";
  }
}
export default function App() {
  const cache = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const session = useQuery<Session | null>({
    queryKey: ["/sessao"],
    queryFn: async () => {
      try {
        return await api<Session>("/sessao");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
  });
  const preferences = useQuery<Preferences>({
    queryKey: ["/preferencias"],
    queryFn: () => api<Preferences>("/preferencias"),
    enabled: !!session.data,
  });
  const preference = preferences.data?.theme ?? cachedTheme();
  const theme = useMemo(
    () =>
      makeTheme(
        preference === "system" ? (systemDark ? "dark" : "light") : preference,
      ),
    [preference, systemDark],
  );
  useEffect(() => {
    setCsrfToken(session.data?.csrfToken ?? "");
  }, [session.data]);
  useEffect(() => {
    if (preferences.data) {
      try {
        localStorage.setItem("meus15-theme", preferences.data.theme);
      } catch {
        /* Database preference remains available when browser storage is disabled. */
      }
    }
  }, [preferences.data]);
  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme.palette.primary.main);
  }, [theme]);
  useEffect(() => {
    const expire = () => {
      setCsrfToken("");
      cache.setQueryData(["/sessao"], null);
    };
    window.addEventListener("session-expired", expire);
    return () => window.removeEventListener("session-expired", expire);
  }, [cache]);
  const logout = useMutation({
    mutationFn: () => api("/sessao", { method: "DELETE" }),
    onSuccess: () => {
      setCsrfToken("");
      cache.clear();
      cache.setQueryData(["/sessao"], null);
    },
  });
  const rail = (
    <div className="rail-content">
      <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
        meus<span>15</span>
      </Link>
      <nav className="rail-nav" aria-label="Navegação principal">
        {links.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            onClick={() => setMenuOpen(false)}
          >
            <Icon fontSize="small" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="rail-footer">
        Organize com carinho.
        <br />
        Celebre cada detalhe.
      </div>
    </div>
  );
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Suspense fallback={<Loading />}>
        {session.isPending ? (
          <Loading />
        ) : session.isError ? (
          <Box sx={{ p: 5 }}>
            <Failure error={session.error} />
            <Button onClick={() => void session.refetch()}>
              Tentar novamente
            </Button>
          </Box>
        ) : !session.data ? (
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        ) : (
          <>
            <a href="#main" className="skip-link">
              Ir para o conteúdo
            </a>
            <Box sx={{ display: "flex", minHeight: "100dvh" }}>
              <Box
                className="app-rail"
                component="aside"
                sx={{ bgcolor: "var(--rail)" }}
              >
                <Box sx={{ position: "sticky", height: "100dvh", top: 0 }}>
                  {rail}
                </Box>
              </Box>
              <Drawer
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                slotProps={{ paper: { sx: { width: 270, borderRadius: 0 } } }}
              >
                {rail}
              </Drawer>
              <div className="app-body">
                <header className="app-header">
                  <IconButton
                    aria-label="Abrir menu"
                    onClick={() => setMenuOpen(true)}
                    sx={{ display: { xs: "flex", md: "none" } }}
                  >
                    <MenuOutlined />
                  </IconButton>
                  <span className="header-motto">
                    Seu planejamento, com tranquilidade.
                  </span>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ ml: "auto", alignItems: "center" }}
                  >
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        display: { xs: "none", sm: "block" },
                        maxWidth: 240,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {session.data.email}
                    </Typography>
                    <Button
                      color="primary"
                      size="small"
                      startIcon={<LogoutOutlined fontSize="small" />}
                      onClick={() => logout.mutate()}
                      disabled={logout.isPending}
                    >
                      Sair
                    </Button>
                  </Stack>
                </header>
                <Failure error={logout.error} />
                <main id="main" tabIndex={-1} className="page-content">
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/itens" element={<Items />} />
                    <Route path="/itens/novo" element={<ItemForm />} />
                    <Route path="/itens/:id/editar" element={<ItemForm />} />
                    <Route path="/itens/:id" element={<ItemDetail />} />
                    <Route
                      path="/fornecedores"
                      element={<Registries kind="suppliers" />}
                    />
                    <Route
                      path="/categorias"
                      element={<Registries kind="categories" />}
                    />
                    <Route path="/configuracoes" element={<Settings />} />
                    <Route
                      path="/login"
                      element={<Navigate to="/" replace />}
                    />
                    <Route
                      path="*"
                      element={
                        <Box sx={{ py: 5 }}>
                          <Typography variant="h1">
                            Essa página não foi encontrada.
                          </Typography>
                          <Button component={Link} to="/" sx={{ mt: 3 }}>
                            Voltar para a visão geral
                          </Button>
                        </Box>
                      }
                    />
                  </Routes>
                </main>
              </div>
            </Box>
          </>
        )}
      </Suspense>
    </ThemeProvider>
  );
}
