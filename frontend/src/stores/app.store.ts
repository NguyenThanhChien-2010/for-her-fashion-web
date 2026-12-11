import { create } from "zustand";

type AppState = {
  isInitialized: boolean;
  setInitialized: (value: boolean) => void;
};

export const useAppStore = create<AppState>((set) => ({
  isInitialized: false,
  setInitialized: (isInitialized) => set({ isInitialized }),
}));
