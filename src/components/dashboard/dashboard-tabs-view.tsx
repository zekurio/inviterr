"use client"

import { useNavigate, useRouter } from "@tanstack/react-router"
import {
  ScrollText,
  Settings2,
  Ticket,
  Tv,
  User,
  type LucideIcon,
} from "lucide-react"
import type { ReactNode } from "react"
import { toast } from "sonner"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DashboardSettingsDirtyProvider,
  useDashboardSettingsActiveTabDirty,
} from "@/hooks/use-dashboard-settings-dirty"
import {
  getDashboardTabPath,
  isDashboardTab,
  type DashboardSettingsTab,
  type DashboardTab,
} from "@/lib/dashboard-tabs"
import { useTranslations } from "@/lib/i18n"

const DASHBOARD_TABS_BASE_ID = "dashboard-tabs"
const MOBILE_TAB_CLASS_NAME =
  "data-[state=active]:text-primary h-full flex-1 flex-col gap-0.5 px-1 py-1 text-center text-[10px] leading-tight whitespace-normal after:hidden"

const DASHBOARD_TAB_NAV_ITEMS: Array<{
  value: DashboardTab
  labelKey:
    | "nav.invites"
    | "nav.profiles"
    | "nav.users"
    | "nav.audit"
    | "nav.settings"
  Icon: LucideIcon
}> = [
  { value: "invites", labelKey: "nav.invites", Icon: Ticket },
  { value: "profiles", labelKey: "nav.profiles", Icon: Tv },
  { value: "users", labelKey: "nav.users", Icon: User },
  { value: "audit", labelKey: "nav.audit", Icon: ScrollText },
  { value: "settings", labelKey: "nav.settings", Icon: Settings2 },
]

function getTabTriggerId(baseId: string, value: string): string {
  return `${baseId}-trigger-${value}`
}

function getTabContentId(baseId: string, value: string): string {
  return `${baseId}-content-${value}`
}

interface DashboardTabsViewProps {
  activeTab: DashboardTab
  activeSettingsTab: DashboardSettingsTab
  pendingAccessRequestCount: number
  children: ReactNode
}

function DashboardTabsViewInner({
  activeTab,
  activeSettingsTab,
  pendingAccessRequestCount,
  children,
}: DashboardTabsViewProps) {
  const navigate = useNavigate()
  const router = useRouter()
  const t = useTranslations()
  const pendingLabel = t("accessRequests.pendingCount", {
    count: pendingAccessRequestCount,
  })
  const activeSettingsTabDirty =
    useDashboardSettingsActiveTabDirty(activeSettingsTab)

  function handleTabChange(value: string): void {
    if (!isDashboardTab(value)) {
      return
    }

    if (value === activeTab) {
      return
    }

    if (activeTab === "settings" && activeSettingsTabDirty) {
      toast.error(t("profile.saveOrResetToSwitchTabs"), {
        id: "dashboard-tab-switch-blocked",
      })
      return
    }

    void navigate({
      to: getDashboardTabPath(value, activeSettingsTab),
      replace: true,
    })
  }

  // Tabs are not links, so the router cannot preload them on intent by itself.
  function preloadTab(value: DashboardTab): void {
    const route =
      value === "settings"
        ? router.routesByPath["/dashboard/settings/$settingsTab"]
        : router.routesByPath[`/dashboard/${value}`]
    void router.loadRouteChunk(route)
  }

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
      <TabsList className="hidden md:inline-flex">
        {DASHBOARD_TAB_NAV_ITEMS.map(({ value, labelKey }) => (
          <TabsTrigger
            key={value}
            value={value}
            onPointerEnter={() => preloadTab(value)}
            onFocus={() => preloadTab(value)}
            id={getTabTriggerId(DASHBOARD_TABS_BASE_ID, value)}
            aria-controls={getTabContentId(DASHBOARD_TABS_BASE_ID, value)}
          >
            {t(labelKey)}
            {value === "users" && pendingAccessRequestCount > 0 && (
              <>
                <span
                  aria-hidden
                  className="bg-primary text-primary-foreground ml-1.5 min-w-5 rounded-full px-1.5 text-xs leading-5 tabular-nums"
                >
                  {pendingAccessRequestCount}
                </span>
                <span className="sr-only">{pendingLabel}</span>
              </>
            )}
          </TabsTrigger>
        ))}
      </TabsList>

      {DASHBOARD_TAB_NAV_ITEMS.map(({ value }) => (
        <TabsContent
          key={value}
          value={value}
          id={getTabContentId(DASHBOARD_TABS_BASE_ID, value)}
          aria-labelledby={getTabTriggerId(DASHBOARD_TABS_BASE_ID, value)}
          className="md:mt-4"
        >
          {children}
        </TabsContent>
      ))}

      <TabsList className="bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] items-stretch justify-between gap-0 border-t border-b-0 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {DASHBOARD_TAB_NAV_ITEMS.map(({ value, labelKey, Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            onPointerEnter={() => preloadTab(value)}
            onFocus={() => preloadTab(value)}
            className={MOBILE_TAB_CLASS_NAME}
            aria-label={
              value === "users" && pendingAccessRequestCount > 0
                ? `${t(labelKey)}, ${pendingLabel}`
                : t(labelKey)
            }
          >
            <span className="relative">
              <Icon className="h-4 w-4" />
              {value === "users" && pendingAccessRequestCount > 0 && (
                <span
                  aria-hidden
                  className="bg-primary text-primary-foreground absolute -top-1.5 left-2.5 min-w-4 rounded-full px-1 text-[9px] leading-4 tabular-nums"
                >
                  {pendingAccessRequestCount}
                </span>
              )}
            </span>
            {t(labelKey)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

export function DashboardTabsView(props: DashboardTabsViewProps) {
  return (
    <DashboardSettingsDirtyProvider>
      <DashboardTabsViewInner {...props} />
    </DashboardSettingsDirtyProvider>
  )
}
