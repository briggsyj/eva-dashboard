import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("3d", "routes/three-d.tsx", { id: "three-d" }),
  route("3d/:scene", "routes/three-d.tsx", { id: "three-d-scene" }),
  route("api/status", "routes/api.status.ts"),
  route("api/system", "routes/api.system.ts"),
  route("login", "routes/login.ts"),
  route("logout", "routes/logout.ts"),
  route("healthz", "routes/healthz.ts"),
  route("icons/:set/:name", "routes/icons.ts"),
  route("favicon.svg", "routes/favicon.ts", { id: "favicon-default" }),
  route("favicon", "routes/favicon.ts", { id: "favicon-file" }),
  route("favicon.ico", "routes/favicon-ico.ts"),
  route("apple-touch-icon.png", "routes/apple-touch-icon.ts"),
] satisfies RouteConfig;
