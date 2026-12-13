import {readFile,writeFile} from 'node:fs/promises'

const base='https://retouchcv.pages.dev/'
const html=await readFile('dist/index.html','utf8')
const pages=[
  ['privacy','privacy','Privacy Policy | Retouch','How Retouch handles resumes, account information and optional AI requests.'],
  ['cookies','cookies','Cookie Policy | Retouch','Learn how Retouch uses sign-in cookies and browser storage and how to manage them.'],
  ['index','', 'Free Resume Builder | Retouch',html.match(/<meta name="description" content="([^"]+)"/)[1]],
  ['analyze','analyze','Free Resume Analyzer | Retouch','Check your resume for ATS readability and missing details. Review suggested edits and choose which changes to keep.']
]
for(const [file,path,title,description] of pages){
  const url=base+path
  const tags=`<meta name="description" content="${description}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Retouch" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${base}social.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Retouch resume builder with a sample resume" />
  <meta name="twitter:card" content="summary_large_image" />`
  await writeFile('dist/'+file+'.html',html.replace(/<title>.*?<\/title>/,`<title>${title}</title>`)
    .replace(/<meta name="description"[^>]+>/,tags))
}
