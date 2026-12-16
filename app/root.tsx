import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from "react-router";
import { useEffect } from "react";
import { configStatus, faviconKind, getConfig } from "~/server/config.server";
import type { Route } from "./+types/root";
import "./fonts.css";
import "./app.css";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..700&family=Barlow+Condensed:wght@500;700&family=Courier+Prime:wght@400;700&family=Geist+Mono:wght@400..700&family=Geist:wght@400..700&family=League+Gothic&family=Newsreader:wght@600;700&family=Share+Tech+Mono&family=Shippori+Mincho+B1:wght@800&display=swap",
  },
];

/** Where the browser finds the icon: `favicon:` from services.yaml (a file is served at /favicon), or null for the built-in one. */
export function loader() {
  try {
    const favicon = getConfig().favicon;
    // ?v= makes the browser fetch the icon again after a reload of services.yaml or the favicon file
    return { favicon: favicon && faviconKind(favicon) === "file" ? `/favicon?v=${configStatus().version}` : favicon };
  } catch {
    return { favicon: null }; // the home route reports the broken config
  }
}

export function Layout({ children }: { children: React.ReactNode }) {
  const favicon = useRouteLoaderData<typeof loader>("root")?.favicon ?? null;
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href={favicon ?? "/favicon.svg"} />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  // A broken services.yaml is reloaded live: try the page again every 30 s until it works.
  useEffect(() => {
    const id = setInterval(() => location.reload(), 30_000);
    return () => clearInterval(id);
  }, []);
  const text = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : "Unknown error";
  return (
    <main style={{ padding: 32, color: "#f4e8dc", background: "#060405", minHeight: "100vh", fontFamily: "monospace" }}>
      <h1 style={{ color: "#e31c18" }}>DASHBOARD ERROR</h1>
      <pre style={{ whiteSpace: "pre-wrap" }}>{text}</pre>
    </main>
  );
}
