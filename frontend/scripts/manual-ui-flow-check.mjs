import { chromium } from "playwright";

const baseUrl = process.env.UI_BASE_URL ?? "http://127.0.0.1:3000";

function uniqueSuffix() {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

function makeGuestIdentity() {
  const suffix = uniqueSuffix();

  return {
    name: `Guest UI ${suffix}`,
    phone: `08${String(suffix).slice(-10)}`,
    email: `guest-ui-${suffix}@example.com`,
  };
}

function parseMemberNameFromWelcome(text) {
  return text.replace(/^Welcome back,\s*/i, "").trim();
}

async function clickContinue(page) {
  await page.getByRole("button", { name: "Continue" }).click();
}

async function pickDate(page, preferredOffset = 1) {
  const dateTrigger = page.getByRole("button", { name: /Pick a date|\w{3}, \w{3}/ });
  await dateTrigger.click();

  const enabledDays = page.locator('[role="grid"] button:not([disabled])');
  const dayCount = await enabledDays.count();
  const dayIndex = dayCount === 0 ? 0 : Math.min(preferredOffset, dayCount - 1);
  const preferredDay = enabledDays.nth(dayIndex);
  await preferredDay.click();
}

async function pickFirstAvailableTime(page) {
  await page
    .getByText("Checking slot availability...")
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => undefined);

  const availableButtons = page.locator("button:not([disabled])").filter({ hasText: /AM|PM/ });
  const availableCount = await availableButtons.count();

  if (availableCount === 0) {
    return false;
  }

  await availableButtons.first().click();
  return true;
}

async function bookAppointment(page, { name, phone, email }) {
  await page.goto(`${baseUrl}/book`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Book Your Appointment" }).waitFor({ state: "visible", timeout: 20000 });

  const service = page.getByText("Signature Haircut", { exact: true }).first();
  await service.click();
  await clickContinue(page);

  const barber = page.getByText("Marcus Johnson", { exact: true }).first();
  await barber.click();

  let slotPicked = false;
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await pickDate(page, attempt);
    await clickContinue(page);

    slotPicked = await pickFirstAvailableTime(page);
    if (slotPicked) {
      break;
    }

    await page.getByRole("button", { name: "Back" }).click();
  }

  if (!slotPicked) {
    throw new Error("No available time slots found across multiple dates.");
  }

  await clickContinue(page);

  await page.getByPlaceholder("John Doe").fill(name);
  await page.getByPlaceholder("081234567890").fill(phone);
  if (email) {
    await page.getByPlaceholder("you@example.com").fill(email);
  }

  await page.getByRole("button", { name: "Confirm Booking" }).click();
  const navigatedToConfirmation = await page
    .waitForURL("**/booking/confirmation", { timeout: 30000 })
    .then(() => true)
    .catch(() => false);

  if (!navigatedToConfirmation) {
    const errorText = await page
      .locator("div.text-destructive span")
      .first()
      .innerText({ timeout: 2000 })
      .catch(() => "Unknown booking validation error");

    await page.screenshot({ path: `ui-booking-failure-${Date.now()}.png`, fullPage: true });
    throw new Error(`Booking submission did not reach confirmation page: ${errorText}`);
  }

  await page.getByRole("heading", { name: "Booking Confirmed!" }).waitFor({ state: "visible", timeout: 20000 });

  const bookingIdText = await page.getByText(/Booking ID:/).innerText();
  return bookingIdText.replace(/\s+/g, " ").trim();
}

async function login(page, { email, password, expectedPath }) {
  await page.goto(`${baseUrl}/auth`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Login" }).first().click();
  const emailInput = page.locator('input[type="email"]').first();
  const passwordInput = page.locator('input[type="password"]').first();
  await emailInput.waitFor({ state: "visible", timeout: 20000 });

  await emailInput.fill(email);
  await passwordInput.fill(password);

  const loginResponsePromise = page.waitForResponse((response) => /http:\/\/(127\.0\.0\.1|localhost):8000\/api\/login$/.test(response.url()) && response.request().method() === "POST", { timeout: 30000 }).catch(() => null);

  await page.getByRole("button", { name: "Sign In" }).click();

  const loginResponse = await loginResponsePromise;
  if (!loginResponse) {
    throw new Error(`Login request for ${email} was not detected from UI.`);
  }

  if (loginResponse.status() >= 400) {
    const body = await loginResponse.text().catch(() => "");
    throw new Error(`Login request failed (${loginResponse.status()}): ${body}`);
  }

  const redirected = await page
    .waitForURL(`**${expectedPath}`, { timeout: 30000 })
    .then(() => true)
    .catch(() => false);

  if (!redirected) {
    await page.goto(`${baseUrl}${expectedPath}`, { waitUntil: "domcontentloaded" });

    if (!page.url().includes(expectedPath)) {
      const loginError = await page
        .locator("div.text-destructive span")
        .first()
        .innerText({ timeout: 2000 })
        .catch(() => "No inline login error shown");

      throw new Error(`Login did not redirect to ${expectedPath}. Current URL: ${page.url()}. Message: ${loginError}`);
    }
  }
}

async function runGuestAndMemberFlow(browser) {
  const context = await browser.newContext({
    baseURL: baseUrl,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();

  const guestIdentity = makeGuestIdentity();
  const guestBookingId = await bookAppointment(page, guestIdentity);

  await login(page, {
    email: "john@clipperos.test",
    password: "password",
    expectedPath: "/member",
  });
  await page.getByRole("heading", { name: "Member Dashboard" }).waitFor({ state: "visible", timeout: 20000 });

  const welcomeText = await page.locator("p.text-muted-foreground").first().innerText();
  const memberName = parseMemberNameFromWelcome(welcomeText);

  const promoCodeLocator = page.locator("code").first();
  await promoCodeLocator.waitFor({ state: "visible", timeout: 20000 });
  const promoCode = (await promoCodeLocator.innerText()).trim();

  await promoCodeLocator.click();
  await page.getByText("Copied").first().waitFor({ state: "visible", timeout: 15000 });

  const memberBookingId = await bookAppointment(page, {
    name: memberName,
    phone: `08${String(uniqueSuffix()).slice(-10)}`,
    email: "john@clipperos.test",
  });

  await context.close();

  return {
    guestBookingId,
    memberBookingId,
    promoCode,
    memberName,
  };
}

async function runAdminPosFlow(browser, promoCode, memberName) {
  const context = await browser.newContext({ baseURL: baseUrl });
  const page = await context.newPage();

  await login(page, {
    email: "admin@clipperos.test",
    password: "password",
    expectedPath: "/admin",
  });
  await page.goto(`${baseUrl}/admin/pos`, { waitUntil: "domcontentloaded" });
  await page.getByText("Current Transaction", { exact: true }).waitFor({ state: "visible", timeout: 20000 });

  const customerInput = page.getByPlaceholder("Cari customer by nama/telepon/member code...");
  await customerInput.fill(memberName);
  await page.locator("button.block.w-full.text-left").first().click();

  await page.getByRole("button", { name: "Services" }).click();
  await page
    .getByRole("button", { name: /Signature Haircut/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Products" }).click();
  await page
    .getByRole("button", { name: /Stock:/ })
    .first()
    .click();

  const promoInput = page.getByPlaceholder("Promo code");
  await promoInput.fill(promoCode);
  await page.getByRole("button", { name: "Apply" }).click();

  const promoApplied = await page
    .getByText(new RegExp(`Promo\\s+${promoCode}\\s+aktif`, "i"))
    .waitFor({ state: "visible", timeout: 20000 })
    .then(() => true)
    .catch(() => false);

  if (!promoApplied) {
    const promoApplyError = await page
      .locator("p.text-destructive")
      .first()
      .innerText({ timeout: 2000 })
      .catch(() => "Promo apply did not succeed");

    throw new Error(`Promo apply failed: ${promoApplyError}`);
  }

  await page.getByRole("button", { name: "Cash" }).click();
  await page.getByRole("button", { name: "Complete Transaction" }).click();
  await page.getByText(/Transaksi berhasil\./).waitFor({ state: "visible", timeout: 30000 });

  await customerInput.fill(memberName);
  await page.locator("button.block.w-full.text-left").first().click();
  await page.getByRole("button", { name: "Services" }).click();
  await page
    .getByRole("button", { name: /Signature Haircut/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Products" }).click();
  await page
    .getByRole("button", { name: /Stock:/ })
    .first()
    .click();

  await promoInput.fill(promoCode);
  await page.getByRole("button", { name: "Apply" }).click();

  const reuseError = await page
    .getByText(/already been used by this member/i)
    .first()
    .innerText({ timeout: 20000 });

  await context.close();

  return {
    reuseError,
  };
}

async function run() {
  const browser = await chromium.launch({ headless: true });

  try {
    const guestMember = await runGuestAndMemberFlow(browser);
    console.log("GUEST_BOOKING:", guestMember.guestBookingId);
    console.log("MEMBER_BOOKING:", guestMember.memberBookingId);
    console.log("MEMBER_PROMO_CODE:", guestMember.promoCode);

    const adminPos = await runAdminPosFlow(browser, guestMember.promoCode, guestMember.memberName);
    console.log("POS_REUSE_ERROR:", adminPos.reuseError);

    console.log("UI_FLOW_CHECK: PASSED");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error("UI_FLOW_CHECK: FAILED");
  console.error(error);
  process.exitCode = 1;
});
