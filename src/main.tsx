import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

const root = createRoot(document.getElementById("root")!);

// Dev only (dropped from production builds): /?share renders the link card.
if (import.meta.env.DEV && location.search === "?share") {
  import("./dev/ShareCard").then(({ default: ShareCard }) =>
    root.render(<ShareCard />),
  );
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
