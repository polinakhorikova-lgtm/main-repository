const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.FORMA_PLAYWRIGHT || 'playwright-core');
const results = [];
async function check(version, browser) {
  const html = fs.readFileSync(path.join(__dirname, '..', version, 'dist/index.html'));
  const server = http.createServer((req,res) => {res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const context = await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  const button = name => page.getByRole('button',{name,exact:typeof name === 'string'}).first();
  const result = {version,sha256:crypto.createHash('sha256').update(html).digest('hex'),checks:[],errors};
  try {
    await page.goto('http://127.0.0.1:'+server.address().port);
    if(version === 'mobile-studio') await button(/План и смета/).click();
    else await button('Моя комната').click();
    await page.getByLabel('Интерактивный план комнаты').waitFor();
    const before = await page.locator('.lineitem').count();
    result.checks.push('project and plan opened, initial items '+before);
    await button('В витрину').click();
    await page.getByRole('textbox',{name:'Поиск мебели'}).fill('Терра');
    await page.getByRole('button',{name:/^Открыть.*Терра/}).first().click();
    await button(/Добавить на план|В комнату/).click();
    if(version === 'mobile-studio') {
      
      await button(/План и смета/).click();
    } else if(await button('Моя комната').isVisible()) await button('Моя комната').click();
    await page.getByLabel('Интерактивный план комнаты').waitFor();
    assert.equal(await page.locator('.lineitem').count(),before+1);
    const item = page.locator('.lineitem').filter({hasText:'Терра'}).last();
    await item.waitFor();
    const itemText = await item.innerText();
    result.checks.push('product added, estimate '+itemText.replace(/\n/g,' '));
    await button('Экспорт').click();
    const download = page.waitForEvent('download');
    await button('Скачать смету CSV').click();
    const csv = fs.readFileSync(await (await download).path(),'utf8');
    assert.match(csv,/Терра/);
    result.checks.push('CSV downloaded and includes Terra');
    await page.reload();
    if(version === 'mobile-studio') await button(/План и смета/).click();
    else await button('Моя комната').click();
    await page.getByLabel('Интерактивный план комнаты').waitFor();
    assert.equal(await page.locator('.lineitem').count(),before+1);
    assert.equal(await page.locator('.lineitem').filter({hasText:'Терра'}).last().innerText(),itemText);
    assert.deepEqual(errors,[]);
    result.checks.push('reload restores item count and estimate');
        if(version !== 'mobile-studio') {
      await button('Комната').click();
      await page.getByLabel('Название',{exact:true}).fill('   ');
      await button('Добавить на план').click();
      result.blankNameAccepted = await page.locator('.lineitem').count() === before+2;
      result.measureStatus = await page.locator('.source').innerText();
    }
    result.status='PASS';
  } catch(error) {result.status='FAIL';result.failure=error.message;process.exitCode=1}
  finally {results.push(result);console.log(JSON.stringify(result));await context.close();await new Promise(resolve=>server.close(resolve))}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FORMA_EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  try {for(const version of ['.','mobile-studio','restore-six']) await check(version,browser)}
  finally {await browser.close();fs.writeFileSync(path.join(__dirname,'critical-flow-results.json'),JSON.stringify(results,null,2))}
})().catch(error=>{console.error(error);process.exitCode=1});


