import { type Page, type Locator } from '@playwright/test';
export class DonatePage {
  static readonly url = '/';
  readonly page: Page;
  readonly donateForm: Locator;
  readonly headingText: Locator;
  readonly amountInput: Locator;
  readonly emailInput: Locator;
  readonly currencyDropdown: Locator;
  readonly oneTimeRadio: Locator;
  readonly monthlyRadio: Locator;
  readonly donateButton: Locator;
  readonly errorMessage: Locator;
  readonly currencyError: Locator;
  readonly missingFieldsError: Locator;
  readonly amountError: Locator;

  constructor(page: Page) {
    this.page = page;
    this.donateForm = page.locator('#donate-form');
    this.headingText = page.getByRole('heading', { name: /make a donation/i });
    this.amountInput = page.getByLabel('Amount');
    this.emailInput = page.getByLabel('Email');
    this.currencyDropdown = page.getByLabel('Currency');
    this.oneTimeRadio = page.getByRole('radio', { name: 'One time' });
    this.monthlyRadio = page.getByRole('radio', { name: 'Monthly' });
    this.donateButton = page.getByRole('button', { name: /donate/i });
    this.errorMessage = page.getByRole('alert');
    this.currencyError = page.getByText(/unsupported_currency/i);
    this.missingFieldsError = page.getByText(/missing_fields/i);
    this.amountError = page.getByText(/amount_out_of_range/i);
  }

  async goto() {
        await this.page.goto('/');
  }

  async fillForm(amount: string, email: string) {
        await this.amountInput.fill(amount);
        await this.emailInput.fill(email);
  }

  async selectDonationType(type: 'one_time' | 'monthly') {
        if (type === 'monthly') {
            await this.monthlyRadio.check();
        } else {
            await this.oneTimeRadio.check();
        }
    }

    async selectCurrency(currency: string) {
        await this.currencyDropdown.selectOption(currency);
    }

}
