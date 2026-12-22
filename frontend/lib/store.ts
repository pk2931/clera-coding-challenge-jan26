import { create } from "zustand";
import type { FruitType } from "../../supabase/functions/_shared/generateFruit";

type MatchmakingState = {
  fruitType: FruitType;
  selectedKey: string | null;
  chooseFruit: (fruitType: FruitType) => void;
  selectConversation: (selectedKey: string) => void;
};

export const useMatchmakingStore = create<MatchmakingState>((set) => ({
  fruitType: "apple",
  selectedKey: null,
  chooseFruit: (fruitType) => set({ fruitType }),
  selectConversation: (selectedKey) => set({ selectedKey }),
}));
