import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

interface DownloadStore {
  requestedIds: string[];
  markAsRequested: (id: string) => void;
  isRequested: (id: string) => boolean;
}

const useDownloadStore = create<DownloadStore>()(
  devtools(
    immer((set, get) => ({
      requestedIds: [] as string[],
      markAsRequested: (id: string) => {
        set(
          (state) => {
            if (!state.requestedIds.includes(id)) {
              state.requestedIds.push(id);
            }
          },
          false,
          { type: "markAsRequested", id },
        );
      },
      isRequested: (id: string) => {
        return get().requestedIds.includes(id);
      },
    })),
    { name: "DownloadStore" },
  ),
);

export default useDownloadStore;
