import { navigate } from '../../app/router.js'

export default function AppLink({ to, children, ...props }) {
  function handleClick(event) {
    props.onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === '_blank') return
    event.preventDefault()
    navigate(to)
  }
  return <a {...props} href={to} onClick={handleClick}>{children}</a>
}
