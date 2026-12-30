import {
  KnowledgeIndexer,
  KnowledgeManager,
} from "@nm-nexus/core";

import { TauriKnowledgeStore } from "./TauriKnowledgeStore";

const knowledgeStore = new TauriKnowledgeStore();

export const knowledgeManager = new KnowledgeManager(knowledgeStore);

export const knowledgeIndexer = new KnowledgeIndexer(knowledgeManager);