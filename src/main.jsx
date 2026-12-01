// Mounts one page's root component into its HTML file's <div id="root">.
import { createRoot } from "react-dom/client";

export function mount(Page) {
  createRoot(document.getElementById("root")).render(<Page />);
}
