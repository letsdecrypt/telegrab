import { useState, useCallback } from "react";
import { graphql, ConnectionHandler } from "relay-runtime";
import { useMutation } from "react-relay";
import type { RecordSourceSelectorProxy } from "relay-runtime";
import { z } from "zod";
import type { AddAlbumButtonMutation as AddAlbumButtonMutationType } from "./__generated__/AddAlbumButtonMutation.graphql.ts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const urlSchema = z
  .string()
  .min(1, "Please enter a URL")
  .url("Please enter a valid URL")
  .refine((val) => val.startsWith("https://"), {
    message: "URL must use HTTPS protocol",
  })
  .refine(
    (val) => {
      try {
        return new URL(val).hostname === "telegra.ph";
      } catch {
        return false;
      }
    },
    {
      message: "URL must be from telegra.ph domain",
    },
  );

const AddAlbumMutation = graphql`
  mutation AddAlbumButtonMutation($input: CreateAlbumInput!) {
    addAlbum(input: $input) {
      album {
        id
        url
        title
        status
      }
    }
  }
`;

interface AddAlbumButtonProps {
  className?: string;
}

function AddAlbumButton({ className }: AddAlbumButtonProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [commitMutation, isLoading] =
    useMutation<AddAlbumButtonMutationType>(AddAlbumMutation);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);

      const result = urlSchema.safeParse(url);
      if (!result.success) {
        setError(result.error.issues[0].message);
        return;
      }

      commitMutation({
        variables: {
          input: { url: result.data },
        },
        updater: (store: RecordSourceSelectorProxy) => {
          // Get the new album record from the mutation response
          const payload = store.getRootField("addAlbum");
          if (!payload) return;

          const newAlbum = payload.getLinkedRecord("album");
          if (!newAlbum) return;

          // Get the root record and the albums connection
          const root = store.getRoot();
          if (!root) return;

          const connection = ConnectionHandler.getConnection(
            root,
            "GalleryAlbumsFragment_albums",
          );
          if (!connection) return;

          // Create a new edge for the album and insert it at the beginning
          const edge = ConnectionHandler.createEdge(
            store,
            connection,
            newAlbum,
            "AlbumsEdge",
          );
          ConnectionHandler.insertEdgeBefore(connection, edge);
        },
        onCompleted: () => {
          setUrl("");
          setOpen(false);
        },
        onError: (err) => {
          setError(err.message || "Failed to create album, please try again");
        },
      });
    },
    [url, commitMutation],
  );

  const handleOpenChange = useCallback((newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      setUrl("");
      setError(null);
    }
  }, []);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button
        size="icon-sm"
        className={cn(
          "fixed bottom-12 right-6 z-50 rounded-full shadow-lg",
          className,
        )}
        aria-label="Add Album"
        onClick={() => setOpen(true)}
      >
        <Plus
          className={cn(
            "h-6 w-6 transition-transform duration-300 ease-in-out",
            open && "rotate-45",
          )}
        />
      </Button>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add Album</DialogTitle>
            <DialogDescription>
              Enter a webpage URL and the system will automatically parse and
              create an album.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <label htmlFor="url" className="text-sm font-medium">
                Webpage URL
              </label>
              <Input
                id="url"
                type="url"
                placeholder="https://telegra.ph/example-article"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={isLoading}
                autoFocus
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          </div>
          <DialogFooter className="flex-row justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !url.trim()}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default AddAlbumButton;
