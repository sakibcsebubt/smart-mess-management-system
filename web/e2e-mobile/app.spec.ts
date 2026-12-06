import { expect, test, type Page } from "@playwright/test";

const shots = process.env.SHOTS ?? "test-results/shots";
const shot = async (page: Page, name: string) => { await expect(page.getByLabel("Loading")).toHaveCount(0); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/app-${name}.png` }); };
const tap = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first().click();
const tab = (page: Page, name: string) => page.getByRole("tab", { name }).click();
const fill = (page: Page, label: string, value: string) => page.getByRole("textbox", { name: label, exact: true }).filter({ visible: true }).first().fill(value);

async function signIn(page: Page, username: string, password: string) {
  await page.goto("/");
  await fill(page, "Username", username);
  await fill(page, "Password", password);
  await shot(page, "login");
  await tap(page, "Sign in");
  await expect(page.getByText("Remaining bazar balance")).toBeVisible();
}

test("owner runs the mess from the phone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page, "owner", process.env.OWNER_PASSWORD!);
  await shot(page, "owner-dashboard");

  await tab(page, "Meals");
  await tap(page, "More Dinner for Jamal Hossain");
  await expect(page.getByText("Changed, not saved")).toBeVisible();
  await shot(page, "owner-meals");
  await tap(page, "Save meals");
  await expect(page.getByText("Meals saved")).toBeVisible();

  await tab(page, "Bazar");
  await tap(page, "Add bazar");
  await fill(page, "Item name", "Mango");
  await fill(page, "Quantity", "2");
  await fill(page, "Unit price", "120.50");
  await shot(page, "owner-bazar-form");
  await tap(page, "Save");
  await expect(page.getByText("Mango").filter({ visible: true }).first()).toBeVisible();
  await shot(page, "owner-bazar");

  await tab(page, "Members");
  await shot(page, "owner-members");
  await tap(page, "Sakib Hasan 01712345670");
  await shot(page, "owner-member");
  await page.goBack();

  await tab(page, "More");
  await shot(page, "owner-more");
  await tap(page, "Bazar deposits");
  await tap(page, "Record deposit");
  await tap(page, "Member, Choose a member");
  await tap(page, "Karim Ahmed");
  await fill(page, "Amount", "450");
  await tap(page, "Save");
  await expect(page.getByText("Recorded")).toBeVisible();
  await shot(page, "owner-deposits");
  await page.goBack();

  for (const [item, name] of [["House rent", "rent"], ["Khala bill", "khala"], ["Utility & expenses", "utility"], ["Payments", "payments"], ["Monthly settlement", "settlement"], ["Activity logs", "activity"]]) {
    await tap(page, item);
    await shot(page, `owner-${name}`);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await page.goBack();
  }
  expect(errors).toEqual([]);
});

test("member checks their own money", async ({ page }) => {
  await signIn(page, "sakib", process.env.DEMO_PASSWORD!);
  await expect(page.getByRole("tab", { name: "Members" })).toHaveCount(0);
  await shot(page, "member-dashboard");
  for (const name of ["My Meals", "My Expenses", "Payments"]) {
    await tab(page, name);
    await shot(page, `member-${name.toLowerCase().replace(" ", "-")}`);
  }
  await tab(page, "More");
  await tap(page, "Monthly statement");
  await shot(page, "member-statement");
  await page.goBack();
  await page.reload();
  await expect(page.getByRole("tab", { name: "My Meals" })).toBeVisible(); // Still signed in.
  await tab(page, "More");
  await tap(page, "Sign out");
  await tap(page.getByRole("dialog") as unknown as Page, "Sign out").catch(() => tap(page, "Sign out"));
  await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible();
});
