import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {preview} from 'vite'

const server=await preview({preview:{host:'127.0.0.1',port:4182}})
const browser=await chromium.launch(existsSync(chromium.executablePath())?{}:{channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(6000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const base=server.resolvedUrls.local[0]
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const shot=async name=>{
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:'output/playwright/analyzer-'+name+'.png',animations:'disabled'})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  const quota={personalRemaining:1,remaining:1,limit:1,siteRemaining:40,reset:Date.now()+3600000}
  let body
  let calls=0,release
  const pending=new Promise(resolve=>{release=resolve})
  await page.route('**/api/ai/usage?task=scan',route=>route.fulfill({json:quota}))
  await page.route('**/api/ai',async route=>{
    calls++
    body=route.request().postDataJSON()
    await pending
    const line=body.source.split('\n').findIndex(s=>s.includes('Built reports'))+1
    quota.personalRemaining=quota.remaining=0
    return route.fulfill({json:{...quota,issues:[{line:1,advice:'Clarify your summary.'},{line,advice:'Explain who used the reports.',proposal:'Prepared reports.'}]}})
  })
  await page.goto(base)
  await page.getByRole('link',{name:'Check my resume'}).click()
  await page.getByLabel('Choose resume file').setInputFiles({name:'Sample.txt',mimeType:'text/plain',
    buffer:Buffer.from('Ana Reyes\nDesigner\nana@example.com\nSummary\nDesigner with experience in retail.\nExperience\nDesigner, Example Co.\n2022 - Present\n- Built reports\nSkills\nWriting, design')})
  await click('Use this resume')
  await page.getByLabel('Job description').fill('Writing, design and Excel')
  await click('Back')
  await click('Continue')
  await shot('job')
  assert.equal(calls,0)
  await click('Scan resume')
  await page.getByRole('progressbar',{name:'Scanning resume'}).waitFor()
  await page.getByText('excel',{exact:true}).waitFor()
  await shot('desktop')
  release()
  await page.getByText('Explain who used the reports.').waitFor()
  await shot('results')
  assert.equal(body.task,'scan')
  assert.doesNotMatch(body.source,/Ana Reyes|ana@example/)
  await page.locator('.finding').filter({hasText:'Explain who'}).getByRole('button').click()
  const bullet=page.locator('aside textarea[data-line=Bullet]').first()
  await bullet.waitFor()
  assert.equal(await bullet.inputValue(),'Built reports')
  assert.equal(await page.locator('.document [data-field="Full name"]').inputValue(),'Ana Reyes')
  const id=new URL(page.url()).pathname
  const dialog=page.getByRole('dialog',{name:'Review edit'})
  await dialog.getByText('Explain who used the reports.').waitFor()
  await shot('edit')
  assert.equal(await dialog.getByRole('textbox').inputValue(),'Prepared reports.')
  await click('Close review')
  assert.equal(await bullet.inputValue(),'Built reports')
  const checklist=page.getByRole('region',{name:'Analyzer checklist'})
  await checklist.getByRole('button').first().click()
  await dialog.getByRole('textbox').fill('Built 10 reports for sales leads')
  await click('Accept edit')
  await checklist.getByText('Accepted').waitFor()
  assert.equal(await bullet.inputValue(),'Built 10 reports for sales leads')
  await click('Undo')
  assert.equal(await bullet.inputValue(),'Built reports')
  await click('Redo')
  await checklist.getByRole('button').nth(1).click()
  await click('Skip')
  await checklist.getByText('Skipped').waitFor()
  await checklist.getByRole('button').filter({hasText:'weekly volume'}).click()
  assert.equal(await dialog.getByRole('textbox').inputValue(),'Built 10 reports for sales leads')
  await click('Close review')
  await page.locator('[data-state="Saved"]').waitFor()
  await page.reload()
  await click('Guided')
  await checklist.getByText('Accepted').waitFor()
  await checklist.getByText('Skipped').waitFor()
  await page.getByRole('link',{name:'Check again'}).click()
  await page.getByText(/This scan will run on your device only/).waitFor()
  await click('Scan resume')
  await page.getByText(/Previous score/).waitFor()
  await page.setViewportSize({width:390,height:844})
  await page.locator('.score-card').scrollIntoViewIfNeeded()
  await shot('mobile')
  await page.getByRole('heading',{name:'Basic results'}).waitFor()
  assert.equal(calls,1)
  await page.locator('.score-card button').click()
  await dialog.waitFor()
  await shot('mobile-edit')
  assert.ok(await dialog.getByRole('button',{name:'Accept edit'}).isDisabled())
  await dialog.getByRole('textbox').fill('Example School')
  await click('Accept edit')
  await checklist.getByText('Accepted').waitFor()
  await shot('mobile-guided')
  await click('Preview')
  await page.locator('.document').waitFor()
  assert.equal(await page.locator('.document [data-field="School"]').inputValue(),'Example School')
  assert.equal(await page.locator('.document [data-field="Bullet 1"]').first().inputValue(),'Built 10 reports for sales leads')
  assert.equal(new URL(page.url()).pathname,id)
  await page.goto(base+'resumes')
  await page.locator('.card').first().waitFor()
  assert.equal(await page.locator('.card').count(),1)
  assert.deepEqual(errors,[])
  console.log('Analyzer upload, privacy, targeted editing and rescore passed')
} finally{
  await browser.close()
  server.httpServer.close()
}
