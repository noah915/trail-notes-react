import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { routeRegions } from '../trailData.js'
import RouteFilters from '../components/RouteFilters.jsx'
import TrailList from '../components/TrailList.jsx'

function ItemListPage({
  trails,
  savedIds,
  onToggleSaved,
  savingIds,
  isAuthenticated,
  isLoading,
  loadError,
  favoritesError,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [activeRegion, setActiveRegion] = useState('All routes')
  const [savedOnly, setSavedOnly] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const visibleTrails = trails.filter((trail) => {
    const matchesSearch = `${trail.name} ${trail.park} ${trail.description}`
      .toLowerCase()
      .includes(searchTerm.trim().toLowerCase())
    const matchesRegion = activeRegion === 'All routes' || trail.region === activeRegion
    const matchesSaved = !savedOnly || savedIds.includes(trail.id)

    return matchesSearch && matchesRegion && matchesSaved
  })

  function clearFilters() {
    setSearchTerm('')
    setActiveRegion('All routes')
    setSavedOnly(false)
  }

  function handleSavedOnlyChange() {
    if (!isAuthenticated) {
      navigate('/login', {
        state: { loginRequired: true, from: { pathname: location.pathname } },
      })
      return
    }
    setSavedOnly((showingSaved) => !showingSaved)
  }

  return (
    <section className="route-section" aria-labelledby="routes-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">THE TRAIL INDEX <span>/</span> 2026 EDITION</p>
          <h1 id="routes-title">Routes worth the early start.</h1>
          <p className="section-description">Five hand-picked walks to help you make a day of it.</p>
        </div>
        <div className="route-count" aria-live="polite">
          <strong>{visibleTrails.length.toString().padStart(2, '0')}</strong>
          <span>ROUTES<br />SHOWN</span>
        </div>
      </div>

      <RouteFilters
        regions={routeRegions}
        activeRegion={activeRegion}
        onRegionChange={setActiveRegion}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        savedCount={savedIds.length}
        savedOnly={savedOnly}
        onSavedOnlyChange={handleSavedOnlyChange}
        isAuthenticated={isAuthenticated}
      />
      {loadError ? (
        <div className="empty-state" role="alert">
          <h2>Couldn’t load the trail catalog.</h2>
          <p>{loadError}</p>
          <button type="button" onClick={() => window.location.reload()}>Try again</button>
        </div>
      ) : isLoading ? (
        <p className="catalog-status" role="status">Loading trails…</p>
      ) : (
        <TrailList
          trails={visibleTrails}
          savedIds={savedIds}
          onToggleSaved={onToggleSaved}
          onClearFilters={clearFilters}
          isAuthenticated={isAuthenticated}
          savingIds={savingIds}
        />
      )}
      {favoritesError && <p className="auth-error" role="alert">{favoritesError}</p>}
    </section>
  )
}

export default ItemListPage
