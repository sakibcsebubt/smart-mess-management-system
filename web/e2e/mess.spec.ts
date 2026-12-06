import { expect, test, type Page } from "@playwright/test";

// Runs against a mess filled by scripts/seed-demo.mjs.
const ownerPassword = process.env.OWNER_PASSWORD!;
const memberPassword = process.env.DEMO_PASSWORD!;
const shots = process.env.SHOTS ?? "test-results/shots";

async function signIn(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

const settled = async (page: Page) => {
  await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
};
const shot = async (page: Page, name: string) => { await settled(page); await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); };

test("owner records a day and sees it in the totals", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("409")) errors.push(m.text()); });
  await signIn(page, "owner", ownerPassword);
  const cookies = await page.context().cookies();
  expect(cookies.find((c) => c.name === "mess_session")?.httpOnly).toBe(true);

  // Meals
  await page.getByRole("link", { name: "Daily Meals" }).click();
  const lunch = page.getByLabel("Lunch for Rahim Uddin", { exact: true });
  await lunch.fill("2.5");
  await page.getByRole("button", { name: "Save meals" }).click();
  await expect(page.getByText("Meals saved")).toBeVisible();
  await page.reload();
  await expect(lunch).toHaveValue("2.5");

  // Bazar with two items
  await page.getByRole("link", { name: "Bazar Management" }).click();
  await page.getByRole("button", { name: "Add bazar" }).click();
  await page.getByLabel("Item 1 name").fill("Beef");
  await page.getByLabel("Quantity").fill("1.5");
  await page.getByLabel("Unit price").fill("780");
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("Item 2 name").fill("Salt");
  await page.getByLabel("Unit price").nth(1).fill("40");
  await expect(page.getByRole("dialog").getByText("Total ৳1,210")).toBeVisible();
  await page.screenshot({ path: `${shots}/bazar-form.png` });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Bazar added")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Beef" })).toBeVisible();

  // The same deposit twice needs a confirmation
  await page.getByRole("link", { name: "Bazar Deposits", exact: true }).click();
  for (const again of [false, true]) {
    await page.getByRole("button", { name: "Record deposit" }).click();
    await page.getByRole("combobox", { name: "Member", exact: true }).first().selectOption({ label: "Karim Ahmed" });
    await page.getByRole("spinbutton", { name: "Amount" }).fill("777");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    if (again) {
      await expect(page.getByRole("heading", { name: "Record it again?" })).toBeVisible();
      await page.getByRole("button", { name: "Cancel" }).last().click();
      await page.getByRole("button", { name: "Cancel" }).click();
    } else await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(page.getByRole("cell", { name: "৳777" })).toHaveCount(1);

  // Custom sharing must add up
  await page.getByRole("link", { name: "Utility & Expenses" }).click();
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByLabel("Category").selectOption({ label: "Water" });
  await page.getByRole("spinbutton", { name: "Amount" }).fill("100");
  await page.getByLabel("Sharing").selectOption("Custom");
  await page.getByRole("button", { name: "Start from equal shares" }).click();
  await expect(page.getByText("Adds up")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Added", { exact: true })).toBeVisible();

  // Deleting needs a reason and is logged
  await page.getByRole("link", { name: "Bazar Management" }).click();
  await page.getByRole("button", { name: "Delete bazar" }).first().click();
  await page.getByLabel("Reason").fill("Entered by mistake");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Beef" })).toHaveCount(0);
  await page.getByRole("link", { name: "Activity Logs" }).click();
  await expect(page.getByText("Reason: Entered by mistake")).toBeVisible();
  expect(errors).toEqual([]);
});

test("owner can reopen and close last month", async ({ page }) => {
  await signIn(page, "owner", ownerPassword);
  await page.getByRole("link", { name: "Monthly Settlement" }).click();
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page.getByText("These figures are final.")).toBeVisible();
  await page.getByRole("button", { name: "Reopen month" }).click();
  await page.getByLabel("Reason").fill("Check a bill");
  await page.getByRole("dialog").getByRole("button", { name: "Reopen month" }).click();
  await expect(page.getByText("Everything is ready.")).toBeVisible();
  await page.getByRole("button", { name: "Close month" }).click();
  await page.screenshot({ path: `${shots}/close-dialog.png` });
  await page.getByRole("dialog").getByRole("button", { name: "Close month" }).click();
  await expect(page.getByText("These figures are final.")).toBeVisible();
});

test("owner exports reports", async ({ page }) => {
  await signIn(page, "owner", ownerPassword);
  await page.getByRole("link", { name: "Reports" }).click();
  await settled(page);
  for (const [name, file] of [["PDF", "settlement.pdf"], ["Excel", "settlement.xlsx"]]) {
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name }).click();
    expect((await download).suggestedFilename()).toBe(file);
  }
});

test("member sees only their own pages", async ({ page }) => {
  await signIn(page, "sakib", memberPassword);
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await page.goto("/settlement");
  await expect(page).toHaveURL(/dashboard/);
  expect((await page.request.get("/api/members")).status()).toBe(403);
  for (const path of ["meals", "expenses", "deposits", "payments", "statement"]) {
    await page.goto(`/my/${path}`);
    await shot(page, `member-${path}`);
    await expect(page.getByRole("alert").filter({ hasText: /S/ })).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login/);
});

const ownerPages = ["dashboard", "members", "members/1", "meals", "bazar", "deposits", "meal-rate", "rent", "khala", "utilities", "payments", "settlement", "reports", "activity", "settings", "notifications", "account"];
for (const [name, options] of Object.entries({
  desktop: { viewport: { width: 1366, height: 850 } },
  phone: { viewport: { width: 375, height: 780 }, hasTouch: true },
  dark: { viewport: { width: 1366, height: 850 }, colorScheme: "dark" as const },
})) {
  test.describe(name, () => {
    test.use(options);
    test("every owner page fits the screen", async ({ page }) => {
      await page.goto("/login");
      await shot(page, `${name}-login`);
      await signIn(page, "owner", ownerPassword);
      for (const path of ownerPages) {
        await page.goto(`/${path}`);
        await shot(page, `${name}-${path.replace("/", "-")}`);
        await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
      }
    });
  });
}
