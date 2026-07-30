import { test, expect, APIRequestContext } from '@playwright/test';
import { z } from 'zod';

const postValidSchema = z.object({
    id: z.string(),
    status: z.string(),
});

const postInvalidSchema = z.object({
    id: z.string(),
    status: z.string(),
    createdAt: z.iso.datetime(),
});

const validCurrencies = ['EUR', 'USD', 'GBP'];
const validIntervals = ['one_time', 'monthly'];

async function postDonation(request: APIRequestContext, overrides = {}) {
    return request.post('/api/donations', {
      data: {
        amount: 25,
        currency: 'EUR',
        interval: 'one_time',
        email: 'member@example.org',
        ...overrides,
      },
    });
  }

test.describe('Donations', () => {

    test('Should create a valid donation', async ({ request }) => {
        const response = await postDonation(request);
        expect(response.status()).toBe(200);
      });

    test('Should have content-type', async ({ request }) => {
        const response = await postDonation(request);
        const contentType = response.headers()['content-type'];
        expect(contentType).toContain('application/json');
    });

    test('Should have EUR, USD and GBP currencies', async ({ request }) => {
        console.log('validCurrencies:', validCurrencies);
        for (const currency of validCurrencies) {
            const response = await postDonation(request, { currency });
            console.log('request:', currency, 'response:', await response.json());
            console.log('response status:', response.status());
            expect(response.status()).toBe(200);
        }
    });

    test('Should accept lowercase currencies', async ({ request }) => {
        for (const currency of validCurrencies) {
            const response = await postDonation(request, { currency: currency.toLowerCase() });
            expect(response.status()).toBe(200);
        }
    });

    test('Should reject currency symbols', async ({ request }) => {
        const response = await postDonation(request, { currency: '$' });
        expect(response.status()).toBe(400);
    });
    // test failing with 500 due to missing type validation
    test('Should reject number currencies', async ({ request }) => {
        const response = await postDonation(request, { currency: 123 });
        expect(response.status()).toBe(400);
    });

    test('Should return 400 for invalid currency', async ({ request }) => {
        const response = await postDonation(request, { currency: 'PLN' });
        console.log(response.status());
        expect(response.status()).toBe(400);
    });

    test('Should return 400 for invalid amount', async ({ request }) => {
        const response = await postDonation(request, { amount: -10 });
        expect(response.status()).toBe(400);
        expect(await response.text()).toContain('amount_out_of_range');
    });

    test('Should reject out of boundary amount', async ({ request }) => {
        const firstResponse = await postDonation(request, { amount: 1 });
        expect(firstResponse.status()).toBe(400);
        expect(await firstResponse.text()).toContain('amount_out_of_range');
        const secondResponse = await postDonation(request, { amount: 10001 });
        expect(secondResponse.status()).toBe(400);
        expect(await secondResponse.text()).toContain('amount_out_of_range');
    });
    // test failing due to the wrong min and max config
    test('Should accept boundary amounts', async ({ request }) => {
        const firstResponse = await postDonation(request, { amount: 2 });
        expect(firstResponse.status()).toBe(200);
        const secondResponse = await postDonation(request, { amount: 10000 });
        expect(secondResponse.status()).toBe(200);
    });
    // sounds logical but needs PM confirmation
    test('Should accept up to two decimal amounts', async ({ request }) => {
        const response = await postDonation(request, { amount: 25.50 });
        expect(response.status()).toBe(200);
    });
    // test failing due to missing validation
    test('Should reject more than two decimal amounts', async ({ request }) => {
        const response = await postDonation(request, { amount: 25.525 });
        expect(response.status()).toBe(400);
    });

    test('Should reject null amount', async ({ request }) => {
        const response = await postDonation(request, { amount: null });
        expect(response.status()).toBe(400);
    });
    // test failing due to missing type validation
    test('Should reject string amounts', async ({ request }) => {
        const response = await postDonation(request, { amount: '25' });
        expect(response.status()).toBe(400);
    });
    // test failing due to missing type validation
    test('Should reject string decimal amounts', async ({ request }) => {
        const response = await postDonation(request, { amount: '25.525' });
        expect(response.status()).toBe(400);
    });
    // test failing due to missing type validation
    test('Should reject string underscore amounts', async ({ request }) => {
        const response = await postDonation(request, { amount: '1_000' });
        expect(response.status()).toBe(400);
    });
    // test failing with 500 instead of graceful handling with 400
    test('Should reject string comma amounts', async ({ request }) => {
        const response = await postDonation(request, { amount: '10,00' });
        expect(response.status()).toBe(400);
    });
    // test failing due to missing type validation
    test('Should reject scientific notation', async ({ request }) => {
        const response = await postDonation(request, { amount: 5e2-3 });
        expect(response.status()).toBe(400);
    });
    // test failing with 500 instead of graceful handling with 400
    test('Should return 400 for NaN amount', async ({ request }) => {
        const response = await postDonation(request, { amount: "NaN" });
        expect(response.status()).toBe(400);
    });
    
    test('Should return 200 for valid intervals', async ({ request }) => {
        for (const interval of validIntervals) {
            const response = await postDonation(request, { interval });
            expect(response.status()).toBe(200);
        }
    });
    // test failing with 500 instead of graceful handling with400
    test('Should return 400 for invalid interval', async ({ request }) => {
        const response = await postDonation(request, { interval: 'yearly' });
        expect(response.status()).toBe(400);
        expect(await response.text()).toContain('unknown interval:');
    });
    // test failing with 500 instead of graceful handling with 400
    test('Should reject number as interval', async ({ request }) => {
        const response = await postDonation(request, { interval: 1 });
        expect(response.status()).toBe(400);
    });

    test('Should accept without defined interval', async ({ request }) => {
        const response = await postDonation(request, { interval: undefined });
        expect(response.status()).toBe(200);
    });
    // failing test due to the missing email validation regex
    test('Should return 400 for invalid email', async ({ request }) => {
        const response = await postDonation(request, { email: 'invalid-email' });
        expect(response.status()).toBe(400);
        expect(await response.text()).toContain('invalid email');
    });
    // test failing due to the missing currency check
    test('Should return 400 if required fields are missing', async ({ request }) => {
        const firstResponse = await postDonation(request, { amount: undefined });
        expect(firstResponse.status()).toBe(400);
        expect(await firstResponse.text()).toContain('missing_fields');
        const secondResponse = await postDonation(request, { email: undefined });
        expect(secondResponse.status()).toBe(400);
        expect(await secondResponse.text()).toContain('missing_fields');
        const thirdResponse = await postDonation(request, { currency: undefined });
        expect(thirdResponse.status()).toBe(400);
        expect(await thirdResponse.text()).toContain('missing_fields');
    });

    test('Should have a valid post scheme', async ({ request }) => {
        const response = await postDonation(request);
        const body = await response.json();
        expect(body).toBeDefined();

        const validResult = postValidSchema.safeParse(body);
        expect(validResult).toBeDefined();
        expect(validResult.success).toBeTruthy();

        const invalidResult = postInvalidSchema.safeParse(body);
        expect(invalidResult).toBeDefined();
        expect(invalidResult.success).toBeFalsy();
    });
});
