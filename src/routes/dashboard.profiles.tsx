import { createFileRoute } from "@tanstack/react-router"

import { DashboardPageShell } from "@/components/dashboard/dashboard-page-shell"
import { ProfilesGrid } from "@/components/profiles/profiles-grid"
import { getDashboardPageDataFn } from "@/lib/dashboard-page-fns"

export const Route = createFileRoute("/dashboard/profiles")({
  loader: () => getDashboardPageDataFn({ data: { activeTab: "profiles" } }),
  component: DashboardProfilesPage,
})

function DashboardProfilesPage() {
  const data = Route.useLoaderData()

  return (
    <DashboardPageShell {...data}>
      <ProfilesGrid
        initialProfiles={data.profilesData.profiles}
        initialLibraries={data.profilesData.libraries}
        isSeerrConfigured={data.profilesData.isSeerrConfigured}
        initialError={data.profilesData.error}
      />
    </DashboardPageShell>
  )
}
