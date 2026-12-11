import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router"
import { GameMaster } from "./game-master"
import { Station } from "./station"
import "./styles.css"

const rootRoute = createRootRoute({ component: Outlet })
const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Station,
})
const gameMasterRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/game-master",
  component: GameMaster,
})
const router = createRouter({ routeTree: rootRoute.addChildren([stationRoute, gameMasterRoute]) })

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
