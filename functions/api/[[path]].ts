import type { PagesFunction } from '@cloudflare/workers-types'
import { api } from '../../worker/api'
import type { Env } from '../../worker/http'

export const onRequest:PagesFunction<Env>=({request,env})=>api(request as unknown as Request,env) as unknown as Promise<import('@cloudflare/workers-types').Response>
