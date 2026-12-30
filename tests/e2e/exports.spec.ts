import { expect, test } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readSheet } from "read-excel-file/node";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

test("exporta PDF e Excel da lista filtrada no desktop e no celular", async ({
  page,
}) => {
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
  };
  const token = `Exportação ${Date.now()}`;
  const supplierResponse = await page.request.post("/api/v1/fornecedores", {
    headers,
    data: { name: "Ateliê da Ana", phone: "(21) 99100-4000" },
  });
  expect(supplierResponse.status()).toBe(201);
  const supplier = await supplierResponse.json();
  const categoryResponse = await page.request.post("/api/v1/categorias", {
    headers,
    data: { name: token },
  });
  expect(categoryResponse.status()).toBe(201);
  const category = await categoryResponse.json();
  for (const [name, amount, linked] of [
    ["Decoração", 123456, true],
    ["Lembranças", 5001, true],
    ["FORA DO FILTRO", 999999, false],
  ] as const) {
    const response = await page.request.post("/api/v1/itens", {
      headers: { ...headers, "idempotency-key": crypto.randomUUID() },
      data: {
        name: `${token} ${name}`,
        type: "product",
        quantity: 1,
        unitAmount: amount,
        mode: "unscheduled",
        ...(linked ? { categoryId: category.id, supplierId: supplier.id } : {}),
      },
    });
    expect(response.status()).toBe(201);
  }
  const params = new URLSearchParams({
    q: token,
    categoryId: category.id,
    supplierId: supplier.id,
  });
  await page.goto(`/itens?${params}`);
  const button = page.getByRole("button", { name: "Exportar", exact: true });
  await expect(button).toBeEnabled();
  await button.click();
  await page.screenshot({
    path: ".impeccable/review/exports/desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  const pdfDownload = page.waitForEvent("download");
  await page
    .getByRole("menuitem", { name: "Exportar PDF", exact: true })
    .click();
  const pdf = await pdfDownload;
  expect(pdf.suggestedFilename()).toMatch(
    /^servicos-e-produtos-\d{4}-\d{2}-\d{2}\.pdf$/,
  );
  const pdfPath = ".impeccable/review/exports/servicos-e-produtos.pdf";
  await pdf.saveAs(pdfPath);
  const task = getDocument({
    data: new Uint8Array(await readFile(pdfPath)),
    useSystemFonts: true,
  });
  const document = await task.promise;
  try {
    const firstPage = await document.getPage(1);
    const text = (await firstPage.getTextContent()).items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");
    expect(text).toContain(`${token} Decoração`);
    expect(text).toContain(`${token} Lembranças`);
    expect(text).not.toContain("FORA DO FILTRO");
    expect(text).toContain("1.284,57");
    const viewport = firstPage.getViewport({ scale: 1.5 });
    const factory = document.canvasFactory as {
      create(
        width: number,
        height: number,
      ): { canvas: { toBuffer(type: string): Buffer }; context: object };
    };
    const canvas = factory.create(viewport.width, viewport.height);
    await firstPage.render({
      canvasContext: canvas.context,
      viewport,
    } as Parameters<typeof firstPage.render>[0]).promise;
    await mkdir(".impeccable/review/exports", { recursive: true });
    await writeFile(
      ".impeccable/review/exports/pdf-preview.png",
      canvas.canvas.toBuffer("image/png"),
    );
  } finally {
    await task.destroy();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(button).toBeEnabled();
  await button.click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: ".impeccable/review/exports/mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  const excelDownload = page.waitForEvent("download");
  await page
    .getByRole("menuitem", { name: "Exportar Excel (.xlsx)", exact: true })
    .click();
  const excel = await excelDownload;
  expect(excel.suggestedFilename()).toMatch(/\.xlsx$/);
  const excelPath = ".impeccable/review/exports/servicos-e-produtos.xlsx";
  await excel.saveAs(excelPath);
  const rows = await readSheet(excelPath);
  expect(rows.find((row) => row[0] === `${token} Decoração`)?.slice(6)).toEqual(
    [1234.56, 0, 1234.56],
  );
  expect(
    rows.find((row) => row[0] === `${token} Lembranças`)?.slice(6),
  ).toEqual([50.01, 0, 50.01]);
  expect(rows.at(-1)?.slice(6)).toEqual([1284.57, 0, 1284.57]);
  expect(JSON.stringify(rows)).not.toContain("FORA DO FILTRO");
  await page.evaluate(() => {
    const createElement = document.createElement.bind(document);
    document.createElement = ((
      ...args: Parameters<typeof document.createElement>
    ) => {
      const node = createElement(...args);
      if (args[0] === "a")
        node.click = () => {
          throw new Error("Download indisponível no teste");
        };
      return node;
    }) as typeof document.createElement;
  });
  await button.click();
  await page
    .getByRole("menuitem", { name: "Exportar PDF", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Não foi possível exportar." }),
  ).toBeVisible();
  await expect(button).toBeEnabled();
  await page
    .getByRole("textbox", { name: "Buscar item", exact: true })
    .fill(`${token} inexistente`);
  await expect(button).toBeDisabled();
});
