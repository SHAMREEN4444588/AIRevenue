import { create } from "zustand";
import type { SessionUser } from "../lib/types";
import { uid } from "../lib/utils";

export type ToastTone = "ok" | "warn" | "bad" | "info" | "ai";

export interface Toast {
  id: string;
  tone: ToastTone;
  title: string;
  body?: string;
}

interface AppState {
  user: SessionUser | null;
  bootstrapped: boolean;
  paletteOpen: boolean;
  demoOpen: boolean;
  sidebarOpen: boolean;
  runSignal: number; // bumped when an agent run finishes app-wide
  toasts: Toast[];
  setUser: (u: SessionUser | null) => void;
  setBootstrapped: (b: boolean) => void;
  setPaletteOpen: (v: boolean) => void;
  setDemoOpen: (v: boolean) => void;
  setSidebarOpen: (v: boolean) => void;
  bumpRun: () => void;
  toast: (tone: ToastTone, title: string, body?: string) => void;
  dismissToast: (id: string) => void;
}

export const useApp = create<AppState>((set, get) => ({
  user: null,
  bootstrapped: false,
  paletteOpen: false,
  demoOpen: false,
  sidebarOpen: false,
  runSignal: 0,
  toasts: [],
  setUser: (user) => set({ user }),
  setBootstrapped: (bootstrapped) => set({ bootstrapped }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setDemoOpen: (demoOpen) => set({ demoOpen }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  bumpRun: () => set((s) => ({ runSignal: s.runSignal + 1 })),
  toast: (tone, title, body) => {
    const id = uid("t");
    set({ toasts: [...get().toasts.slice(-3), { id, tone, title, body }] });
    setTimeout(() => get().dismissToast(id), 5200);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
