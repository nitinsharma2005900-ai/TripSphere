import { test, expect, Page } from '@playwright/test';
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
async function login(page: Page, email: string, password: string) {
  await page.goto('/login'); await page.getByLabel('Email address').fill(email); await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Sign In to Account'}).click(); await expect(page).toHaveURL(/\/$/);
}
test('Search, filters, comparison, map, navigation and responsive layout', async ({ page }, info) => {
  const errors: string[]=[]; page.on('pageerror',err=>errors.push(err.message));
  await page.goto('/'); await expect(page.getByLabel('Destination')).toBeVisible();
  await page.getByLabel('Destination').fill('Kyoto');
  await page.locator('form').first().locator('button[type=submit]').last().click();
  await expect(page).toHaveURL(/\/properties\?/); await expect(page.getByText('Aman Kyoto Sanctuary & Forest Ryokan').first()).toBeVisible();
  await page.getByRole('button',{name:'Alpine Chalets',exact:true}).click(); await expect(page.getByText(/No sanctuaries|No properties|No matches/i).first()).toBeVisible();
  await page.getByRole('button',{name:'Reset',exact:true}).click();
  await page.locator('select').selectOption('price_asc'); await page.getByRole('button',{name:'9.5+',exact:true}).click();
  await page.locator('input[type=range]').fill('1200');
  await page.goto('/properties/prop-kyoto-zenith'); await expect(page.getByRole('button',{name:'Reserve & Hold for 15 Min'})).toBeEnabled();
  await page.getByRole('button',{name:/Compare/}).click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('link',{name:'View property map'})).toHaveAttribute('href',/openstreetmap/);
  await page.getByLabel('Check-out date').fill('2020-01-01'); await expect(page.getByRole('button',{name:'Reserve & Hold for 15 Min'})).toBeDisabled();
  await page.goto('/');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:`artifacts/landing-${info.project.name}.png`,fullPage:true});
  expect(errors).toEqual([]);
});
test('Traveler registers, saves a room, books, downloads PDF and cancels with refund', async ({ page }) => {
  const email=`browser-${randomUUID().slice(0,8)}@example.test`;
  await page.goto('/login'); await expect(page.getByText('One-Click Evaluator Demo Sign-In')).toHaveCount(0);
  await page.getByRole('button',{name:/Register here/}).click();
  await page.getByLabel('Full name',{exact:true}).fill('Browser Traveler'); await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password',{exact:true}).fill(`Test-${randomUUID()}!`); await page.getByRole('button',{name:'Complete Registration'}).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/properties/prop-kyoto-zenith'); await expect(page.getByRole('button',{name:'Reserve & Hold for 15 Min'})).toBeEnabled();
  await page.getByRole('button',{name:'Save to wishlist',exact:true}).click();
  await page.getByRole('button',{name:'View Saved Sanctuaries',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Saved sanctuaries'})).toContainText('Aman Kyoto Sanctuary');
  await page.keyboard.press('Escape');
  await page.reload(); await expect(page.getByRole('button',{name:'Remove from wishlist',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Reserve & Hold for 15 Min'}).click(); await expect(page).toHaveURL(/\/checkout\?holdId=/);
  await expect(page.getByText('Reservation Summary',{exact:true})).toBeVisible();
  await page.reload(); await expect(page.getByText('Reservation Summary',{exact:true})).toBeVisible();
  await page.getByLabel('Full name',{exact:true}).fill('Browser Traveler'); await page.getByLabel('Email address').fill(email); await page.getByLabel('Phone number').fill('+15550102030');
  await page.getByLabel('Promo code').fill('LUXURY15'); await page.getByRole('button',{name:'Apply',exact:true}).click(); await expect(page.getByText('Server quote updated.')).toBeVisible();
  await page.getByLabel('Card number').fill('4000000000000002'); await page.getByRole('button',{name:'Authorize & Confirm Booking'}).click(); await expect(page.getByText(/Payment failed:/).first()).toBeVisible();
  await page.getByLabel('Card number').fill('4242424242424242'); await page.getByRole('button',{name:'Authorize & Confirm Booking'}).click(); await expect(page).toHaveURL(/\/confirmation\/TS-/);
  const downloadPromise=page.waitForEvent('download'); await page.getByRole('button',{name:'Download PDF',exact:true}).click(); const download=await downloadPromise;
  const path=await download.path(); expect(readFileSync(path!).subarray(0,4).toString()).toBe('%PDF');
  await page.getByRole('button',{name:'Notifications',exact:true}).click(); await expect(page.getByRole('region',{name:'Notification center'})).toContainText('Booking confirmed'); await page.getByRole('button',{name:'Close notifications'}).click();
  await page.goto('/dashboard/traveler'); await page.getByRole('button',{name:'Cancel & Refund',exact:true}).first().click();
  await page.getByRole('dialog').getByRole('button',{name:/Confirm Cancellation|Yes, Cancel|Confirm Cancel/i}).click();
  await expect(page.getByText('CANCELLED',{exact:true}).first()).toBeVisible(); await expect(page.getByText(/Refund Processed/).first()).toBeVisible();
});
for(const role of ['manager','support','admin']) {
  test(`${role} dashboard has authorized data and working controls`, async ({page})=>{
    test.skip(!process.env.SEED_PASSWORD,'Private staff fixture credentials are not configured.');
    const roleNames: Record<string,string> = {manager:'PROPERTY_MANAGER',support:'BOOKING_SUPPORT_AGENT',admin:'PLATFORM_ADMINISTRATOR'};
    const password = process.env.TEST_LIVE === 'true' ? createHmac('sha256',process.env.SEED_PASSWORD!).update(roleNames[role]).digest('base64url') : process.env.SEED_PASSWORD!;
    await login(page,`${role}@tripsphere.travel`,password); await page.goto(`/dashboard/${role}`);
    await expect(page.getByRole('main')).not.toContainText('Sign in to view');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    if(role==='manager') {
      await expect(page.getByRole('heading',{name:'Inventory calendar',exact:true})).toBeVisible();
      await page.getByRole('button',{name:/Edit .* \d{4}-\d{2}-\d{2}/}).first().click(); await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button',{name:'Save inventory',exact:true}).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.getByRole('button',{name:'Add New Room Type',exact:true}).click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape');
    }
    if(role==='support') { await page.locator('input').first().fill('TS-'); await page.locator('select').first().selectOption('CANCELLED'); }
    if(role==='admin') { await expect(page.getByRole('img',{name:'Booking status chart'})).toBeVisible(); await page.getByRole('button',{name:/Purge|Release Expired/}).click(); await expect(page.getByText(/Purge complete/)).toBeVisible(); }
  });
}
test('Protected pages and missing records never show a fabricated confirmation', async({page})=>{
  await page.goto('/dashboard/admin'); await expect(page.getByText('Sign in to view your dashboard.')).toBeVisible();
  await page.goto('/confirmation/does-not-exist'); await expect(page.getByText('Reservation Successfully Confirmed')).toHaveCount(0); await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await page.goto('/checkout'); await expect(page.getByText('Select a property and create a hold first.')).toBeVisible();
  await page.goto('/properties/does-not-exist'); await expect(page.getByText(/Property not found/i).first()).toBeVisible();
});
