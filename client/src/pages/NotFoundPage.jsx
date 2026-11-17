import AppLink from '../components/ui/AppLink.jsx'
export default function NotFoundPage() {
  return <section className="content-page narrow"><p className="eyebrow">404 / ROUTE NOT FOUND</p><h1>THIS PAGE DOES NOT EXIST.</h1><p className="muted">The route has not been added to Hello Dunia yet.</p><AppLink className="btn btn-primary" to="/">Return home</AppLink></section>
}
