import { contextBridge } from "electron";

contextBridge.exposeInMainWorld("ratdv", {
  versions: process.versions
});
