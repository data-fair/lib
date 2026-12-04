import { shallowRef, readonly, watchEffect, onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue'

/** `to` is a path of the host application when the UI is embedded. */
export type Breadcrumb = { text: string, to?: string }

const current = shallowRef<Breadcrumb[]>([])

/** The last trail set, for a UI that renders it itself when it is not embedded. */
export const breadcrumbs = readonly(current)

const inFrame = () => typeof window !== 'undefined' && !!window.parent && window.parent !== window

/**
 * Set the breadcrumbs of the current page. Embedded in a frame, the trail is posted to the parent
 * (the data-fair back-office renders it above the frame); standalone it is only kept in `breadcrumbs`.
 */
export const setBreadcrumbs = (items: Breadcrumb[]) => {
  current.value = items
  if (inFrame()) window.parent.postMessage({ breadcrumbs: items }, '*')
}

/**
 * Keep the breadcrumbs in sync with a reactive trail for the lifetime of the calling component,
 * and clear them when it is unmounted (unless another page already replaced them).
 */
export const usePageBreadcrumbs = (items: MaybeRefOrGetter<Breadcrumb[]>) => {
  let last: Breadcrumb[] | undefined
  watchEffect(() => {
    last = toValue(items)
    setBreadcrumbs(last)
  })
  onScopeDispose(() => {
    if (current.value === last) setBreadcrumbs([])
  })
}
