import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ServerStatusProvider } from "./hooks/useServerStatus";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ServerStatusProvider>
        <App />
      </ServerStatusProvider>
    </BrowserRouter>
  </StrictMode>,
);
