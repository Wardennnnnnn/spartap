'use strict';
const {test, expect} = require('@playwright/test');
test('registered scanner renders and switches methods without overflow', async ({page}, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const login = await page.request.post('/api/login', {data: {username: 'repit', password: 'SafeTapDemo123!'}});
  expect(login.ok()).toBeTruthy();
  const session = await login.json();
  const registration = await page.request.post('/api/scanner/register', {headers:{'X-CSRF-Token':session.csrf},data:{confirmTransfer:true}});
  expect(registration.ok()).toBeTruthy();
  await page.goto('/scanner.html');
  await expect(page.locator('#event')).toContainText('Browser test evacuation');
  await expect(page.locator('#counts')).toContainText('accounted for');
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#start-nfc')).toBeHidden();
  await page.locator('#scan-method').selectOption('nfc');
  await expect(page.locator('#start')).toBeHidden();
  await expect(page.locator('#start-nfc')).toBeVisible();
  await page.locator('#start-nfc').click();
  await expect(page.locator('#result')).toContainText('NFC unavailable');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({path: info.outputPath('scanner.png'), fullPage: true});
  expect(errors).toEqual([]);
});
test('unregistered browser sees setup without scanner controls', async ({page}) => {
  await page.goto('/scanner.html');
  await expect(page.locator('#status')).toContainText('Register this browser');
  await expect(page.locator('#sign-in')).toBeVisible();
  await expect(page.locator('#start')).toBeHidden();
  await expect(page.locator('#start-nfc')).toBeHidden();
});

test('registered scanner can disconnect while signed out',async({page})=>{
 const login=await page.request.post('/api/login',{data:{username:'repit',password:'SafeTapDemo123!'}});
 const session=await login.json();
 await page.request.post('/api/scanner/register',{headers:{'X-CSRF-Token':session.csrf},data:{confirmTransfer:true}});
 await page.request.post('/api/logout',{headers:{'X-CSRF-Token':session.csrf},data:{}});
 await page.goto('/scanner.html');
 await expect(page.locator('#revoke')).toBeVisible();
 await page.locator('#revoke').click();
 await expect(page.locator('#revoke')).toBeHidden();
 await expect(page.locator('#start')).toBeHidden();
 await expect(page.locator('#sign-in')).toBeVisible();
});
