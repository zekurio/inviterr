"use client"

import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type ComponentType,
  type LazyExoticComponent,
} from "react"

/**
 * Keeps a dialog's code, and the form and schema libraries behind it, out of
 * the page bundle. The code loads once the page is idle, so it is normally
 * there before anyone clicks. Pass a function that imports the dialog.
 */
export function lazyDialog<Props extends { open: boolean }>(
  load: () => Promise<ComponentType<Props>>,
): ComponentType<Props> {
  const Dialog: LazyExoticComponent<ComponentType<Props>> = lazy(async () => ({
    default: await load(),
  }))

  return function LazyDialog(props: Props) {
    const [wasOpened, setWasOpened] = useState(props.open)
    if (props.open && !wasOpened) {
      setWasOpened(true)
    }

    useEffect(() => {
      // A failed preload is harmless: opening the dialog imports it again.
      const preload = () => void load().catch(() => {})
      // Safari has no requestIdleCallback.
      if (typeof window.requestIdleCallback !== "function") {
        const timeout = window.setTimeout(preload, 1_000)
        return () => window.clearTimeout(timeout)
      }
      const callback = window.requestIdleCallback(preload)
      return () => window.cancelIdleCallback(callback)
    }, [])

    if (!wasOpened) {
      return null
    }

    return (
      <Suspense fallback={null}>
        <Dialog {...props} />
      </Suspense>
    )
  }
}
