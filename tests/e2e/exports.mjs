import assert from 'node:assert/strict'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { ZipReader,Uint8ArrayReader,TextWriter } from '@zip.js/zip.js'
import { chromium } from 'playwright'
import { preview } from 'vite'

const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : {channel:'chrome'})
const server = await preview({preview:{host:'127.0.0.1',port:4186}})
try {
  const context = await browser.newContext({viewport:{width:1440,height:900},hasTouch:true})
  const page = await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(10000)
  const side=page.locator('aside')
  const paper=page.locator('.document')
  const btn=(name,root=page)=>root.getByRole('button',{name,exact:true})
  const click=async(name,root)=>btn(name,root).click()
  const field=(name,root=side)=>root.getByRole('textbox',{name,exact:true})
  const saved=()=>page.getByText('Saved',{exact:true}).waitFor()
  const shot=async name=>{
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:'output/playwright/'+name+'.png',animations:'disabled'})
  }
  await page.goto((process.env.RETOUCH_URL||server.resolvedUrls.local[0])+'start')
  await page.getByRole('button',{name:'Got it',exact:true}).click()
  await click('Continue without an account')
  await click('Marketing associate')
  await click('Next')
  await click('A few years in')
  await click('Next')
  await click('Talk it out')
  await page.locator('textarea').fill('I wrote social posts.')
  await click('Next')
  await click('Next')
  await click('Open my resume')
  await field('Full name').fill('María Santos')
  const fullName=field('Full name',paper)
  const align=el=>getComputedStyle(el).textAlign
  await fullName.focus()
  await click('Center',page.locator('.paper-controls'))
  assert.equal(await fullName.evaluate(align),'center')
  assert.equal(await field('Job title',paper).evaluate(align),'left')
  await page.keyboard.press('Control+e')
  assert.equal(await fullName.evaluate(align),'left')
  await page.keyboard.press('Control+e')
  await field('Email').fill('maria@example.com')
  await field('Phone number').fill('+63 912 345 6789')
  const joined='+63 912 345 6789 | maria@example.com'
  await btn('Move Email',paper).dragTo(field('Phone number',paper),{targetPosition:{x:130,y:12}})
  await btn('Start new row at Email',paper).waitFor()
  const summary=field('Summary',paper)
  await summary.fill('I write about coffee and community events in Manila. I coordinate coverage with local businesses, prepare weekly updates and edit articles for the community newsletter.')
  await page.keyboard.press('Control+j')
  assert.equal(await summary.evaluate(el=>getComputedStyle(el).textAlign),'justify')
  await click('Justify',page.locator('.paper-controls'))
  assert.notEqual(await summary.evaluate(el=>getComputedStyle(el).textAlign),'justify')
  await page.keyboard.press('Meta+j')
  await field('School',paper).fill('Hidden school')
  await click('Hide Education',side)
  await field('Role and company',paper).fill('Marketing Associate, Kapehan Co.')
  await side.getByLabel('Start on a new page').check()
  const bullet=field('Bullet 1',paper)
  const tools=page.locator('.paper-controls .line-tools')
  await bullet.focus()
  await bullet.evaluate(el=>el.setSelectionRange(2,7))
  await page.keyboard.press('Control+b')
  await page.keyboard.press('Meta+i')
  await page.keyboard.press('Control+u')
  await page.keyboard.press('Control+Shift+Period')
  assert.equal(await tools.locator('[aria-pressed=true]').count(),3)
  assert.equal(await tools.locator('span').innerText(),'15')
  await click('Decrease line size',tools)
  assert.deepEqual(await bullet.evaluate(el=>[el===document.activeElement,el.selectionStart,el.selectionEnd]),[true,2,7])
  await shot('inline-tools')
  await page.keyboard.press('Control+Backslash')
  await click('Reset line',page.getByRole('dialog'))
  assert.equal(await tools.locator('[aria-pressed=true]').count(),0)
  await page.keyboard.press('Control+z')
  assert.equal(await tools.locator('[aria-pressed=true]').count(),3)
  await click('Reset line',tools)
  await click('Reset line',page.getByRole('dialog'))
  await click('Style')
  for(const key of ['bold','italic','underline','Increase line size']) await click(key,side)
  await side.getByLabel('Margins').selectOption('40')
  const picker=side.getByLabel('Custom accent color')
  assert.equal(await side.locator('.accent-presets button').count(),7)
  assert.equal(await side.locator('.accent-presets > :last-child input[type=color]').count(),1)
  await btn('Slate',side).focus()
  await page.keyboard.press('Tab')
  assert.ok(await picker.evaluate(el=>el===document.activeElement))
  assert.equal(await side.locator('.custom-accent').evaluate(el=>getComputedStyle(el).outlineStyle),'none')
  assert.equal(await side.locator('.custom-accent span').evaluate(el=>getComputedStyle(el).outlineStyle),'solid')
  await click('Plum',side)
  assert.equal(await picker.inputValue(),'#863c91')
  await picker.fill('#342152')
  assert.equal(await side.locator('.accent-presets [aria-pressed=true]').count(),0)
  assert.equal(await side.locator('.custom-accent span').getAttribute('data-active'),'true')
  await click('Teal',side)
  assert.equal(await side.getByLabel('Custom accent color').inputValue(),'#08736b')
  assert.equal(await field('Job title',paper).evaluate(el=>getComputedStyle(el).color),'rgb(8, 115, 107)')
  await saved()
  await page.reload()
  await btn('Start new row at Email',paper).waitFor()
  assert.equal(await fullName.evaluate(align),'center')
  assert.equal(await field('Email',paper).evaluate(align),'left')
  assert.equal(await summary.evaluate(el=>getComputedStyle(el).textAlign),'justify')
  await click('Style')
  assert.equal(await btn('Teal',side).getAttribute('aria-pressed'),'true')
  const reset=page.getByRole('dialog',{name:'Reset all styles?'})
  await click('Reset all styles',side)
  await click('Cancel',reset)
  assert.equal(await btn('Teal',side).getAttribute('aria-pressed'),'true')
  await click('Reset all styles',side)
  await click('Reset all styles',reset)
  assert.equal(await btn('Violet',side).getAttribute('aria-pressed'),'true')
  assert.equal(await fullName.evaluate(align),'left')
  assert.notEqual(await summary.evaluate(align),'justify')
  await click('Undo')
  assert.equal(await btn('Teal',side).getAttribute('aria-pressed'),'true')
  assert.equal(await fullName.evaluate(align),'center')
  assert.equal(await summary.evaluate(align),'justify')
  await click('Pages')
  const pages=page.locator('.sheet svg')
  await pages.nth(1).waitFor()
  assert.equal(await pages.count(),2)
  assert.match(await pages.nth(1).textContent(),/EXPERIENCE/)
  assert.equal(await pages.nth(1).locator('path').count(),1)
  async function download(format,name) {
    await click('Export')
    if(format==='PDF' && name==='Column'){
      await page.getByRole('dialog',{name:'Export resume'}).getByRole('button',{name:/Rename resume/}).click()
      await page.getByLabel('File name').fill('Maria_Santos')
      await click('Rename')
    }
    await click(format,page.locator('dialog'))
    const pending=page.waitForEvent('download')
    await click('Download '+format)
    const file=await pending
    assert.equal(file.suggestedFilename(),'Maria_Santos.'+format.toLowerCase())
    await page.locator('body > .toast').getByText(format+' download started.').waitFor()
    await file.saveAs('output/playwright/'+name+'.'+format.toLowerCase())
    assert.ok(file.suggestedFilename().endsWith('.'+format.toLowerCase()))
  }
  for(const template of ['Column','Centre','Classic','Compact','Modern','Sidebar']) {
    await page.getByLabel('Template',{exact:true}).selectOption(template)
    const name=pages.first().locator('text').first()
    if(template==='Classic'||template==='Modern') assert.ok(await pages.first().locator('rect').count()>0)
    assert.ok((await pages.first().textContent()).includes(joined))
    assert.ok(await name.evaluate(el=>Math.abs(el.getBBox().x+el.getBBox().width/2-340)<2))
    const stretched=pages.first().locator('text:has(tspan)')
    assert.ok(await stretched.count()>0)
    assert.ok(await stretched.evaluateAll(rows=>rows.every(row=>Math.abs(row.getBBox().x+row.getBBox().width-640)<2)))
    await pages.first().screenshot({path:'output/playwright/'+template+'.png'})
    await download('PDF',template)
    const pdf=getDocument({data:new Uint8Array(await readFile('output/playwright/'+template+'.pdf'))})
    const firstPage=await (await pdf.promise).getPage(1)
    assert.ok((await firstPage.getTextContent()).items.map(item=>item.str).join('').includes(joined))
    await pdf.destroy()
    await download('DOCX',template)
    const archive=new ZipReader(new Uint8ArrayReader(await readFile('output/playwright/'+template+'.docx')),{useWebWorkers:false})
    try {
      const entries=await archive.getEntries()
      const xml=await entries.find(e=>e.filename==='word/document.xml').getData(new TextWriter())
      assert.ok(xml.includes(joined))
      if(template==='Classic') assert.match(xml,/<w:bottom /)
      if(template==='Modern') assert.match(xml,/<w:shd /)
      assert.doesNotMatch(xml,/<w:(tbl|txbxContent|drawing)\b|Hidden school/)
      assert.match(xml,/<w:jc w:val="both"/)
      assert.match(xml,/<w:jc w:val="center"[^>]*\/>[^]*?María Santos/)
      assert.match(xml,/María Santos.*maria@example\.com.*SUMMARY.*coffee.*EXPERIENCE.*Kapehan Co\..*wrote social posts/s)
    } finally { await archive.close() }
  }
  const templateSelect=page.getByLabel('Template',{exact:true})
  await templateSelect.selectOption('Photo')
  const image={name:'sample.png',mimeType:'image/png',buffer:await page.locator('.editor-export').screenshot()}
  const photoPicker=page.waitForEvent('filechooser')
  await click('Upload photo',paper)
  await (await photoPicker).setFiles(image)
  await paper.locator('.photo-slot img').waitFor()
  await click('Circle',side)
  await shot('photo-editor')
  await click('Pages')
  await page.locator('.pages .photo-slot img').waitFor()
  assert.equal(await page.locator('.photo-slot').evaluate(el=>getComputedStyle(el).borderRadius),'50%')
  const paperSize=side.getByLabel('Paper size')
  for(const [size,width,height] of [['Letter',612,792],['Legal',612,1008],['Long Bond',612,936],['A4',210*72/25.4,297*72/25.4]]) {
    const filename='Photo-'+size  
    await paperSize.selectOption(size)  
    const box=await pages.first().evaluate(el=>[el.viewBox.baseVal.width,el.viewBox.baseVal.height])  
    assert.ok(Math.abs(box[0]*.9-width)<.01 && Math.abs(box[1]*.9-height)<.01)  
    await download('PDF',filename)  
    const photoPdf=getDocument({data:new Uint8Array(await readFile('output/playwright/'+filename+'.pdf'))})  
    const first=await (await photoPdf.promise).getPage(1)  
    assert.ok(Math.abs(first.view[2]-width)<.01 && Math.abs(first.view[3]-height)<.01)  
    const ops=await first.getOperatorList()  
    const imageOp=ops.fnArray.indexOf(OPS.paintImageXObject)  
    assert.ok(imageOp>=0)  
    const transforms=ops.argsArray.slice(0,imageOp)  
    assert.ok(transforms.some(a=>a?.[0]===144 && a[3]===144))  
    assert.ok(transforms.some(a=>a && Math.abs(a[4]-width+180)<.01 && Math.abs(a[5]-height+180)<.01))  
    await photoPdf.destroy()  
    await download('DOCX',filename)  
    const photoDoc=new ZipReader(new Uint8ArrayReader(await readFile('output/playwright/'+filename+'.docx')),{useWebWorkers:false})  
    const files=await photoDoc.getEntries()  
    assert.ok(files.some(e=>e.filename.endsWith('.jpg') && e.uncompressedSize>100))  
    const xml=await files.find(e=>e.filename==='word/document.xml').getData(new TextWriter())  
    assert.match(xml,/wp:extent cx="1828800" cy="1828800"/)  
    assert.ok(xml.includes(`w:w="${Math.round(width*20)}" w:h="${Math.round(height*20)}"`))  
    await photoDoc.close()
  }
  await saved()
  await page.reload()
  await click('Style')
  assert.equal(await paperSize.inputValue(),'A4')
  await paperSize.selectOption('Letter')
  await click('Pages')
  await click('Remove photo',side)
  await click('Remove photo',page.locator('dialog[open]'))
  await btn('Upload photo',side).waitFor()
  await templateSelect.selectOption('Sidebar')
  await download('TXT','Sidebar')
  assert.ok((await readFile('output/playwright/Sidebar.txt','utf8')).includes(joined))
  await shot('style-check')
  for(const font of ['Lora','Source Serif 4','Arimo','Inter']) {
    await side.getByLabel('Font',{exact:true}).selectOption(font)
    await pages.first().waitFor()
    await download('PDF',font)
  }
  await page.setViewportSize({width:390,height:844})
  await btn('Blue',side).tap()
  assert.equal(await side.getByLabel('Custom accent color').inputValue(),'#2456b3')
  await shot('style-mobile')
  await btn('Reset all styles',side).tap()
  await reset.waitFor()
  await shot('reset-mobile')
  await page.keyboard.press('Escape')
  await reset.waitFor({state:'hidden'})
  assert.equal(await side.getByLabel('Custom accent color').inputValue(),'#2456b3')
  await click('Preview')
  await shot('pages-mobile')
  await pages.first().locator('text').first().click()
  await field('Full name',paper).waitFor()
  await btn('bold',tools).tap()
  assert.equal(await btn('bold',tools).getAttribute('aria-pressed'),'true')
  await shot('inline-mobile')
  for(const width of [320,375,390,768,1440]){
    await page.setViewportSize({width,height:844})
    const rect=await tools.boundingBox()
    assert.ok(rect.x>=0 && rect.x+rect.width<=width)
    assert.ok(await tools.locator('button').evaluateAll(buttons=>buttons.every(button=>{
      const box=button.getBoundingClientRect()
      return box.width>0 && Math.abs(box.width-box.height)<0.1 && getComputedStyle(button).borderRadius==='50%'
    })), 'Circular toolbar buttons at '+width)
  }
  await page.setViewportSize({width:390,height:844})
  await btn('Center',tools).tap()
  assert.equal(await fullName.evaluate(align),'left')
  await field('Full name',paper).fill('María 🌺')
  await click('Export')
  await click('Download PDF')
  await page.getByRole('alert').filter({hasText:'cannot print'}).waitFor()
  await click('Close',page.locator('dialog'))
  assert.deepEqual(errors,[])
  console.log('Style, page preview and export checks passed')
} catch(err) {
  const page=browser.contexts()[0].pages()[0]
  console.log(await page.locator('dialog').allTextContents())
  await page.screenshot({path:'output/playwright/export-error.png'})
  throw err
} finally {
  await browser.close()
  server.httpServer.close()
}

