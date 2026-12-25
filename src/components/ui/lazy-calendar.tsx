"use client"

import { lazy, Suspense, type ComponentProps } from "react"

const loadCalendar = () => import("@/components/ui/calendar")

const CalendarImpl = lazy(async () => {
  const { Calendar } = await loadCalendar()
  return { default: Calendar }
})

/** Call on hover or focus of the control that opens the calendar. */
export function preloadCalendar(): void {
  // A failed preload is harmless: opening the calendar imports it again.
  void loadCalendar().catch(() => {})
}

/**
 * The calendar with its date library, loaded on first use. It is larger than
 * the page around it and most visits never open one.
 */
export function LazyCalendar(props: ComponentProps<typeof CalendarImpl>) {
  return (
    <Suspense fallback={<div className="h-75 w-62" />}>
      <CalendarImpl {...props} />
    </Suspense>
  )
}
