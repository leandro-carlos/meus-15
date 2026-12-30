import { expect, test } from "@playwright/test";

test("contatos exibem SVG e valores cadastrados nas duas telas, sem perder links ou cópia", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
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
  const session = await (await page.request.get("/api/v1/sessao")).json();
  const headers = {
    origin: "http://localhost:5174",
    "x-csrf-token": session.csrfToken,
    "idempotency-key": crypto.randomUUID(),
  };
  const supplierResponse = await page.request.post("/api/v1/fornecedores", {
    headers,
    data: {
      name: `Contatos SVG · teste ${Date.now()}`,
      phone: "(21) 99100-4000",
      instagram: "@leandrocarlos",
      pixKey: "21991004000",
    },
  });
  expect(supplierResponse.status()).toBe(201);
  const supplier = await supplierResponse.json();
  const itemResponse = await page.request.post("/api/v1/itens", {
    headers: { ...headers, "idempotency-key": crypto.randomUUID() },
    data: {
      name: `Serviço SVG · teste ${Date.now()}`,
      type: "service",
      quantity: 1,
      unitAmount: 10000,
      mode: "unscheduled",
      supplierId: supplier.id,
    },
  });
  expect(itemResponse.status()).toBe(201);
  const item = await itemResponse.json();
  await page.goto(`/itens/${item.id}`);
  const instagram = page.getByRole("link", {
    name: "Instagram: @leandrocarlos",
    exact: true,
  });
  await expect(instagram).toHaveText("@leandrocarlos");
  await expect(
    instagram.locator('svg[data-testid="InstagramIcon"]'),
  ).toHaveCount(1);
  await expect(instagram).toHaveAttribute(
    "href",
    "https://www.instagram.com/leandrocarlos/",
  );
  const whatsapp = page.getByRole("link", {
    name: "WhatsApp: (21) 99100-4000",
    exact: true,
  });
  await expect(whatsapp).toHaveText("(21) 99100-4000");
  await expect(whatsapp.locator('svg[data-testid="WhatsAppIcon"]')).toHaveCount(
    1,
  );
  await expect(whatsapp).toHaveAttribute("href", "https://wa.me/5521991004000");
  const pix = page.getByRole("button", {
    name: "Copiar chave Pix: 21991004000",
    exact: true,
  });
  await expect(pix).toHaveText("21991004000");
  await expect(pix.locator('svg[data-testid="PixIcon"]')).toHaveCount(1);
  await expect(
    pix.locator('svg[data-testid="ContentCopyOutlinedIcon"]'),
  ).toHaveCount(1);
  const originalTop = await page
    .getByText("Original", { exact: true })
    .evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
  await pix.click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("21991004000");
  await expect(
    page.getByText("Chave Pix copiada.", { exact: true }),
  ).toBeVisible();
  const toast = page
    .getByRole("alert")
    .filter({ hasText: "Chave Pix copiada." });
  const viewport = page.viewportSize()!;
  await expect
    .poll(async () => {
      const box = await toast.boundingBox();
      return (
        !!box &&
        box.x > viewport.width / 2 &&
        box.y > viewport.height / 2 &&
        viewport.width - box.x - box.width <= 32 &&
        viewport.height - box.y - box.height <= 32
      );
    })
    .toBe(true);
  expect(
    await page
      .getByText("Original", { exact: true })
      .evaluate((node) => node.getBoundingClientRect().top + window.scrollY),
  ).toBe(originalTop);
  await page.screenshot({
    path: ".impeccable/review/contacts-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await toast
    .getByRole("button", { name: "Fechar notificação", exact: true })
    .click();
  await expect(toast).not.toBeVisible();
  await pix.click();
  await expect(toast).toBeVisible();
  await expect(toast).not.toBeVisible({ timeout: 8000 });
  await page
    .getByRole("link", { name: "Voltar para serviços e produtos", exact: true })
    .click();
  await expect(page).toHaveURL(/\/itens$/);

  const longKey = "financeiro.fornecedor.exemplo@example.com";
  const changed = await page.request.patch(
    `/api/v1/fornecedores/${supplier.id}`,
    {
      headers,
      data: {
        instagram: "https://www.instagram.com/leandrocarlos/",
        pixKey: longKey,
      },
    },
  );
  expect(changed.status()).toBe(200);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fornecedores");
  const card = page
    .getByRole("heading", { name: supplier.name, exact: true })
    .locator("..");
  await expect(
    card.getByRole("link", { name: "Instagram: @leandrocarlos", exact: true }),
  ).toHaveText("@leandrocarlos");
  await expect(
    card
      .getByRole("link", { name: "WhatsApp: (21) 99100-4000", exact: true })
      .locator("svg"),
  ).toHaveCount(1);
  await card
    .getByRole("button", { name: `Copiar chave Pix: ${longKey}`, exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(longKey);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await card.screenshot({
    path: ".impeccable/review/contacts-mobile.png",
    animations: "disabled",
  });
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error("Clipboard unavailable in test");
    };
  });
  await card
    .getByRole("button", { name: `Copiar chave Pix: ${longKey}`, exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Não foi possível copiar." }),
  ).toBeVisible();
});
