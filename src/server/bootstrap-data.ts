import type {
  AppBootstrapData,
  DashboardSettingsBootstrap,
} from "@/lib/bootstrap-data"
import { configManager } from "@/lib/server/config.server"
import { isAccessRequestsEnabled } from "@/server/access-requests"
import { projectAccessRequestsSettingsDto } from "@/server/admin/access-requests"
import { projectAppSettingsDto } from "@/server/admin/app"
import { projectEmailConfigDto } from "@/server/admin/email"
import { isEmailConfigured } from "@/server/email"
import { ensureApplicationReady } from "@/server/readiness"
import { getCurrentRequest } from "@/server/request-context"
import { resolveSessionFromCookies } from "@/server/session-resolver"
import { runStartupTasks } from "@/server/startup"

runStartupTasks()

// A page runs the root, layout, and page loaders in parallel, and each needs the
// bootstrap. Sharing it per request resolves the session once instead of three
// times. React's cache() only deduplicates inside server components.
const bootstrapByRequest = new WeakMap<Request, Promise<AppBootstrapData>>()

export function getAppBootstrap(): Promise<AppBootstrapData> {
  const request = getCurrentRequest()
  const shared = bootstrapByRequest.get(request)
  if (shared) return shared

  const bootstrap = loadAppBootstrap()
  bootstrapByRequest.set(request, bootstrap)
  return bootstrap
}

async function loadAppBootstrap(): Promise<AppBootstrapData> {
  await ensureApplicationReady()
  const resolvedSession = await resolveSessionFromCookies({
    validationMode: "if-stale",
    allowStaleOnJellyfinFailure: true,
    touch: false,
  })
  const session = resolvedSession?.session ?? null

  return {
    configured: configManager.isConfigured(),
    needsOnboarding: configManager.needsOnboarding(),
    configError: session?.isAdmin ? configManager.getError() : null,
    app: configManager.isConfigured() ? projectAppSettingsDto() : null,
    emailConfigured: isEmailConfigured(),
    accessRequestsEnabled: isAccessRequestsEnabled(),
    session,
    shouldClearAuthCookies: resolvedSession?.shouldClearCookie ?? false,
  }
}

export async function getDashboardSettingsBootstrap(): Promise<DashboardSettingsBootstrap | null> {
  if (!configManager.isConfigured()) {
    return null
  }

  return {
    app: projectAppSettingsDto(),
    email: projectEmailConfigDto(),
    jellyfin: {
      internalUrl: configManager.jellyfin.internalUrl,
      externalUrl: configManager.jellyfin.externalUrl,
      apiKeySet: Boolean(configManager.jellyfin.apiKey),
      configPath: configManager.jellyfin.configPath,
      displayName: configManager.jellyfin.displayName,
    },
    seerr: {
      internalUrl: configManager.seerr?.internalUrl,
      externalUrl: configManager.seerr?.externalUrl,
      apiKeySet: Boolean(configManager.seerr?.apiKey),
    },
    memberOnboarding: configManager.memberOnboarding,
    accessRequests: await projectAccessRequestsSettingsDto(),
  }
}
