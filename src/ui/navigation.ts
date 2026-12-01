/**
 * Keep one same-document entry above the workshop while an inner screen or sheet is open.
 * The live run decides where Back can go. Visiting history never replays a purchase or move.
 */
function workshopHistory(isInside: () => boolean, back: () => void) {
  const guarded = () => history.state?.blockalchemy === 'inside'
  let draining = false
  function sync() {
    if (draining) return
    if (isInside() && !guarded()) history.pushState({ blockalchemy: 'inside' }, '')
    if (!isInside() && guarded()) {
      draining = true
      history.back()
    }
  }
  window.addEventListener('popstate', () => {
    if (draining) draining = false
    else if (!guarded() && isInside()) back()
    sync()
  })
  // Closing a sheet and opening a child view may happen in the same action.
  return () => queueMicrotask(sync)
}


// Reserve Back synchronously on the first tap, even while the requested chunk is in flight.
let serial = 0
let pending = false
export const navigation = {
  inside: () => false,
  back: () => {},
}
export const syncHistory = workshopHistory(
  () => pending || navigation.inside(),
  () => {
    if (pending) { pending = false; serial++ }
    else navigation.back()
  },
)
export function beginIntent() {
  pending = true
  syncHistory()
  return ++serial
}
export const currentIntent = (id: number) => serial === id
export function finishIntent(id: number) {
  if (currentIntent(id)) pending = false
  syncHistory()
}
