import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { Login } from '../features/auth/Login'
import { RequireAuth, RequireRole } from '../features/auth/session'
import { Profile } from '../features/auth/Profile'
import { Today } from '../features/meals/Today'
import { MealDetail } from '../features/meals/MealDetail'
import { FullMenu } from '../features/menu/FullMenu'
import { Announcements } from '../features/announcements/Announcements'
import { Suggestions } from '../features/suggestions/Suggestions'
import { Favourites } from '../features/favourites/Favourites'
import { PollPage } from '../features/polls/Polls'
import { Layout } from './layouts'
import { Heading, Skeleton } from '../shared/components/ui'
const Dashboard = lazy(() =>
  import('../features/admin/dashboard/Dashboard').then((m) => ({ default: m.Dashboard })),
)
const Editor = lazy(() =>
  import('../features/admin/menu-editor/Editor').then((m) => ({ default: m.Editor })),
)
const AdminAnnouncements = lazy(() =>
  import('../features/admin/announcements/AdminAnnouncements').then((m) => ({
    default: m.AdminAnnouncements,
  })),
)
const AdminIssues = lazy(() =>
  import('../features/admin/issues/AdminIssues').then((m) => ({ default: m.AdminIssues })),
)
const AdminPolls = lazy(() =>
  import('../features/admin/polls/AdminPolls').then((m) => ({ default: m.AdminPolls })),
)
const Budget = lazy(() =>
  import('../features/admin/budget/Budget').then((m) => ({ default: m.Budget })),
)
const Monthly = lazy(() =>
  import('../features/admin/reports/Monthly').then((m) => ({ default: m.Monthly })),
)
const pending = (children: ReactNode) => <Suspense fallback={<Skeleton />}>{children}</Suspense>
function RouteError() {
  const error = useRouteError()
  return (
    <main className="startup">
      <Heading
        title={
          isRouteErrorResponse(error) && error.status === 404
            ? 'Page not found'
            : 'Couldn’t open this page'
        }
        sub="Return to your workspace to continue."
      />
      <Link className="button primary" to="/">
        Go to workspace
      </Link>
    </main>
  )
}
export const router = createBrowserRouter([
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  { path: '/admin/login', element: <Login staff />, errorElement: <RouteError /> },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      {
        element: <RequireRole role="student" />,
        children: [
          {
            element: <Layout />,
            children: [
              { path: '/', element: <Today /> },
              { path: '/menu', element: <FullMenu /> },
              { path: '/meal/:mealId', element: <MealDetail /> },
              { path: '/announcements', element: <Announcements /> },
              { path: '/suggestions', element: <Suggestions /> },
              { path: '/favourites', element: <Favourites /> },
              { path: '/polls/:pollId', element: <PollPage /> },
              { path: '/profile', element: <Profile /> },
            ],
          },
        ],
      },
      {
        element: <RequireRole role="mess_admin" />,
        children: [
          {
            path: '/admin',
            element: <Layout admin />,
            children: [
              { index: true, element: pending(<Dashboard />) },
              { path: 'menu', element: pending(<Editor />) },
              { path: 'announcements', element: pending(<AdminAnnouncements />) },
              { path: 'issues', element: pending(<AdminIssues />) },
              { path: 'polls', element: pending(<AdminPolls />) },
              { path: 'budget', element: pending(<Budget />) },
              { path: 'reports/monthly', element: pending(<Monthly />) },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <RouteError /> },
])
