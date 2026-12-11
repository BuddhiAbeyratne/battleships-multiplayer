import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router"
import { Rooms } from "./rooms"
import { Station } from "./station"
import "./styles.css"

const rootRoute = createRootRoute({ component: Outlet })
const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/station",
  component: Station,
})
const roomRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <><p className="room-rotate">Turn your phone sideways to enter the room.</p><Rooms /></> })
const router = createRouter({ routeTree: rootRoute.addChildren([roomRoute, stationRoute]) })

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
