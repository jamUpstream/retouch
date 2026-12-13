import {chromium} from 'playwright'
import {preview} from 'vite'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'

const browser=await chromium.launch(existsSync(chromium.executablePath())?{}:{channel:'chrome'})
const server=await preview({preview:{host:'127.0.0.1',port:4188}})
try{
  const base=server.resolvedUrls.local[0]
  const issues=new Set()
  const errors=[]
  for(const theme of ['light','dark']){
    const page=await browser.newPage({reducedMotion:'reduce',hasTouch:true})
    page.setDefaultTimeout(6500)
    page.on('pageerror',err=>errors.push(err.message))
    await page.addInitScript(theme=>{
      localStorage.setItem('retouch.theme',theme)
      localStorage.setItem('retouch.interfaceSize','large')
    },theme)
    for(const [route,ready] of [['','.hero'],['privacy','.policy-page'],['cookies','.policy-page'],['analyze','.analysis-input'],['settings','.preferences'],['resumes','.folders'],['start','.setup'],['editor','.editor'],['resumes','.card-title']]){
      if(route==='editor') await page.getByRole('button',{name:'Skip'}).click()
      else await page.goto(base+route)
      if(!route) await page.getByRole('button',{name:'Got it',exact:true}).click()
      await page.locator(ready).waitFor()
      if(['','analyze','privacy','cookies'].includes(route)){
        const canonical='https://retouchcv.pages.dev/'+route
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),canonical)
        assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'),canonical)
      }
      await page.evaluate(()=>document.fonts.ready)
      const assets=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>[r.name,r.encodedBodySize]))
      assert.ok(!assets.some(([url])=>/\/assets\/(pdf-|pdf\.worker|word[.-])/.test(url)),route+' eagerly loads file libraries')
      if(!route) console.log('Landing JS bytes',assets.filter(([url])=>url.endsWith('.js')).reduce((sum,[,size])=>sum+size,0))
      await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
      for(const width of [320,390,768,820,1024,1440,2560]){
        await page.setViewportSize({width,height:width<400?740:900})
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
        if(overflow>1) issues.add((route||'landing')+' '+width+' overflow '+overflow)
        if(width!==390 && width!==1440) continue
        const violations=await page.evaluate(async()=>{
          const {violations}=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})
          return violations.map(v=>[v.id,v.nodes[0].target.join(' '),v.nodes[0].failureSummary.slice(0,150)])
        })
        for(const [id,target,reason] of violations) issues.add([route||'landing',theme,id,target,reason].join(' '))
      }
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  assert.deepEqual([...issues],[])
  console.log('Launch accessibility, responsive layout and lazy loading checks passed')
}finally{await browser.close();server.httpServer.close()}
