
import { ProjectManager } from "@nm-nexus/core";

import { TauriProjectStore } from "./tauriProjectStore.js";

export const projectManager = new ProjectManager(
  new TauriProjectStore(),
);
