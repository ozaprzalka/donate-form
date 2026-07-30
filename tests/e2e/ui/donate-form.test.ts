import { test } from "../fixtures";
import { expect } from "@playwright/test";


test.describe("Donation form", () => {
    test("the donation page loads", async ({ donatePage }) => {
        await expect(donatePage.headingText).toBeVisible();
        await expect(donatePage.donateForm).toBeVisible();
    });

	test("Donation form elements are visible", async ({ donatePage }) => {
		await expect(donatePage.amountInput).toBeVisible();
		await expect(donatePage.emailInput).toBeVisible();
		await expect(donatePage.currencyDropdown).toBeVisible();
		await expect(donatePage.monthlyRadio).toBeVisible();
		await expect(donatePage.oneTimeRadio).toBeVisible();
		await expect(donatePage.donateButton).toBeVisible();
	});

	// test failing because the form is prefilled with amount - needs PM confirmation
	test("Donation form inputs are blank by default", async ({ donatePage }) => {
		await expect(donatePage.emailInput).toHaveValue("");
		await expect(donatePage.currencyDropdown).toHaveValue("EUR");
		await expect(donatePage.oneTimeRadio).toBeChecked();
		await expect(donatePage.monthlyRadio).not.toBeChecked();
		await expect(donatePage.amountInput).toHaveValue("");
	});

	test("Donation form submitted with valid data", async ({ donatePage, page }) => {
		await donatePage.fillForm("90", "test@example.com");
		await donatePage.donateButton.click();
		await expect(donatePage.errorMessage).not.toBeVisible();
		await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
	});

	// test failing due to the wrong min amount config
	test("Donation form accepts min amount", async ({ donatePage, page }) => {
		await donatePage.fillForm("2", "test@example.com");
		await donatePage.donateButton.click();
		await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
	});

	test("Donation form accepts max amount", async ({ donatePage, page }) => {
		await donatePage.fillForm("10000", "test@example.com");
		await donatePage.donateButton.click();
		await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
	});

	test("Donation form rejects more than max amount", async ({ donatePage }) => {
		await donatePage.fillForm("10001", "test@example.com");
		await donatePage.donateButton.click();
		await expect(donatePage.amountError).toBeVisible();
	});

	test("Donation form rejects less than min amount", async ({ donatePage }) => {
		await donatePage.fillForm("1", "test@example.com");
		await donatePage.donateButton.click();
		await expect(donatePage.amountError).toBeVisible();
	});

	// test failing on the UI but passing on the API side - needs PM confirmation
	test("Donation form accepts decimal amount", async ({ donatePage, page }) => {
		await donatePage.fillForm("66.50", "test@example.com");
		await donatePage.donateButton.click();
		await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
	});

	test("Donation form submitted with missing fields", async ({ donatePage }) => {
		await donatePage.fillForm("", "");
		await donatePage.donateButton.click();
		await expect(donatePage.missingFieldsError).toBeVisible();
	});

	test("Donation form preserves input values after validation error", async ({ donatePage }) => {
		await donatePage.fillForm("10001", "test@example.c");
		await donatePage.currencyDropdown.selectOption("USD");
		await donatePage.donateButton.click();
		await expect(donatePage.amountError).toBeVisible();
		await expect(donatePage.amountInput).toHaveValue("10001");
		await expect(donatePage.emailInput).toHaveValue("test@example.c");
		await expect(donatePage.currencyDropdown).toHaveValue("USD");
	});

	test("Donation form succeeds after correcting validation errors", async ({ donatePage, page }) => {
		await donatePage.fillForm("01", "test@example");
		await donatePage.currencyDropdown.selectOption("USD");
        await donatePage.selectDonationType("monthly");
		await donatePage.donateButton.click();
		await expect(donatePage.amountError).toBeVisible();
		await donatePage.fillForm("100", "test@example.com");
		await donatePage.currencyDropdown.selectOption("GBP");
		await donatePage.selectDonationType("one_time");
		await donatePage.donateButton.click();
		await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
	});

	// test failing but there's no instruction of desired behavior - needs PM confirmation
	test("Donate button is disabled when required fields are empty", async ({ donatePage }) => {
		await donatePage.fillForm("", "");
		await expect(donatePage.donateButton).toBeDisabled();
	});

	// test failing because the donate button is always enabled so you can double click and make multiple donations
	test("Donate button is disabled after submitting the form", async ({ donatePage, page }) => {
		await page.route("**/api/donations", async (route) => {
			await new Promise((resolve) => setTimeout(resolve, 3000));
			await route.continue();
		});
		await donatePage.fillForm("100", "test@example.com");
		await donatePage.donateButton.click();
		await donatePage.fillForm("-10", "test+2@example.com");
		await donatePage.donateButton.click();
		await expect(donatePage.donateButton).toBeDisabled({ timeout: 2000 });
	});

	// test failing due to no proper error handling
	test("Donation form is handling connection errors", async ({ donatePage, page }) => {
		await page.route("**/api/donations", (route) => route.abort("connectionrefused"));
		const errorPromise = page.waitForEvent("pageerror");
		await donatePage.fillForm("100", "test@example.com");
		await donatePage.donateButton.click();
		const error = await errorPromise;
		expect(error.message).toContain("Failed to fetch");
		await expect(donatePage.errorMessage).toBeVisible();
	});

	test("Donation form returning error response on 500", async ({ donatePage, page }) => {
		await page.route("**/api/donations", (route) =>
			route.fulfill({
				status: 500,
				contentType: "application/json",
				body: JSON.stringify({ error: "internal_error" }),
			})
		);
		await donatePage.fillForm("100", "test@example.com");
		await donatePage.donateButton.click();
		await expect(donatePage.errorMessage).toBeVisible();
	});

	// test failing due to no proper body validation
	test("Donation should stop processing if response status is 200 but the body is invalid", async ({ donatePage, page }) => {
		await page.route("**/api/donations", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({ error: "internal_error" }),
			})
		);
		await donatePage.fillForm("-100", "test@example.com");
		await donatePage.donateButton.click();
		await page.waitForTimeout(500);
		await expect(page).not.toHaveURL(/\/thanks\?id=undefined/);
	});

	// test failing due to missing data validation
	test("Donation with invalid data should not be processed", async ({ donatePage, page }) => {
		await page.route("**/api/donations", (route) => {
			route.continue({
				postData: JSON.stringify({ amount: "10.50", currency: "eur", email: "!!" }),
			});
		});
		await donatePage.donateButton.click();
		await expect(donatePage.errorMessage).toBeVisible();
	});

	// the only way to test monthly processing at the moment
	test("Donation with forcefully fixed monthly value", async ({ donatePage, page }) => {
		await page.route("**/api/donations", (route) => {
			route.continue({
				postData: JSON.stringify({ amount: "10.50", currency: "eur", email: "test@test.com", interval: "monthly" }),
			});
		});
		await donatePage.donateButton.click();
		await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
	});

    test("Donation with unsupported currency value", async ({ donatePage, page }) => {
		await page.route("**/api/donations", (route) => {
			route.continue({
				postData: JSON.stringify({ amount: "10", currency: "PLN", email: "test@test.com", interval: "monthly" }),
			});
		});
		await donatePage.donateButton.click();
        await expect(donatePage.currencyError).toBeVisible();

	});

	test("Donation form submitted with invalid amount", async ({ donatePage }) => {
		await donatePage.fillForm("-10", "test@example.com");
		await donatePage.donateButton.click();
		await expect(donatePage.amountError).toBeVisible();
	});

	// test failing due to a fronted typo
	test("Donation form accepts monthly donation type", async ({ donatePage, page }) => {
		await donatePage.selectDonationType("monthly");
		await donatePage.fillForm("100", "test@example.com");
		await donatePage.donateButton.click();
		await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
	});

	test("Donation form rejects invalid email", async ({ donatePage, page }) => {
		await donatePage.fillForm("525", "invalid-email");
		await donatePage.donateButton.click();
		await expect(page).toHaveURL("/");
		const isValid = await donatePage.emailInput.evaluate((el: HTMLInputElement) => el.validity.valid);
		expect(isValid).toBe(false);
	});

	test("Donation form works with every supported currency", async ({ donatePage, page }) => {
		const validCurrencies = ["EUR", "USD", "GBP"];
		const currencies = await donatePage.currencyDropdown.locator("option").allTextContents();
		expect(currencies).toEqual(validCurrencies);
		for (const currency of validCurrencies) {
			await donatePage.goto();
			await donatePage.selectCurrency(currency);
			await donatePage.fillForm("125", "test@example.com");
			await donatePage.donateButton.click();
			await expect(page).toHaveURL(/\/thanks\?id=ch_\d+/);
		}
	});
});
