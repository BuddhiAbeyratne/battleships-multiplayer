import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  RouterProvider,
  redirect,
} from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./styles.css"

const queryClient = new QueryClient()
const Rooms = lazyRouteComponent(() => import("./rooms"), "Rooms")
const TestStation = lazyRouteComponent(() => import("./station"), "TestStation")

const rootRoute = createRootRoute({ component: Outlet })
const testDevicesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/test-devices",
  component: lazyRouteComponent(() => import("./test-devices"), "TestDevices"),
})
function redirectToDeviceTests() {
  throw redirect({ to: "/test-devices", replace: true })
}
const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/station",
  beforeLoad: redirectToDeviceTests,
})
const gameMasterRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/game-master",
  beforeLoad: redirectToDeviceTests,
})
const testStationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/testing/$session/$team",
  component: TestStationPage,
})

function TestStationPage() {
  return <TestStation {...testStationRoute.useParams()} />
}

const roomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => (
    <>
      <p className="room-rotate">Turn your phone sideways to enter the room.</p>
      <Rooms />
    </>
  ),
})
const router = createRouter({
  routeTree: rootRoute.addChildren([
    roomRoute,
    testDevicesRoute,
    stationRoute,
    gameMasterRoute,
    testStationRoute,
  ]),
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing application root")
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
