import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../api.js'
import { useAuth } from '../auth/useAuth.js'

function DashboardPage() {
  const [favorites, setFavorites] = useState([])
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const { user, clearUser } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true

    apiRequest('/favorites')
      .then(({ data }) => {
        if (active) setFavorites(data)
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) {
          clearUser()
          navigate('/login', {
            replace: true,
            state: { loginRequired: true, from: { pathname: '/dashboard' } },
          })
          return
        }
        setErrorMessage(error.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [clearUser, navigate])

  return (
    <section className="account-page" aria-labelledby="account-title">
      <p className="section-kicker">YOUR TRAIL NOTES ACCOUNT</p>
      <h1 id="account-title">Account dashboard</h1>
      <p className="signed-in-badge" role="status">Signed in</p>
      {isLoading && <p role="status">Loading your account from the backend…</p>}
      {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
      {user && (
        <div className="account-card">
          <h2>Authenticated profile</h2>
          <dl>
            <div><dt>Username</dt><dd>{user.username}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            <div><dt>Account ID</dt><dd>{user.id}</dd></div>
          </dl>
          <p className="api-success">
            This profile was loaded from the protected <code>GET /auth/me</code> endpoint.
          </p>
        </div>
      )}
      {user && (
        <div className="account-card">
          <h2>Saved hikes</h2>
          {favorites.length === 0 ? (
            <p className="api-success">You haven’t saved any trails yet. Browse the guide to add one.</p>
          ) : (
            <ul className="saved-trail-list">
              {favorites.map((trail) => (
                <li key={trail.id}>
                  <Link to={`/items/${trail.id}`}>{trail.name}</Link>
                  <span>{trail.region} · {trail.distance}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="api-success">
            Your shortlist is stored with your account by the protected <code>GET /favorites</code> endpoint.
          </p>
        </div>
      )}
      <Link className="home-browse-link" to="/items">Browse all trails</Link>
    </section>
  )
}

export default DashboardPage
