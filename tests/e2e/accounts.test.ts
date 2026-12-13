import { test,expect,vi } from 'vitest'
import { preview } from 'vite'
import { chromium } from 'playwright'
import { existsSync,readFileSync } from 'node:fs'
import { generateKeyPair,exportJWK,SignJWT } from 'jose'
import { Miniflare,convertV4MiniflareOptions } from 'miniflare'
import { api } from '../../worker/api'
import { digest,type Env } from '../../worker/http'

test('guest transfer survives a lost response and account edits persist across sessions',async()=>{
  const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:'export default {}',d1Databases:['DB']}))
  const server=await preview({preview:{host:'127.0.0.1',port:4192}})
  const origin=new URL(server.resolvedUrls!.local[0]!).origin
  const browser=await chromium.launch(existsSync(chromium.executablePath())?{}:{channel:'chrome'})
  try {
    const db=await mf.getD1Database('DB')
    for(const sql of readFileSync('migrations/0001_accounts.sql','utf8').split(';').filter(t=>t.trim())) await db.prepare(sql).run()
    const env:Env={DB:db as unknown as Env['DB'],APP_ORIGIN:origin,GOOGLE_CLIENT_SECRET:crypto.randomUUID(),GOOGLE_CLIENT_ID:'local-client'}
    const {privateKey,publicKey}=await generateKeyPair('RS256')
    const page=await browser.newPage()
    page.setDefaultTimeout(6000)
    let challenge='',nonce='',lost=false,verified=false,offline=false,dropSave=false
    const real=globalThis.fetch
    vi.stubGlobal('fetch',async(url:string,options:RequestInit)=>{
      if(String(url)==='https://www.googleapis.com/oauth2/v3/certs') return Response.json({keys:[await exportJWK(publicKey)]})
      if(String(url)!=='https://oauth2.googleapis.com/token') return real(url,options)
      verified=await digest((options.body as URLSearchParams).get('code_verifier')!)===challenge
      const token=await new SignJWT({nonce,name:'Test user'}).setProtectedHeader({alg:'RS256'}).setSubject('local')
        .setIssuer('https://accounts.google.com').setAudience('local-client').setIssuedAt().setExpirationTime('1m').sign(privateKey)
      return Response.json({id_token:token})
    })
    await page.route('**/api/**',async route=>{
      const req=route.request()
      if(offline && req.method()==='PUT') return route.abort()
      const response=await api(new Request(req.url(),{method:req.method(),headers:await req.allHeaders(),body:req.postData()}),env)
      if(dropSave && req.method()==='PUT' && response.ok){
        dropSave=false
        return route.abort()
      }
      if(req.url().endsWith('/migrate') && req.postDataJSON().kind==='resume' && !lost && response.ok){
        lost=true
        return route.abort()
      }
      if(response.status===302){
        const cookie=response.headers.getSetCookie().at(-1)!
        let target=new URL(response.headers.get('location')!,origin)
        if(target.hostname==='accounts.google.com'){
          nonce=target.searchParams.get('nonce')!
          challenge=target.searchParams.get('code_challenge')!
          target=new URL('/api/auth/callback?code=test&state='+target.searchParams.get('state'),origin)
        }
        // Use local navigation so every redirected request passes through the test API.
        return route.fulfill({headers:{'set-cookie':cookie},contentType:'text/html',body:'<script>location.replace('+JSON.stringify(target.href)+')</script>'})
      }
      await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()})
    })
    const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await page.goto(origin+'/start')
    await page.getByRole('button',{name:'Got it',exact:true}).click()
    for(const action of ['Continue without an account','Marketing associate','Next','A few years in','Next','Start blank','Next','Next','Open my resume']) await click(action)
    await page.locator('.document').waitFor()
    await page.goto(origin+'/resumes')
    await click('Continue with Google')
    await page.locator('.profile-trigger').getByText('Test user').waitFor()
    expect(verified && lost).toBe(true)
    const localCount=()=>page.evaluate(()=>new Promise<number>(resolve=>{
      const open=indexedDB.open('retouch')
      open.onsuccess=()=>{
        const q=open.result.transaction('guest').objectStore('guest').get('library')
        q.onsuccess=()=>{resolve(q.result?.resumes.length??0);open.result.close()}
      }
    }))
    expect(await localCount()).toBe(1)
    await click('Retry transfer')
    await page.waitForFunction(()=>!document.querySelector('[role=alert]') && document.querySelector('.card'))
    expect(await localCount()).toBe(0)
    expect(await page.locator('.card').count()).toBe(1)
    await page.locator('.folders button').filter({hasText:'Drafts'}).click()
    await click('Folder options for Drafts')
    await click('Delete folder')
    await page.getByRole('dialog').getByRole('button',{name:'Delete folder'}).click()
    await page.getByText('Folder deleted. Your resumes are safe.').waitFor()
    await page.reload()
    await page.locator('.card').waitFor()
    expect(await page.locator('.folders button').filter({hasText:'Drafts'}).count()).toBe(0)
    await page.locator('.card a').first().click()
    const name=page.locator('.document [data-field="Full name"]')
    await name.fill('Account test')
    await page.locator('[data-state=Saved]').waitFor()
    await page.reload()
    await name.waitFor()
    expect(await name.inputValue()).toBe('Account test')
    offline=true
    await name.fill('Preserve offline edit')
    await page.locator('[data-state=Unsaved]').waitFor()
    await page.reload()
    offline=false
    await name.waitFor()
    await page.locator('[data-state=Saved]').waitFor()
    expect(await name.inputValue()).toBe('Preserve offline edit')
    await page.reload()
    await name.waitFor()
    expect(await name.inputValue()).toBe('Preserve offline edit')
    dropSave=true
    await name.fill('Lost acknowledgment')
    await page.locator('[data-state=Unsaved]').waitFor()
    await click('Retry')
    await page.locator('[data-state=Saved]').waitFor()
    await page.goto(origin+'/resumes')
    await page.locator('.profile-trigger').click()
    await click('Edit display name')
    await page.getByLabel('Display name',{exact:true}).fill('Test Writer')
    await click('Save name')
    await page.locator('.profile-identity').getByText('Test Writer').waitFor()
    await click('Sign out')
    await page.getByRole('button',{name:'Continue with Google'}).waitFor()
    expect(await page.locator('.card').count()).toBe(0)
    await click('Continue with Google')
    await page.locator('.profile-trigger').getByText('Test Writer').waitFor()
    expect(await page.locator('.card').count()).toBe(1)
    await page.goto(origin+'/analyze')
    await page.getByLabel('Saved resumes').selectOption({index:1})
    await click('Scan resume')
    await page.locator('.score-card button').click()
    await name.waitFor()
    expect(await name.inputValue()).toBe('Lost acknowledgment')
    await page.goto(origin+'/start?template=Classic')
    await page.getByText('Welcome back, Test Writer').waitFor()
    await click('Skip')
    await page.locator('.document.Classic').waitFor()
    expect(await name.inputValue()).toBe('')
    await page.reload()
    await page.locator('.document.Classic').waitFor()
  } finally {
    vi.unstubAllGlobals()
    await browser.close()
    server.httpServer.close()
    await mf.dispose()
  }
},45000)
