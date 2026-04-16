import { chromium } from "playwright";

const FRONTEND_URL = process.env.E2E_FRONTEND_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@clipperos.test";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "password";

function log(step, message) {
  console.log(`[${step}] ${message}`);
}

function buildApiPattern(pathRegex) {
  return new RegExp(`http://(?:127\\.0\\.0\\.1|localhost):8000/api/${pathRegex}`);
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    log("1", "Open login page");
    await page.goto(`${FRONTEND_URL}/auth`, { waitUntil: "networkidle" });

    log("2", "Login as admin from UI");
    await page.fill('input[type="email"]', ADMIN_EMAIL);
    await page.fill('input[type="password"]', ADMIN_PASSWORD);
    await Promise.all([page.waitForURL("**/admin", { timeout: 15000 }), page.getByRole("button", { name: "Sign In" }).click()]);
    log("2", `Login success, current url: ${page.url()}`);

    log("3", "Check admin bookings page and perform delete action");
    await page.goto(`${FRONTEND_URL}/admin/bookings`, { waitUntil: "networkidle" });
    await page.getByText("Booking Management").waitFor({ timeout: 15000 });

    const deleteButtons = page.getByRole("button", { name: /Delete/i });
    const beforeDeleteCount = await deleteButtons.count();
    if (beforeDeleteCount < 1) {
      throw new Error("No booking rows available to test delete flow.");
    }

    page.once("dialog", async (dialog) => {
      await dialog.accept();
    });

    const deleteResponsePromise = page.waitForResponse(
      (response) => {
        return buildApiPattern("bookings/\\d+$").test(response.url()) && response.request().method() === "DELETE" && response.status() === 204;
      },
      { timeout: 15000 },
    );

    await deleteButtons.first().click();
    await deleteResponsePromise;
    await page.waitForTimeout(500);

    const afterDeleteCount = await deleteButtons.count();
    if (afterDeleteCount >= beforeDeleteCount) {
      throw new Error("Booking delete action was triggered, but the row list did not decrease.");
    }
    log("3", `Booking delete success (${beforeDeleteCount} -> ${afterDeleteCount})`);

    log("4", "Check inventory page and perform restock via prompt dialog");
    await page.goto(`${FRONTEND_URL}/admin/inventory`, { waitUntil: "networkidle" });
    await page.getByText("Inventory Management").waitFor({ timeout: 15000 });

    const restockButtons = page.getByRole("button", { name: /Restock/i });
    if ((await restockButtons.count()) < 1) {
      throw new Error("No product rows available to test restock flow.");
    }

    page.once("dialog", async (dialog) => {
      if (dialog.type() === "prompt") {
        await dialog.accept("1");
      } else {
        await dialog.accept();
      }
    });

    const restockResponsePromise = page.waitForResponse(
      (response) => {
        return buildApiPattern("products/\\d+$").test(response.url()) && response.request().method() === "PATCH" && response.status() === 200;
      },
      { timeout: 15000 },
    );

    await restockButtons.first().click();
    await restockResponsePromise;
    log("4", "Inventory restock success");

    log("5", "Check promotions page and toggle promotion status then restore");
    await page.goto(`${FRONTEND_URL}/admin/promotions`, { waitUntil: "networkidle" });
    await page.getByText("Promotions & Loyalty").waitFor({ timeout: 15000 });

    const toggleButtonLocator = page.locator('button:has-text("Deactivate"), button:has-text("Activate")').first();
    const initialToggleLabel = (await toggleButtonLocator.innerText()).trim();

    const toggleResponsePromise = page.waitForResponse(
      (response) => {
        return buildApiPattern("promotions/\\d+$").test(response.url()) && response.request().method() === "PATCH" && response.status() === 200;
      },
      { timeout: 15000 },
    );

    await toggleButtonLocator.click();
    await toggleResponsePromise;
    await page.waitForTimeout(300);

    const updatedToggleLabel = (await page.locator('button:has-text("Deactivate"), button:has-text("Activate")').first().innerText()).trim();
    if (updatedToggleLabel === initialToggleLabel) {
      throw new Error("Promotion toggle button label did not change after update.");
    }

    const restoreResponsePromise = page.waitForResponse(
      (response) => {
        return buildApiPattern("promotions/\\d+$").test(response.url()) && response.request().method() === "PATCH" && response.status() === 200;
      },
      { timeout: 15000 },
    );

    await page.locator('button:has-text("Deactivate"), button:has-text("Activate")').first().click();
    await restoreResponsePromise;
    await page.waitForTimeout(300);

    const restoredToggleLabel = (await page.locator('button:has-text("Deactivate"), button:has-text("Activate")').first().innerText()).trim();
    if (restoredToggleLabel !== initialToggleLabel) {
      throw new Error("Promotion status was not restored to initial state.");
    }
    log("5", "Promotion toggle success and restored");

    log("6", "Check POS page and complete checkout from UI");
    await page.goto(`${FRONTEND_URL}/admin/pos`, { waitUntil: "networkidle" });
    await page.getByText("Current Transaction").waitFor({ timeout: 15000 });

    const customerInput = page.getByPlaceholder("Cari customer by nama/telepon/member code...");
    await customerInput.fill("John");
    const customerSuggestion = page.locator("div.font-medium.text-zinc-900").first();
    if ((await customerSuggestion.count()) > 0) {
      await customerSuggestion.click();
    }

    const itemCards = page.locator("button.text-left.transition");
    if ((await itemCards.count()) < 1) {
      throw new Error("No service/product cards available on POS page.");
    }

    await itemCards.first().click();
    await page.getByRole("button", { name: "Products" }).click();

    const productCards = page.locator("button.text-left.transition");
    if ((await productCards.count()) < 1) {
      throw new Error("No product cards available after switching to Products tab.");
    }
    await productCards.first().click();

    await page.getByRole("button", { name: /Cash/i }).click();

    const saleResponsePromise = page.waitForResponse(
      (response) => {
        return buildApiPattern("sales$").test(response.url()) && response.request().method() === "POST" && response.status() === 201;
      },
      { timeout: 15000 },
    );

    await page.getByRole("button", { name: "Complete Transaction" }).click();
    await saleResponsePromise;
    await page.getByText("Transaksi berhasil. No:").waitFor({ timeout: 15000 });
    log("6", "POS checkout success");

    log("DONE", "All requested UI flows passed.");
  } catch (error) {
    await page.screenshot({ path: "ui-flow-failure.png", fullPage: true });
    throw error;
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error("UI_FLOW_FAILED", error instanceof Error ? error.message : error);
  process.exit(1);
});
