import { createFileRoute } from "@tanstack/react-router"

import { DashboardPageShell } from "@/components/dashboard/dashboard-page-shell"
import { InvitesGrid } from "@/components/invites/invites-grid"
import type { InvitesPageInputDto } from "@/lib/api/contracts/admin"
import { getDashboardPageDataFn } from "@/lib/dashboard-page-fns"

export const Route = createFileRoute("/dashboard/invites")({
  // The server validates the search params. Parsing them here as well would put
  // the schema library in the bundle that every page loads.
  validateSearch: (search): InvitesPageInputDto => search,
  loader: ({ location }) =>
    getDashboardPageDataFn({
      data: {
        activeTab: "invites",
        invites: location.search,
      },
    }),
  component: DashboardInvitesPage,
})

function DashboardInvitesPage() {
  const data = Route.useLoaderData()

  return (
    <DashboardPageShell {...data}>
      <InvitesGrid
        initialInvites={data.invitesData.invites}
        initialQuery={data.invitesData.query}
        availableProfiles={data.invitesData.profiles}
        initialError={data.invitesData.error}
      />
    </DashboardPageShell>
  )
}
