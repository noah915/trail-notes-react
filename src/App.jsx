import { useCallback, useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { apiRequest } from './api.js'
import { useAuth } from './auth/useAuth.js'
import HomePage from './pages/HomePage.jsx'
import ItemDetailsPage from './pages/ItemDetailsPage.jsx'
import ItemListPage from './pages/ItemListPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import SiteHeader from './components/SiteHeader.jsx'
import './App.css'

function App() {
  const [trails, setTrails] = useState([])
  const [trailStatus, setTrailStatus] = useState('loading')
  const [trailError, setTrailError] = useState('')
  const [savedIds, setSavedIds] = useState([])
  const [favoritesError, setFavoritesError] = useState('')
  const [savingIds, setSavingIds] = useState(() => new Set())
  const { status, user, clearUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    let active = true
    apiRequest('/trails')
      .then(({ data }) => {
        if (active) {
          setTrails(data)
          setTrailStatus('ready')
        }
      })
      .catch((error) => {
        if (active) {
          setTrailError(error.message)
          setTrailStatus('error')
        }
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    if (status === 'loading') return () => { active = false }
    if (status !== 'authenticated') return () => { active = false }
    apiRequest('/favorites')
      .then(({ data }) => {
        if (active) {
          setSavedIds(data.map((trail) => trail.id))
          setFavoritesError('')
        }
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) {
          clearUser()
          return
        }
        setFavoritesError(error.message)
      })
    return () => {
      active = false
    }
  }, [status, user, clearUser])

  const toggleSaved = useCallback(async (trailId) => {
    if (status !== 'authenticated') {
      navigate('/login', {
        state: { loginRequired: true, from: { pathname: location.pathname } },
      })
      return
    }

    setFavoritesError('')
    setSavingIds((currentIds) => new Set(currentIds).add(trailId))
    const isSaved = savedIds.includes(trailId)
    try {
      await apiRequest(`/favorites/${trailId}`, { method: isSaved ? 'DELETE' : 'PUT' })
      setSavedIds((currentIds) =>
        isSaved
          ? currentIds.filter((id) => id !== trailId)
          : [...currentIds, trailId],
      )
    } catch (error) {
      if (error.status === 401) {
        clearUser()
        navigate('/login', {
          replace: true,
          state: { loginRequired: true, from: { pathname: location.pathname } },
        })
      } else {
        setFavoritesError(error.message)
      }
    } finally {
      setSavingIds((currentIds) => {
        const nextIds = new Set(currentIds)
        nextIds.delete(trailId)
        return nextIds
      })
    }
  }, [clearUser, location.pathname, navigate, savedIds, status])
  const visibleSavedIds = status === 'authenticated' ? savedIds : []

  return (
    <>
      <SiteHeader />
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/items"
            element={
              <ItemListPage
                trails={trails}
                savedIds={visibleSavedIds}
                onToggleSaved={toggleSaved}
                savingIds={savingIds}
                isAuthenticated={status === 'authenticated'}
                isLoading={trailStatus === 'loading' || status === 'loading'}
                loadError={trailStatus === 'error' ? trailError : ''}
                favoritesError={status === 'authenticated' ? favoritesError : ''}
              />
            }
          />
          <Route
            path="/items/:id"
            element={
              <ItemDetailsPage
                trails={trails}
                isLoading={trailStatus === 'loading'}
                loadError={trailStatus === 'error' ? trailError : ''}
              />
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <SiteFooter />
    </>
  )
}

export default App
