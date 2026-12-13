import { execFileSync } from 'node:child_process'

const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim()
const wrangler = (args, stdio = 'inherit') => execFileSync(process.execPath,
  ['node_modules/wrangler/bin/wrangler.js', ...args], {encoding:'utf8', stdio})

function checkTree() {
  if (git('branch','--show-current') !== 'main' || git('status','--porcelain')) {
    throw Error('Commit the intended changes on main before releasing.')
  }
}

checkTree()
const commit = git('rev-parse','HEAD')
const remote = git('remote','get-url','--push','origin')
if (!/^(https:\/\/github\.com\/|git@github\.com:)jamUpstream\/retouch(\.git)?$/i.test(remote)) {
  throw Error('Expected origin to point to jamUpstream/retouch.')
}
execFileSync('git',['push','-u','origin','main'],{stdio:'inherit'})
if (git('ls-remote','origin','refs/heads/main').split(/\s/)[0] !== commit) {
  throw Error('GitHub main differs from the local commit. Deployment stopped.')
}
process.env.WRANGLER_HIDE_BANNER='true'
const {accounts} = JSON.parse(wrangler(['whoami','--json'],['ignore','pipe','inherit']))
const matches = accounts?.filter(account => account.name === 'Web Apps')
if (matches?.length !== 1) throw Error('Sign in to the Web Apps account with Wrangler.')
process.env.CLOUDFLARE_ACCOUNT_ID = matches[0].id
checkTree()
if (git('rev-parse','HEAD') !== commit) throw Error('The local commit changed during release.')
wrangler(['pages','deploy','dist','--project-name','retouchcv','--branch','main','--commit-hash',commit])
console.log('Production: https://retouchcv.pages.dev')
