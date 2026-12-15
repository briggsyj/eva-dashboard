import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("api/status", "routes/api.status.ts"),
  route("api/system", "routes/api.system.ts"),
  route("healthz", "routes/healthz.ts"),
  route("icons/:set/:name", "routes/icons.ts"),
] satisfies RouteConfig;
