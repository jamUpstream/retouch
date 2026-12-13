import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { Document,Packer,Paragraph } from 'docx'
import { PDFDocument } from 'pdf-lib'
import { ZipWriter,Uint8ArrayWriter,Uint8ArrayReader } from '@zip.js/zip.js'

const imageOnly=await PDFDocument.create()
imageOnly.addPage().drawRectangle({x:40,y:40,width:80,height:60})
const scan=await imageOnly.save()
const pdf=await PDFDocument.create()
const sheet=pdf.addPage()
const lines=['Ana Reyes','Designer','ana@example.com','Summary','Design lead','Experience','Designer, Example Co.','2022 - Present','- Built reports','Skills','Writing, design']
lines.forEach((line,i)=>sheet.drawText(line,{x:40,y:740-30*i,size:14}))
const docx=await Packer.toBuffer(new Document({sections:[{children:lines.map(text=>new Paragraph(text))}]}))
const payload=(name,body,mimeType='')=>({name,mimeType,buffer:Buffer.from(body)})
const txt=payload('Ana.txt',lines.join('\n'),'text/plain')
const word=payload('Ana.docx',docx,'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
const file=payload('Ana.pdf',await pdf.save(),'application/pdf')
const zip=new ZipWriter(new Uint8ArrayWriter(),{useWebWorkers:false})
await zip.add('large.txt',new Uint8ArrayReader(new Uint8Array(25*1024*1024)))
const large=payload('large.docx',await zip.close())

const server=await preview({preview:{host:'127.0.0.1',port:4195}})
const browser=await chromium.launch(existsSync(chromium.executablePath())?{}:{channel:'chrome'})
try {
  const context=await browser.newContext({viewport:{width:1440,height:900},hasTouch:true})
  const page=await context.newPage()
  const base=process.env.RETOUCH_URL||server.resolvedUrls.local[0]
  page.setDefaultTimeout(7000)
  const errors=[],posts=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.method()==='POST') posts.push(r.url())})
  const button=name=>page.getByRole('button',{name,exact:true})
  const click=name=>button(name).click()
  const review=page.locator('.import-dialog')
  const confirm=label=>page.locator('.confirm-dialog').getByRole('button',{name:label,exact:true}).click()
  const name=review.getByLabel('Resume name')
  const choose=async file=>page.getByLabel('Choose resume file').last().setInputFiles(file)
  const cancel=async()=>{await click('Cancel');await review.waitFor({state:'detached'})}
  const shot=async name=>page.screenshot({path:'output/playwright/import-'+name+'.png',animations:'disabled'})
  await page.goto(base+'resumes')
  await page.getByRole('button',{name:'Got it',exact:true}).click()
  for(const [input,message] of [
    [payload('x.png','bad'),'PDF, DOCX'],
    [payload('x.pdf','bad','text/plain'),'extension'],
    [payload('x.txt',Buffer.alloc(5242881)),'5 MB'],
    [payload('x.txt','  \n'),'No readable text'],
    [payload('broken.pdf','%PDF-1.7\nbroken'),'damaged'],
    [payload('broken.docx','PK\x03\x04bad'),'fresh Word'],
    [large,'expands'],
    [payload('scan.pdf',scan),'scan or photo']
  ]){
    await choose(input)
    const error=review.getByRole('alert')
    await error.waitFor()
    assert.ok((await error.innerText()).includes(message),await error.innerText())
    if(input.name==='scan.pdf') await shot('scan')
    await cancel()
  }
  for(const input of [file,word,txt]) {
    await choose(input)
    await name.or(review.getByRole('alert')).waitFor()
    assert.ok(await name.isVisible(),input.name+' '+await review.innerText())
    assert.equal(await review.getByRole('textbox',{name:'Full name',exact:true}).inputValue(),'Ana Reyes')
    assert.equal(await review.getByRole('textbox',{name:'Email',exact:true}).inputValue(),'ana@example.com')
    await review.locator('summary').filter({hasText:'Experience'}).click()
    assert.equal(await review.getByRole('textbox',{name:'Role and company',exact:true}).inputValue(),'Designer, Example Co.')
    assert.equal(await review.getByRole('textbox',{name:'Bullet',exact:true}).inputValue(),'Built reports')
    await cancel()
  }
  // A hanging indent continues a bullet, even across pages or before a year.
  const wrapped=await PDFDocument.create()
  const first=wrapped.addPage()
  const second=wrapped.addPage()
  for(const [i,line] of ['Ana Reyes','WORK EXPERIENCE','Operations Lead','2024 - 2026',
    '• Maintained reports for','2025 and coordinated with','Sales and Finance.',
    '• Built workflows using'].entries()){
    first.drawText(line,{x:i===5||i===6?51:40,y:162-i*18,size:12})
  }
  for(const [i,line] of ['Apps Script and webhooks.','• Tracked reliability.',
    'Assistant, Example Co.','2020 - 2023','• Prepared budgets.','SKILLS','Reporting'].entries()){
    second.drawText(line,{x:i===0?51:40,y:740-i*18,size:12})
  }
  await choose(payload('Wrapped.pdf',await wrapped.save(),'application/pdf'))
  await review.locator('summary').filter({hasText:/work experience/i}).click()
  const values=label=>review.getByRole('textbox',{name:label,exact:true}).evaluateAll(fields=>fields.map(f=>f.value))
  assert.deepEqual(await values('Role and company'),['Operations Lead','Assistant, Example Co.'])
  assert.deepEqual(await values('Dates'),['2024 - 2026','2020 - 2023'])
  assert.deepEqual(await values('Bullet'),['Maintained reports for 2025 and coordinated with Sales and Finance.',
    'Built workflows using Apps Script and webhooks.','Tracked reliability.','Prepared budgets.'])
  await cancel()
  await choose(payload('Entries.txt',lines.join('\n').replace('Skills','Other role\nSkills')))
  await review.locator('summary').filter({hasText:'Experience'}).click()
  await click('Delete Bullet 1')
  await confirm('Cancel')
  assert.equal(await review.getByRole('textbox',{name:'Bullet',exact:true}).inputValue(),'Built reports')
  await click('Delete Bullet 1')
  await confirm('Delete')
  await click('Delete Entry 1')
  await confirm('Delete')
  await click('Delete Personal info section')
  await confirm('Delete')
  await name.fill('Keep this edit')
  await click('Undo')
  await click('Undo')
  await click('Undo')
  assert.equal(await name.inputValue(),'Keep this edit')
  assert.equal(await review.getByRole('textbox',{name:'Bullet',exact:true}).inputValue(),'Built reports')
  assert.equal(await review.getByRole('textbox',{name:'Role and company',exact:true}).count(),2)
  await click('Cancel')
  await confirm('Discard changes')
  await review.waitFor({state:'detached'})
  await page.reload()
  await page.locator('.tools').waitFor()
  assert.equal(await page.locator('.card').count(),0)
  await page.getByRole('button',{name:/Drafts/}).click()
  await page.locator('.tools .import-area').evaluate((el,text)=>{
    const dataTransfer=new DataTransfer()
    dataTransfer.items.add(new File([text],'Drop.txt',{type:'text/plain'}))
    el.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}))
  },lines.join('\n'))
  await name.fill('Reviewed')
  await click('Edit extracted text')
  await click('Suggest section headings')
  await page.keyboard.press('Escape')
  await review.getByLabel('Resume text').waitFor()
  await review.getByLabel('Resume text').fill(lines.join('\n')+'\nLanguages\nEnglish')
  await click('Rebuild sections')
  await confirm('Rebuild sections')
  assert.equal(await name.inputValue(),'Reviewed')
  await review.locator('summary').filter({hasText:'Languages'}).waitFor()
  await review.getByRole('textbox',{name:'Full name',exact:true}).fill('Ana Santos')
  await click('Delete Email line')
  await confirm('Delete')
  await click('Delete Skills section')
  await confirm('Delete')
  await shot('desktop')
  await click('Save new copy')
  await page.locator('.document').waitFor()
  assert.equal(await page.locator('.document [data-field="Email"]').count(),0)
  assert.equal(await button('Delete Skills section').count(),0)
  const original=page.url()
  const full=page.locator('aside').getByLabel('Full name')
  assert.equal(await full.inputValue(),'Ana Santos')
  await full.fill('Original changes')
  await click('Import')
  await choose(word)
  await name.waitFor()
  await cancel()
  assert.equal(await full.inputValue(),'Original changes')
  await click('Import')
  await choose(file)
  await name.fill('From editor')
  await click('Save new copy')
  await page.waitForURL(url=>url.href!==original)
  assert.equal(await full.inputValue(),'Ana Reyes')
  await page.goto(original)
  assert.equal(await full.inputValue(),'Original changes')
  await page.goto(base+'resumes')
  await page.getByRole('button',{name:/Drafts/}).click()
  assert.equal(await page.locator('.card').count(),2)
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'start')
  await page.getByLabel('Target job').waitFor()
  await click('Next')
  await click('Next')
  await click('Import my old resume')
  await choose(word)
  await name.fill('Mobile review')
  await button('Delete Email line').tap()
  await confirm('Delete')
  await button('Undo').tap()
  assert.equal(await review.getByRole('textbox',{name:'Email',exact:true}).inputValue(),'ana@example.com')
  await shot('mobile')
  await click('Use this resume')
  await click('Next')
  await click('Back')
  await click('Review again')
  assert.equal(await name.inputValue(),'Mobile review')
  await cancel()
  await click('Next')
  await page.locator('.looks svg').nth(5).waitFor()
  for(const template of ['Column','Centre','Sidebar','Classic','Compact','Modern']){
    const choice=button(template)
    assert.match(await choice.locator('svg').textContent(),/Ana Reyes/)
    await choice.tap()
    assert.equal(await choice.getAttribute('aria-pressed'),'true')
  }
  await shot('templates')
  await click('Next')
  const other=await page.context().newPage()
  await other.goto(base+'resumes')
  await other.locator('.card').first().waitFor()
  assert.equal(await other.locator('.card').count(),2)
  await other.close()
  await click('Open my resume')
  assert.equal(await full.inputValue(),'Ana Reyes')
  await click('Preview')
  assert.equal(await page.getByLabel('Template',{exact:true}).inputValue(),'Modern')
  assert.deepEqual(errors,[])
  assert.deepEqual(posts,[])
  console.log('Import, review, cancellation, isolation and local-only checks passed')
} finally {
  await browser.close()
  server.httpServer.close()
}

