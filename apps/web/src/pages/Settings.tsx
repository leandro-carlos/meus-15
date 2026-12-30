import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { partyInputSchema, preferencesInputSchema } from "@meus-15/shared";
import { Failure, Loading, PageTitle } from "../components/common";
import { useCommand, useData, type Party, type Preferences } from "../lib/api";
import { WIDGETS, widgetVisible } from "./Dashboard";

interface SettingsValues {
  name: string;
  date: string;
  theme: Preferences["theme"];
  noticeDays: number;
  visibleWidgets: string[];
}
const GROUPS = [
  { id: "summary", label: "Resumo financeiro" },
  { id: "commitments", label: "Compromissos financeiros" },
  { id: "counts", label: "Contratações" },
  { id: "charts", label: "Gráficos" },
] as const;
function storageLabel(bytes: number) {
  return (
    new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(
      bytes / 1024 / 1024,
    ) + " MB"
  );
}

export default function Settings() {
  const partyQuery = useData<Party>("/festa");
  const preferencesQuery = useData<Preferences>("/preferencias");
  const saveParty = useCommand<Party, Party>("/festa", "PUT");
  const savePreferences = useCommand<Preferences, Preferences>(
    "/preferencias",
    "PUT",
  );
  const [feedback, setFeedback] = useState<{
    severity: "success" | "error";
    message: string;
  } | null>(null);
  const initialized = useRef(false);
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SettingsValues>({
    defaultValues: {
      name: "",
      date: "",
      theme: "system",
      noticeDays: 7,
      visibleWidgets: [],
    },
  });
  useEffect(() => {
    if (partyQuery.data && preferencesQuery.data && !initialized.current) {
      initialized.current = true;
      reset({
        name: partyQuery.data.name,
        date: partyQuery.data.date ?? "",
        theme: preferencesQuery.data.theme,
        noticeDays: preferencesQuery.data.noticeDays,
        visibleWidgets: WIDGETS.filter((widget) =>
          widgetVisible(preferencesQuery.data.visibleWidgets, widget.id),
        ).map((widget) => widget.id),
      });
    }
  }, [partyQuery.data, preferencesQuery.data, reset]);
  const selected = watch("visibleWidgets");
  async function submit(values: SettingsValues) {
    setFeedback(null);
    const party = partyInputSchema.safeParse({
      name: values.name,
      date: values.date || null,
    });
    const preferences = preferencesInputSchema.safeParse({
      theme: values.theme,
      noticeDays: values.noticeDays,
      visibleWidgets: values.visibleWidgets,
    });
    if (!party.success || !preferences.success) {
      setFeedback({
        severity: "error",
        message:
          "Revise os dados da festa e o prazo dos avisos antes de salvar.",
      });
      return;
    }
    let partySaved = false;
    try {
      await saveParty.mutateAsync(party.data);
      partySaved = true;
      await savePreferences.mutateAsync(preferences.data);
      reset({ ...values, name: party.data.name });
      setFeedback({
        severity: "success",
        message: "As configurações foram salvas.",
      });
    } catch (error) {
      setFeedback({
        severity: "error",
        message: `${partySaved ? "Os dados da festa foram salvos, mas as preferências não. " : ""}${error instanceof Error ? error.message : "Não foi possível salvar."} Tente salvar novamente.`,
      });
    }
  }
  if (partyQuery.isPending || preferencesQuery.isPending) return <Loading />;
  if (!partyQuery.data || !preferencesQuery.data)
    return <Failure error={partyQuery.error ?? preferencesQuery.error} />;
  return (
    <>
      <PageTitle
        title="Um álbum com a sua cara."
        description="Dados da festa, aparência e os detalhes que você quer acompanhar."
      />
      <Box
        component="form"
        onSubmit={handleSubmit(submit)}
        noValidate
        sx={{ maxWidth: 1000 }}
      >
        {feedback && (
          <Alert severity={feedback.severity} role="status" sx={{ mb: 3 }}>
            {feedback.message}
          </Alert>
        )}
        <Paper
          component="section"
          variant="outlined"
          sx={{ p: { xs: 2.5, md: 4 }, mb: 3 }}
        >
          <Typography variant="h2" sx={{ mb: 1 }}>
            A festa
          </Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mb: 3 }}>
            O nome e a data aparecem no início, junto à contagem regressiva.
          </Typography>
          <Box className="form-grid">
            <TextField
              label="Nome da aniversariante"
              fullWidth
              {...register("name", {
                maxLength: { value: 200, message: "Use até 200 caracteres." },
              })}
              error={!!errors.name}
              helperText={errors.name?.message ?? "Você pode preencher depois."}
            />
            <TextField
              label="Data da festa"
              type="date"
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              {...register("date")}
            />
          </Box>
        </Paper>
        <Paper
          component="section"
          variant="outlined"
          sx={{ p: { xs: 2.5, md: 4 }, mb: 3 }}
        >
          <Typography variant="h2" sx={{ mb: 3 }}>
            Aparência e avisos
          </Typography>
          <Box className="form-grid">
            <Controller
              name="theme"
              control={control}
              render={({ field }) => (
                <TextField
                  label="Tema"
                  select
                  fullWidth
                  {...field}
                  helperText="Automático acompanha a aparência do dispositivo."
                >
                  <MenuItem value="light">Claro</MenuItem>
                  <MenuItem value="dark">Escuro</MenuItem>
                  <MenuItem value="system">Automático</MenuItem>
                </TextField>
              )}
            />
            <TextField
              label="Antecedência dos avisos"
              type="number"
              fullWidth
              slotProps={{
                htmlInput: { min: 0, max: 365, inputMode: "numeric" },
              }}
              {...register("noticeDays", {
                valueAsNumber: true,
                required: "Informe a antecedência.",
                min: { value: 0, message: "Use um valor entre 0 e 365." },
                max: { value: 365, message: "Use um valor entre 0 e 365." },
                validate: (value) =>
                  Number.isInteger(value) ||
                  "Informe uma quantidade inteira de dias.",
              })}
              error={!!errors.noticeDays}
              helperText={
                errors.noticeDays?.message ??
                "Em dias. O padrão é 7; zero avisa no vencimento."
              }
            />
          </Box>
        </Paper>
        <Paper
          component="section"
          variant="outlined"
          sx={{ p: { xs: 2.5, md: 4 }, mb: 3 }}
        >
          <Typography variant="h2" sx={{ mb: 1 }}>
            Seu painel
          </Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mb: 3 }}>
            Escolha o que aparece na visão geral. Ocultar um indicador preserva
            todos os registros e cálculos.
          </Typography>
          {GROUPS.map((group, index) => {
            const widgets = WIDGETS.filter(
              (widget) => widget.group === group.id,
            );
            const checked = widgets.every((widget) =>
              selected.includes(widget.id),
            );
            const some = widgets.some((widget) => selected.includes(widget.id));
            return (
              <Box
                component="fieldset"
                key={group.id}
                sx={{
                  border: 0,
                  p: 0,
                  m: 0,
                  minWidth: 0,
                  ...(index > 0 && { mt: 3 }),
                }}
              >
                <Typography component="legend" sx={{ fontWeight: 700 }}>
                  {group.label}
                </Typography>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={checked}
                      indeterminate={some && !checked}
                      onChange={(_, value) =>
                        setValue(
                          "visibleWidgets",
                          value
                            ? [
                                ...new Set([
                                  ...selected,
                                  ...widgets.map((widget) => widget.id),
                                ]),
                              ]
                            : selected.filter(
                                (id) =>
                                  !widgets.some((widget) => widget.id === id),
                              ),
                          { shouldDirty: true },
                        )
                      }
                    />
                  }
                  label="Selecionar todos"
                />
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "repeat(2, minmax(0, 1fr))",
                    },
                    pl: 1,
                  }}
                >
                  {widgets.map((widget) => (
                    <FormControlLabel
                      key={widget.id}
                      control={
                        <Checkbox
                          checked={selected.includes(widget.id)}
                          onChange={(_, value) =>
                            setValue(
                              "visibleWidgets",
                              value
                                ? [...selected, widget.id]
                                : selected.filter((id) => id !== widget.id),
                              { shouldDirty: true },
                            )
                          }
                        />
                      }
                      label={widget.label}
                    />
                  ))}
                </Box>
                {index < GROUPS.length - 1 && <Divider sx={{ mt: 2 }} />}
              </Box>
            );
          })}
        </Paper>
        <Paper
          component="section"
          variant="outlined"
          sx={{ p: { xs: 2.5, md: 4 }, mb: 3 }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            sx={{ justifyContent: "space-between", gap: 1, mb: 1 }}
          >
            <Typography variant="h2">Arquivos guardados</Typography>
            <Typography sx={{ fontWeight: 700 }}>
              {storageLabel(preferencesQuery.data.storageBytes ?? 0)} utilizados
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Inclui originais, prévias e arquivos mantidos no histórico.
          </Typography>
          <Typography variant="body2" sx={{ mt: 2 }}>
            JPG, JPEG, PNG e WebP: até 10 MB por arquivo. HEIC e HEIF: até 15
            MB. PDF: até 20 MB.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Fotos de referência são compactadas. Documentos e comprovantes
            preservam o original.
          </Typography>
        </Paper>
        <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 4 }}>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? "Salvando…" : "Salvar configurações"}
          </Button>
        </Stack>
      </Box>
    </>
  );
}
