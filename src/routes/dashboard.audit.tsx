import { createFileRoute } from "@tanstack/react-router"

import { AuditLogTable } from "@/components/audit/audit-log-table"
import { DashboardPageShell } from "@/components/dashboard/dashboard-page-shell"
import type { AuditEventFiltersDto } from "@/lib/api/contracts/admin"
import { getDashboardPageDataFn } from "@/lib/dashboard-page-fns"

export const Route = createFileRoute("/dashboard/audit")({
  // The server validates the search params. Parsing them here as well would put
  // the schema library in the bundle that every page loads.
  validateSearch: (search): AuditEventFiltersDto => search,
  // Search params hold the filters, so filtering re-runs the loader; further
  // pages are appended client-side as the admin scrolls.
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    getDashboardPageDataFn({
      data: {
        activeTab: "audit",
        audit: deps,
      },
    }),
  component: DashboardAuditPage,
})

function DashboardAuditPage() {
  const data = Route.useLoaderData()

  return (
    <DashboardPageShell {...data}>
      <AuditLogTable
        initialPage={data.auditData.page}
        initialFilters={data.auditData.filters}
        initialError={data.auditData.error}
      />
    </DashboardPageShell>
  )
}
