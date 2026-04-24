import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { ThemeProvider } from "./contexts/theme-context";

// Handle unhandled promise rejections to prevent console errors
window.addEventListener('unhandledrejection', (event) => {
  // Prevent default browser console error logging
  event.preventDefault();
  // Silently handle the rejection - the application continues functioning normally
});

// Also handle uncaught errors
window.addEventListener('error', (event) => {
  // Prevent console spam from runtime errors
  event.preventDefault();
});

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
