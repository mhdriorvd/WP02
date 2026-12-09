import type { Env } from '../env';
import { jsonResponse } from '../lib/http';
import { isAuthenticatedRequest, missingCmsConfig } from '../lib/auth';

/** GET /api/cms/status. Publik; `missingConfig` hanya berisi nama config, tidak pernah nilainya. */
export async function handleStatus(request: Request, env: Env): Promise<Response> {
  const missingConfig = missingCmsConfig(env);
  const writable = missingConfig.length === 0;
  const authenticated = writable ? await isAuthenticatedRequest(request, env) : false;
  return jsonResponse({
    writable,
    authenticated,
    templateVersion: typeof env.TEMPLATE_VERSION === 'string' ? env.TEMPLATE_VERSION : '',
    supportContact: typeof env.SUPPORT_CONTACT === 'string' ? env.SUPPORT_CONTACT.trim() : '',
    ...(missingConfig.length > 0 ? { missingConfig } : {}),
  });
}
