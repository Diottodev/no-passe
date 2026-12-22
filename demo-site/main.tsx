// Public build: deliberately omit auth, private routes and database clients.
import { createRoot } from "react-dom/client";
import {
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  lazyRouteComponent,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { Route as home } from "@/routes/index";
import { Route as layout } from "@/routes/demo";
import "@/styles.css";
import type { ComponentType } from "react";

const root = createRootRoute({ notFoundComponent: home.options.component });
const index = createRoute({
  getParentRoute: () => root,
  path: "/",
  component: home.options.component,
});
const demo = createRoute({
  getParentRoute: () => root,
  path: "demo",
  component: layout.options.component,
});
type DemoPage = { Route: { options: { component: ComponentType } } };
const pages = import.meta.glob<DemoPage>("../src/routes/demo/*.tsx");
const routes = Object.entries(pages).map(([file, load]) =>
  createRoute({
    getParentRoute: () => demo,
    path: file
      .split("/")
      .pop()!
      .replace(/\.tsx$/, ""),
    component: lazyRouteComponent(async () => ({
      default: (await load()).Route.options.component,
    })),
  }),
);
const router = createRouter({
  routeTree: root.addChildren([index, demo.addChildren(routes)]),
  scrollRestoration: true,
});
createRoot(document.getElementById("root")!).render(
  <>
    <RouterProvider router={router} />
    <Toaster position="bottom-center" />
  </>,
);
