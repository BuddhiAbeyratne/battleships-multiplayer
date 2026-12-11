import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router"
import { Station } from "./station"
import "./styles.css"

const rootRoute = createRootRoute({ component: Outlet })
const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Station,
})
const router = createRouter({ routeTree: rootRoute.addChildren([stationRoute]) })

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
