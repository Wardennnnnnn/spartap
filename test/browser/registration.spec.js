'use strict';
const {test,expect}=require('@playwright/test');
test('registration links cards after review, shows linked email and device status, and removes photo credit',async({page},info)=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const response=await page.request.post('/api/login',{data:{username:'admin',password:'SafeTapDemo123!'}});
 expect(response.ok()).toBeTruthy();const login=await response.json();
 const linked=await page.request.post('/api/auth/links',{headers:{'X-CSRF-Token':login.csrf},data:{userId:login.user.id,email:'admin@g.batstate-u.edu.ph'}});
 expect(linked.ok()).toBeTruthy();
 await page.addInitScript(()=>{window.NDEFReader=class{async scan(){setTimeout(()=>this.onreading?.({serialNumber:'04:AC:CE:55'}),100);}};});
 await page.goto('/?signin=1');
 await expect(page.locator('.account-email')).toHaveText('admin@g.batstate-u.edu.ph');
 await expect(page.getByText('Photo credit',{exact:true})).toHaveCount(0);
 await page.locator('button[data-page="enrollment"]:visible').click();
 await expect(page.locator('#registration-students tr').first()).toBeVisible();
 await expect(page.locator('#refresh-devices')).toBeVisible();
 expect((await page.locator('#registration-search').boundingBox()).height).toBeLessThanOrEqual(52);
 await expect(page.locator('#registration-status')).toBeHidden();
 await page.locator('[data-action="edit-student"]').first().click();
 await page.locator('#enroll-nfc').click();
 await expect(page.locator('[name="nfcUid"]')).toHaveValue('04ACCE55');
 await expect(page.locator('#enroll-nfc-status')).toContainText('save');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.locator('[data-action="edit-student"]').first().click();
 await expect(page.locator('[name="nfcUid"]')).toHaveValue('');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:info.outputPath('registration.png'),fullPage:true});
 expect(errors).toEqual([]);
});

test('student directory groups blocks and filters without overflow',async({page},info)=>{
 await page.request.post('/api/login',{data:{username:'admin',password:'SafeTapDemo123!'}});
 await page.goto('/?signin=1');
 if(info.project.name==='mobile')await page.locator('[data-action="more"]:visible').click();
 await page.locator('[data-page="students"]:visible').click();
 await expect(page.locator('.directory-group')).not.toHaveCount(0);
 const block=page.locator('.directory-blocks [data-id]:not([data-id=""])').first();
 await block.click();
 await expect(page.locator('.directory-group')).toHaveCount(1);
 await page.locator('#directory-search').fill('no such student');
 await expect(page.locator('#directory-body tr')).toHaveCount(0);
 await page.locator('#directory-search').fill('');
 await expect(page.locator('#directory-body tr').first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:info.outputPath('directory.png'),fullPage:true});
});

test('Google retry page shows a clear error and working sign-in alternatives',async({page})=>{
 await page.route('**/api/auth/options',route=>route.fulfill({json:{otp:true,google:true,domain:'g.batstate-u.edu.ph'}}));
 await page.goto('/school-login.html?oauth_error=expired');
 await expect(page.locator('#status')).toContainText('expired or was already used');
 await expect(page.locator('#email')).toBeVisible();
 await expect(page.locator('#send')).toBeEnabled();
 await expect(page.locator('#google')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
