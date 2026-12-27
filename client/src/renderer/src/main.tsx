import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import Canva from "./components/canva/main";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <>
    <Canva />
    <Toaster theme="dark" position="bottom-right" />
  </>
);
