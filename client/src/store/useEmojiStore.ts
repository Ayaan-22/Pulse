import { create } from "zustand";
import { persist } from "zustand/middleware";

const MAX_RECENT = 12;

interface EmojiState {
  recent: string[];
  addRecent: (emoji: string) => void;
}

export const useEmojiStore = create<EmojiState>()(
  persist(
    (set) => ({
      recent: [],
      addRecent: (emoji) =>
        set((s) => {
          const next = [emoji, ...s.recent.filter((e) => e !== emoji)].slice(
            0,
            MAX_RECENT
          );
          return { recent: next };
        }),
    }),
    { name: "emoji-storage" }
  )
);
