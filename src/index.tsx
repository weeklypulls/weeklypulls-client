import "./instrument";

import * as Sentry from "@sentry/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { App as AntApp, Result } from "antd";
import { isAxiosError } from "axios";
import { createRoot } from "react-dom/client";
import { BrowserRouter as Router } from "react-router-dom";

import App from "./components/App";
import createStore from "./store";
import { StoreContext } from "./storeContext";

// Central QueryClient instance; cacheTime approximates previous custom cache windows per query via staleTime options
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx (not found, forbidden...) won't change on retry; retrying just
      // keeps a spinner up for several seconds before the error shows.
      retry: (failureCount, error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined;
        if (status !== undefined && status >= 400 && status < 500) return false;
        return failureCount < 3;
      },
    },
  },
});

// After a deploy, an open tab can request page chunks that no longer exist.
// Reload once to pick up the new build instead of showing an error.
window.addEventListener("vite:preloadError", (event) => {
  const key = "weeklypulls:reloaded-for-new-build";
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, "1");
  event.preventDefault();
  window.location.reload();
});
window.addEventListener("load", () => {
  // Clear the guard once a page has loaded cleanly.
  setTimeout(() => sessionStorage.removeItem("weeklypulls:reloaded-for-new-build"), 10000);
});

const store = createStore();
const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(
    <Sentry.ErrorBoundary
      fallback={
        <Result
          status="error"
          title="Something went wrong"
          subTitle="The error has been reported. Reload the page to try again."
        />
      }
    >
      <StoreContext.Provider value={store}>
        <QueryClientProvider client={queryClient}>
          {/* antd's App provides themed message/notification hooks (App.useApp). */}
          <AntApp>
            <Router>
              <App />
            </Router>
          </AntApp>
          {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
        </QueryClientProvider>
      </StoreContext.Provider>
    </Sentry.ErrorBoundary>
  );
}
