import { useEffect } from 'react'

const CLIPBOARD_EVENTS = ['copy', 'cut', 'paste', 'contextmenu', 'beforeinput']

// People paste emails and passwords from password managers, so sign-in boxes stay usable.
const isCredential = target => target?.tagName === 'INPUT' && ['email', 'password'].includes(target.type)

export function blockClipboard(event) {
  if (event.type === 'beforeinput' && !['insertFromPaste', 'insertFromDrop'].includes(event.inputType)) return
  if (event.type !== 'contextmenu' && isCredential(event.target)) return
  event.preventDefault()
  event.stopImmediatePropagation()
}

// Capture on window runs before the code editor's own handlers. Activity drag and drop is untouched.
export function useCopyProtection(enabled) {
  useEffect(() => {
    if (!enabled) return
    for (const type of CLIPBOARD_EVENTS) window.addEventListener(type, blockClipboard, true)
    return () => { for (const type of CLIPBOARD_EVENTS) window.removeEventListener(type, blockClipboard, true) }
  }, [enabled])
}
