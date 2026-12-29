import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { cache as queryClient } from "./utils/api";
import { QueryClientProvider } from "@tanstack/react-query";

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement,
);

root.render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
);
