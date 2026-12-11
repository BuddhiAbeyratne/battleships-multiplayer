import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { GameMaster } from "./game-master"
import { Rooms } from "./rooms"
import { Station, TestStation } from "./station"
import "./styles.css"

const rootRoute = createRootRoute({ component: Outlet })
const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/station",
  component: Station,
})
const gameMasterRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/game-master",
  component: GameMaster,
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
  routeTree: rootRoute.addChildren([roomRoute, stationRoute, gameMasterRoute, testStationRoute]),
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
    <RouterProvider router={router} />
  </StrictMode>,
)
