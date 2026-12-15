import LoginPage from './components/LoginPage'
import Layout from './components/Layout'
import { Button, PageHeader, Spinner, ToastProvider } from './components/ui'
import { AuthProvider, useAuth } from './lib/auth'
import { navigate, RouterProvider, useRoute } from './lib/router'
import DashboardPage from './pages/DashboardPage'
import ArticleListPage from './pages/ArticleListPage'
import ArticleFormPage from './pages/ArticleFormPage'
import AdListPage from './pages/AdListPage'
import AdFormPage from './pages/AdFormPage'
import CategoriesPage from './pages/CategoriesPage'
import CitiesPage from './pages/CitiesPage'
import UsersPage from './pages/UsersPage'

function Splash() {
  return (
    <div class="flex min-h-screen items-center justify-center gap-2 bg-gray-950 text-sm text-gray-500">
      <Spinner /> Cargando panel…
    </div>
  )
}

function NotFound() {
  return (
    <div class="space-y-4">
      <PageHeader title="Página no encontrada" />
      <p class="text-sm text-gray-400">La dirección no corresponde a ninguna sección del panel.</p>
      <Button onClick={() => navigate('/')}>Ir al resumen</Button>
    </div>
  )
}

function AccessDenied() {
  return (
    <div class="space-y-4">
      <PageHeader title="Sin acceso" />
      <p class="text-sm text-gray-400">
        Esta sección solo está disponible para administradores.
      </p>
      <Button onClick={() => navigate('/')}>Ir al resumen</Button>
    </div>
  )
}

function PageRoutes() {
  const { isAdmin } = useAuth()
  const { path } = useRoute()
  const segments = path.split('/').filter(Boolean)

  if (segments.length === 0) {
    return <DashboardPage />
  }

  const [section, second] = segments

  if (section === 'articulos') {
    if (!second) return <ArticleListPage />
    if (second === 'nuevo') return <ArticleFormPage />
    if (/^\d+$/.test(second)) return <ArticleFormPage id={second} />
    return <NotFound />
  }

  if (section === 'anuncios') {
    if (!second) return <AdListPage />
    if (second === 'nuevo') return <AdFormPage />
    if (/^\d+$/.test(second)) return <AdFormPage id={second} />
    return <NotFound />
  }

  if (section === 'categorias') {
    return isAdmin ? <CategoriesPage /> : <AccessDenied />
  }

  if (section === 'ciudades') {
    return isAdmin ? <CitiesPage /> : <AccessDenied />
  }

  if (section === 'usuarios') {
    return isAdmin ? <UsersPage /> : <AccessDenied />
  }

  return <NotFound />
}

function Shell() {
  const { user, loading } = useAuth()

  if (loading) return <Splash />
  if (!user) return <LoginPage />

  return (
    <Layout>
      <PageRoutes />
    </Layout>
  )
}

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <RouterProvider>
          <Shell />
        </RouterProvider>
      </ToastProvider>
    </AuthProvider>
  )
}
