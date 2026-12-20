import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

// Dev only: ?share renders the link-card composition (see src/dev/ShareCard).
// `import.meta.env.DEV` is false in production builds, so this branch and the
// lazy import are removed from the bundle.
const ShareCard =
  import.meta.env.DEV && new URLSearchParams(location.search).has("share")
    ? lazy(() => import("./dev/ShareCard"))
    : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {ShareCard ? (
      <Suspense>
        <ShareCard />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
