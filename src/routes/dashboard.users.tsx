import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"

import { AccessRequestsCard } from "@/components/access-requests/access-requests-card"
import { DashboardPageShell } from "@/components/dashboard/dashboard-page-shell"
import { UsersTable } from "@/components/users/users-table"
import type { UsersPageInputDto } from "@/lib/api/contracts/admin"
import { getDashboardPageDataFn } from "@/lib/dashboard-page-fns"

export const Route = createFileRoute("/dashboard/users")({
  // The server validates the search params. Parsing them here as well would put
  // the schema library in the bundle that every page loads.
  validateSearch: (search): UsersPageInputDto => search,
  loader: ({ location }) =>
    getDashboardPageDataFn({
      data: {
        activeTab: "users",
        users: location.search,
      },
    }),
  component: DashboardUsersPage,
})

function DashboardUsersPage() {
  const data = Route.useLoaderData()
  // Resets from fresh loader data whenever this tab opens; the card keeps it
  // current after decisions.
  const [pendingCount, setPendingCount] = useState(
    data.pendingAccessRequestCount,
  )

  return (
    <DashboardPageShell {...data} pendingAccessRequestCount={pendingCount}>
      <div className="space-y-4">
        <AccessRequestsCard
          initialData={data.accessRequestsData.data}
          initialError={data.accessRequestsData.error}
          onCountChange={setPendingCount}
        />
        <UsersTable
          initialData={data.usersData.data}
          initialQuery={data.usersData.query}
          initialError={data.usersData.error}
        />
      </div>
    </DashboardPageShell>
  )
}
