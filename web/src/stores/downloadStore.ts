import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

interface DownloadStore {
  requestedIds: Set<string>;
  markAsRequested: (id: string) => void;
  isRequested: (id: string) => boolean;
}

const useDownloadStore = create<DownloadStore>()(
  devtools(
    immer((set, get) => ({
      requestedIds: new Set<string>(),
      markAsRequested: (id: string) => {
        set(
          (state) => {
            state.requestedIds.add(id);
          },
          false,
          { type: "markAsRequested", id },
        );
      },
      isRequested: (id: string) => {
        return get().requestedIds.has(id);
      },
    })),
    { name: "DownloadStore" },
  ),
);

export default useDownloadStore;
