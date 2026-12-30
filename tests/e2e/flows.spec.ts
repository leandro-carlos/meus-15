import sharp from "sharp";
import { test, expect, type Page } from "@playwright/test";

async function login(page: Page) {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "E-mail", exact: true })
    .fill("browser@example.test");
  await page
    .locator('input[autocomplete="current-password"]')
    .fill(process.env.BROWSER_TEST_PASSWORD ?? "Browser-tests-only-15!");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Seu grande dia começa aqui.",
  );
}
async function choose(page: Page, label: string, value: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}
async function createAutomatic(page: Page, name: string, amount: string) {
  await page.goto("/itens/novo");
  await page.getByLabel("Nome do serviço ou produto").fill(name);
  await page.getByLabel("Valor unitário (R$)").fill(amount);
  await choose(page, "Modalidade de pagamento", "Parcelamento automático");
  await page.getByLabel("Quantidade de parcelas").fill("3");
  await page.getByLabel("Primeiro vencimento").fill("2027-01-31");
  await page.getByRole("button", { name: "Salvar item", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  return page.url().split("/").at(-1)!;
}
async function itemData(page: Page, id: string) {
  return (await page.request.get(`/api/v1/itens/${id}`)).json();
}
async function pay(page: Page, amount: string) {
  await page
    .getByRole("button", { name: "Registrar pagamento", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Valor pago (R$)").fill(amount);
  return dialog;
}

async function capture(page: Page, name: string) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: `.impeccable/review/${name}.png`,
    fullPage: true,
    animations: "disabled",
  });
}

test("pagamento distribuído, vencimento removido, correção, exclusão e comprovante privado", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await login(page);
  const id = await createAutomatic(
    page,
    `Fotografia · teste ${Date.now()}`,
    "1500,00",
  );
  const dialog = await pay(page, "1200,00");
  await expect(dialog.getByLabel("Aplicar à parcela 1 (R$)")).toHaveValue(
    "500,00",
  );
  await expect(dialog.getByLabel("Aplicar à parcela 2 (R$)")).toHaveValue(
    "500,00",
  );
  await expect(dialog.getByLabel("Aplicar à parcela 3 (R$)")).toHaveValue(
    "200,00",
  );
  await dialog
    .getByRole("button", { name: "Confirmar pagamento", exact: true })
    .click();
  await expect(
    dialog.getByRole("heading", { name: "Pagamento salvo" }),
  ).toBeVisible();
  const png = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "#aaccff" },
  })
    .png()
    .toBuffer();
  await dialog.locator('input[type="file"][multiple]').setInputFiles({
    name: "comprovante-teste.png",
    mimeType: "image/png",
    buffer: png,
  });
  await dialog
    .getByRole("button", { name: "Enviar arquivos pendentes" })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Visualizar", exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Concluir", exact: true }).click();
  const paid = await itemData(page, id);
  expect(paid.payments).toHaveLength(1);
  expect(paid.payments[0].amount).toBe(120000);
  expect(
    paid.payments[0].allocations.map((part: { amount: number }) => part.amount),
  ).toEqual([50000, 50000, 20000]);
  await page
    .getByRole("button", { name: "Remover vencimento", exact: true })
    .last()
    .click();
  await expect
    .poll(async () => (await itemData(page, id)).installments[2].dueDate)
    .toBeNull();
  expect((await itemData(page, id)).payments).toEqual(paid.payments);
  await page
    .getByRole("tab", { name: "Pagamentos e histórico", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Corrigir pagamento", exact: true })
    .click();
  await page.getByRole("dialog").getByLabel("Valor pago (R$)").fill("150,00");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Salvar correção", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Concluir", exact: true })
    .click();
  expect((await itemData(page, id)).payments[0].amount).toBe(15000);
  await page
    .getByRole("button", { name: "Excluir pagamento", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Excluir pagamento", exact: true })
    .click();
  await expect
    .poll(async () => Boolean((await itemData(page, id)).payments[0].deletedAt))
    .toBe(true);
  const final = await itemData(page, id);
  expect(final.payments[0].history).toHaveLength(2);
  const files = await (
    await page.request.get(`/api/v1/anexos?itemId=${id}`)
  ).json();
  expect(files).toHaveLength(1);
  expect(
    (await page.request.get(`/api/v1/anexos/${files[0].id}/conteudo`)).status(),
  ).toBe(200);
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Entrar", exact: true }),
  ).toBeVisible();
  expect(
    (await page.request.get(`/api/v1/anexos/${files[0].id}/conteudo`)).status(),
  ).toBe(401);
  expect(errors).toEqual([]);
});

test("renegociação editável, cancelamento e devolução recebida sem dívida residual", async ({
  page,
}) => {
  await login(page);
  const id = await createAutomatic(
    page,
    `Decoração · teste ${Date.now()}`,
    "6000,00",
  );
  await page.getByRole("tab", { name: "Ajustes", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar ajuste" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Valor do ajuste (R$)").fill("600,00");
  await dialog
    .getByRole("textbox", { name: "Motivo", exact: true })
    .fill("Desconto de negociação — teste");
  await dialog.getByRole("button", { name: "Revisar proposta" }).click();
  for (let index = 1; index <= 3; index++)
    await expect(dialog.getByLabel(`Parcela ${index} (R$)`)).toHaveValue(
      "1800,00",
    );
  await dialog.getByRole("button", { name: "Confirmar ajuste" }).click();
  await expect(dialog).not.toBeVisible();
  const adjusted = await itemData(page, id);
  expect(adjusted.originalAmount).toBe(600000);
  expect(
    adjusted.installments.map((part: { amount: number }) => part.amount),
  ).toEqual([180000, 180000, 180000]);
  await pay(page, "1000,00");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirmar pagamento" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Concluir" })
    .click();
  await page
    .getByRole("button", { name: "Cancelar contratação", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Motivo", exact: true })
    .fill("Cancelamento de teste");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirmar cancelamento" })
    .click();
  await page
    .getByRole("button", { name: "Registrar devolução recebida" })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Valor devolvido (R$)")
    .fill("600,00");
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Motivo", exact: true })
    .fill("Pix recebido — teste");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Registrar devolução", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Concluir" })
    .click();
  const cancelled = await itemData(page, id);
  expect(cancelled.status).toBe("cancelled");
  expect(cancelled.refunds[0].amount).toBe(60000);
  expect(
    cancelled.installments.every(
      (part: { cancelled: boolean }) => part.cancelled,
    ),
  ).toBe(true);
  await expect(
    page.getByText("R$ 400,00", { exact: true }).first(),
  ).toBeVisible();
});

test("celular: cadastro sem vínculos, configurações persistidas, tema e filtros", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Configurações", exact: true })
    .click();
  await page.getByLabel("Nome da aniversariante").fill("Álbum de teste");
  await page.getByLabel("Data da festa", { exact: true }).fill("2027-05-15");
  await page.getByLabel("Antecedência dos avisos").fill("15");
  await choose(page, "Tema", "Escuro");
  await page
    .getByRole("checkbox", { name: "Gastos por categoria", exact: true })
    .uncheck();
  await page.getByRole("button", { name: "Salvar configurações" }).click();
  await expect(page.getByText("As configurações foram salvas.")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Tema", exact: true }),
  ).toHaveText("Escuro");
  await expect(
    page.getByRole("checkbox", { name: "Gastos por categoria", exact: true }),
  ).not.toBeChecked();
  const settings = await (
    await page.request.get("/api/v1/preferencias")
  ).json();
  expect(settings.theme).toBe("dark");
  expect(settings.noticeDays).toBe(15);
  await page.goto("/itens/novo");
  const name = `Lembrancinhas · teste ${Date.now()}`;
  await choose(page, "Tipo", "Produto");
  await page.getByLabel("Nome do serviço ou produto").fill(name);
  await page
    .getByRole("spinbutton", { name: "Quantidade", exact: true })
    .fill("150");
  await page.getByLabel("Valor unitário (R$)").fill("12,00");
  await page.getByRole("button", { name: "Salvar item", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const id = page.url().split("/").at(-1)!;
  const item = await itemData(page, id);
  expect(item.originalAmount).toBe(180000);
  expect(item.categoryId).toBeNull();
  expect(item.supplierId).toBeNull();
  await page.goto("/itens?categoryId=none");
  await expect(page.getByText(name, { exact: true }).last()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await createAutomatic(page, `Buffet · teste ${Date.now()}`, "900,00");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("#upcoming-list > li")).toHaveCount(3);
  await page.getByRole("button", { name: /Mostrar todos/ }).click();
  expect(await page.locator("#upcoming-list > li").count()).toBeGreaterThan(3);
  await page
    .getByRole("button", { name: "Mostrar menos", exact: true })
    .click();
  await expect(page.locator("#upcoming-list > li")).toHaveCount(3);
  await capture(page, "mobile-dark");
  const balanceBox = await page
    .getByText("Falta pagar", { exact: true })
    .locator("..")
    .boundingBox();
  const upcomingBox = await page
    .getByRole("heading", { name: "Próximos compromissos", exact: true })
    .boundingBox();
  const chartControl = await page
    .locator("summary")
    .filter({ hasText: "Ver valores do gráfico" })
    .first()
    .boundingBox();
  expect(balanceBox!.y + balanceBox!.height).toBeLessThanOrEqual(844);
  expect(upcomingBox!.y + upcomingBox!.height).toBeLessThanOrEqual(844);
  expect(chartControl!.height).toBeGreaterThanOrEqual(44);
  await page.goto("/configuracoes");
  await choose(page, "Tema", "Claro");
  await page
    .getByRole("checkbox", { name: "Gastos por categoria", exact: true })
    .check();
  await page.getByRole("button", { name: "Salvar configurações" }).click();
  await expect(page.getByText("As configurações foram salvas.")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await capture(page, "mobile");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await capture(page, "desktop");
});

test("fornecedor rápido, crédito exclusivo e excedente somente com confirmação", async ({
  page,
}) => {
  await login(page);
  await page.goto("/itens/novo");
  const before = await (await page.request.get("/api/v1/itens")).json();
  await page
    .getByLabel("Nome do serviço ou produto")
    .fill(`Vestido · teste ${Date.now()}`);
  await page.getByLabel("Valor unitário (R$)").fill("3000,00");
  await page
    .getByRole("button", { name: "Cadastrar fornecedor agora" })
    .click();
  const supplier = `Ateliê · teste ${Date.now()}`;
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome do fornecedor ou empresa").fill(supplier);
  await dialog.getByLabel("CPF ou CNPJ").fill("12ABC34501DE35");
  await dialog.getByLabel("Nome do fornecedor ou empresa").press("Enter");
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Fornecedor", exact: true }),
  ).toHaveText(supplier);
  expect((await (await page.request.get("/api/v1/itens")).json()).length).toBe(
    before.length,
  );
  await choose(page, "Forma de pagamento", "Cartão de crédito");
  await choose(
    page,
    "Como contabilizar o cartão de crédito",
    "Valor integral pago na compra",
  );
  await page.getByRole("button", { name: "Salvar item", exact: true }).click();
  await expect(page).toHaveURL(/\/itens\/[a-f0-9-]+$/);
  const full = await itemData(page, page.url().split("/").at(-1)!);
  expect(full.payments).toHaveLength(1);
  expect(full.payments[0].amount).toBe(300000);
  expect(full.creditTreatment).toBe("full");

  await page.goto("/itens/novo");
  await page
    .getByLabel("Nome do serviço ou produto")
    .fill(`Audiovisual · teste ${Date.now()}`);
  await page.getByLabel("Valor unitário (R$)").fill("3000,00");
  await choose(page, "Modalidade de pagamento", "Parcelamento automático");
  await page.getByLabel("Quantidade de parcelas").fill("10");
  await page.getByLabel("Primeiro vencimento").fill("2027-01-31");
  await choose(page, "Forma de pagamento", "Cartão de crédito");
  await choose(
    page,
    "Como contabilizar o cartão de crédito",
    "Somente as parcelas quitadas",
  );
  await page.getByRole("button", { name: "Salvar item", exact: true }).click();
  await expect(page).toHaveURL(/\/itens\/[a-f0-9-]+$/);
  const id = page.url().split("/").at(-1)!;
  const monthly = await itemData(page, id);
  expect(monthly.payments).toHaveLength(0);
  expect(monthly.installments).toHaveLength(10);
  expect(
    monthly.installments.every(
      (part: { amount: number }) => part.amount === 30000,
    ),
  ).toBe(true);
  const payment = await pay(page, "3001,00");
  await payment
    .getByRole("button", { name: "Confirmar pagamento", exact: true })
    .click();
  expect((await itemData(page, id)).payments).toHaveLength(0);
  await payment
    .getByRole("checkbox", { name: "Confirmo o acréscimo ao contrato" })
    .check();
  await payment
    .getByLabel("Justificativa do acréscimo")
    .fill("Acréscimo confirmado — teste");
  await payment
    .getByRole("button", { name: "Confirmar pagamento", exact: true })
    .click();
  await payment.getByRole("button", { name: "Concluir", exact: true }).click();
  const excess = await itemData(page, id);
  expect(excess.payments).toHaveLength(1);
  expect(excess.payments[0].amount).toBe(300100);
  expect(excess.adjustments[0].amount).toBe(100);
});
