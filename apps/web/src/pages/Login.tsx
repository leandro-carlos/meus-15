import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { VisibilityOffOutlined, VisibilityOutlined } from "@mui/icons-material";
import { api, setCsrfToken, type Session } from "../lib/api";

const schema = z.object({
  email: z.email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});
export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const cache = useQueryClient();
  const { control, handleSubmit } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const login = useMutation({
    mutationFn: (body: z.infer<typeof schema>) =>
      api<Session>("/sessao", { method: "POST", body }),
    onSuccess: (session) => {
      setCsrfToken(session.csrfToken);
      cache.setQueryData(["/sessao"], session);
    },
  });
  return (
    <div className="login-screen">
      <section className="login-intro">
        <a className="brand" href="/">
          meus<span>15</span>
        </a>
        <div>
          <div className="quiet-divider" />
          <p className="login-statement">
            Uma festa para lembrar.
            <br />
            Cada detalhe, bem cuidado.
          </p>
          <p>
            Organize os contratos, acompanhe os pagamentos e guarde o que
            importa. Com carinho, do primeiro plano ao grande dia.
          </p>
        </div>
        <footer>
          <Typography color="text.secondary" variant="body2">
            Um detalhe de cada vez.
          </Typography>
        </footer>
      </section>
      <main className="login-form">
        <Box>
          <Typography variant="h2" component="h1">
            Que bom ter você aqui.
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 4 }}>
            Entre para cuidar dos preparativos.
          </Typography>
          <form onSubmit={handleSubmit((values) => login.mutate(values))}>
            <Stack spacing={3}>
              <Controller
                name="email"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="E-mail"
                    type="email"
                    autoComplete="username"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    required
                  />
                )}
              />
              <Controller
                name="password"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Senha"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    required
                    slotProps={{
                      input: {
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              aria-label={
                                showPassword ? "Ocultar senha" : "Mostrar senha"
                              }
                              onClick={() => setShowPassword((value) => !value)}
                              edge="end"
                            >
                              {showPassword ? (
                                <VisibilityOffOutlined />
                              ) : (
                                <VisibilityOutlined />
                              )}
                            </IconButton>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                )}
              />
              {login.error && (
                <Alert severity="error">{login.error.message}</Alert>
              )}
              <Button
                size="large"
                type="submit"
                variant="contained"
                disabled={login.isPending}
              >
                {login.isPending ? "Entrando…" : "Entrar"}
              </Button>
            </Stack>
          </form>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 4 }}>
            Um espaço privado para os planos da sua festa.
          </Typography>
        </Box>
      </main>
    </div>
  );
}
