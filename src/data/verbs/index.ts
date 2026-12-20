import type { ComboStory, MindmapDeck } from '../../types/kkkkk.ts';

export interface SeedVerbPack {
  deck: MindmapDeck;
  comboTemplates: Omit<ComboStory, 'createdAt'>[];
}

export const SEED_VERB_PACKS: SeedVerbPack[] = [];
