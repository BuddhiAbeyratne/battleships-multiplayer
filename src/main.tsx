import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  RouterProvider,
  redirect,
  useRouterState,
} from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { AudioPreferencesProvider } from "./audio-preferences"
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

function RoomLayout() {
  const settings = useRouterState({
    select: (state) => state.location.pathname === "/settings/audio",
  })
  return (
    <AudioPreferencesProvider>
      <div hidden={settings}>
        <p className="room-rotate">Turn your phone sideways to enter the room.</p>
        <Rooms />
      </div>
      <Outlet />
    </AudioPreferencesProvider>
  )
}
const playLayout = createRoute({
  getParentRoute: () => rootRoute,
  id: "play",
  component: RoomLayout,
})
const roomRoute = createRoute({ getParentRoute: () => playLayout, path: "/" })
const settingsRoute = createRoute({
  getParentRoute: () => playLayout,
  path: "settings/audio",
  component: lazyRouteComponent(() => import("./audio-settings"), "AudioSettings"),
})
const router = createRouter({
  routeTree: rootRoute.addChildren([
    playLayout.addChildren([roomRoute, settingsRoute]),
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
