import { create } from "zustand";

interface DownloadStore {
  requestedIds: Set<string>;
  markAsRequested: (id: string) => void;
  isRequested: (id: string) => boolean;
}

const useDownloadStore = create<DownloadStore>((set, get) => ({
  requestedIds: new Set<string>(),
  markAsRequested: (id: string) => {
    set((state) => {
      const newSet = new Set(state.requestedIds);
      newSet.add(id);
      return { requestedIds: newSet };
    });
  },
  isRequested: (id: string) => {
    return get().requestedIds.has(id);
  },
}));

export default useDownloadStore;
