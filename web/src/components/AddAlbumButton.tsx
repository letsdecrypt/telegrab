import { useState, useCallback, useRef } from "react";
import { graphql, ConnectionHandler } from "relay-runtime";
import { useMutation } from "react-relay";
import type { RecordSourceSelectorProxy } from "relay-runtime";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Plus, Loader2, Upload, FileText, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

const urlSchema = z.url({
  message: "Please enter a valid URL",
  protocol: /^https$/,
  hostname: /^telegra\.ph$/,
});

// zod v4: schema 定义在组件外部，避免每次渲染重新创建
const formSchema = z.object({ url: urlSchema });
const formResolver = zodResolver(formSchema);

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

// Parse CSV content and extract URLs from the "url" column
function parseCSV(content: string): string[] {
  const lines = content.trim().split("\n");
  if (lines.length === 0) return [];

  const headers = lines[0]
    .split(",")
    .map((h) => h.trim().replace(/^"|"$/g, ""));
  const urlIndex = headers.indexOf("url");

  if (urlIndex === -1) {
    throw new Error('CSV must have a column named "url"');
  }

  const urls: string[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Simple CSV parsing (handles quoted values)
    const values: string[] = [];
    let current = "";
    let inQuotes = false;

    for (const char of line) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === "," && !inQuotes) {
        values.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current.trim());

    const url = values[urlIndex]?.replace(/^"|"$/g, "");
    if (url) {
      urls.push(url);
    }
  }

  return urls;
}

// Filter valid telegra.ph URLs
function filterValidUrls(urls: string[]): string[] {
  return urls.filter((url) => {
    const result = urlSchema.safeParse(url);
    return result.success;
  });
}

function AddAlbumButton({ className }: AddAlbumButtonProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("single");

  // CSV import state
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [parsedUrls, setParsedUrls] = useState<string[]>([]);
  const [validUrls, setValidUrls] = useState<string[]>([]);
  const [importProgress, setImportProgress] = useState({
    current: 0,
    total: 0,
    completed: 0,
    failed: 0,
  });
  const [isImporting, setIsImporting] = useState(false);
  const [importComplete, setImportComplete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [commitMutation, isLoading] =
    useMutation<AddAlbumButtonMutationType>(AddAlbumMutation);

  // Single URL form
  const form = useForm<{ url: string }>({
    resolver: formResolver,
    defaultValues: {
      url: "",
    },
  });

  const resetState = useCallback(() => {
    form.reset({ url: "" });
    setCsvFile(null);
    setCsvError(null);
    setParsedUrls([]);
    setValidUrls([]);
    setImportProgress({ current: 0, total: 0, completed: 0, failed: 0 });
    setIsImporting(false);
    setImportComplete(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [form]);

  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      setOpen(newOpen);
      if (!newOpen) {
        resetState();
      }
    },
    [resetState],
  );

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setCsvFile(file);
      setCsvError(null);

      try {
        const content = await file.text();
        const urls = parseCSV(content);
        setParsedUrls(urls);

        const valid = filterValidUrls(urls);
        setValidUrls(valid);

        if (valid.length === 0) {
          setCsvError("No valid telegra.ph URLs found in CSV");
        }
      } catch (err) {
        setCsvError(err instanceof Error ? err.message : "Failed to parse CSV");
        setParsedUrls([]);
        setValidUrls([]);
      }
    },
    [],
  );

  const processUrl = useCallback(
    async (url: string): Promise<boolean> => {
      return new Promise((resolve) => {
        commitMutation({
          variables: {
            input: { url },
          },
          updater: (store: RecordSourceSelectorProxy) => {
            const payload = store.getRootField("addAlbum");
            if (!payload) return;

            const newAlbum = payload.getLinkedRecord("album");
            if (!newAlbum) return;

            const root = store.getRoot();
            if (!root) return;

            const connection = ConnectionHandler.getConnection(
              root,
              "GalleryAlbumsFragment_albums",
            );
            if (!connection) return;

            const edge = ConnectionHandler.createEdge(
              store,
              connection,
              newAlbum,
              "AlbumsEdge",
            );
            ConnectionHandler.insertEdgeBefore(connection, edge);
          },
          onCompleted: () => {
            resolve(true);
          },
          onError: () => {
            resolve(false);
          },
        });
      });
    },
    [commitMutation],
  );

  const handleImport = useCallback(async () => {
    if (validUrls.length === 0) return;

    setIsImporting(true);
    setImportProgress({
      current: 0,
      total: validUrls.length,
      completed: 0,
      failed: 0,
    });

    let completed = 0;
    let failed = 0;

    // Process URLs sequentially
    for (let i = 0; i < validUrls.length; i++) {
      setImportProgress((prev) => ({ ...prev, current: i + 1 }));

      const success = await processUrl(validUrls[i]);
      if (success) {
        completed++;
      } else {
        failed++;
      }

      setImportProgress((prev) => ({
        ...prev,
        completed,
        failed,
      }));
    }

    setIsImporting(false);
    setImportComplete(true);
  }, [validUrls, processUrl]);

  const handleSubmit = useCallback(
    (data: { url: string }) => {
      commitMutation({
        variables: {
          input: { url: data.url },
        },
        updater: (store: RecordSourceSelectorProxy) => {
          const payload = store.getRootField("addAlbum");
          if (!payload) return;

          const newAlbum = payload.getLinkedRecord("album");
          if (!newAlbum) return;

          const root = store.getRoot();
          if (!root) return;

          const connection = ConnectionHandler.getConnection(
            root,
            "GalleryAlbumsFragment_albums",
          );
          if (!connection) return;

          const edge = ConnectionHandler.createEdge(
            store,
            connection,
            newAlbum,
            "AlbumsEdge",
          );
          ConnectionHandler.insertEdgeBefore(connection, edge);
        },
        onCompleted: () => {
          form.reset({ url: "" });
          setOpen(false);
        },
        onError: (err) => {
          form.setError("url", {
            message: err.message || "Failed to create album, please try again",
          });
        },
      });
    },
    [form, commitMutation],
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button
        size="icon"
        className={cn(
          "fixed bottom-10 right-6 z-50 rounded-full shadow-lg",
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
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Add Album</DialogTitle>
              <TabsList className="grid w-fit grid-cols-2">
                <TabsTrigger value="single">Single</TabsTrigger>
                <TabsTrigger value="csv">CSV</TabsTrigger>
              </TabsList>
            </div>
            <DialogDescription>
              {activeTab === "single"
                ? "Enter a webpage URL and the system will automatically parse and create an album."
                : "Import multiple albums from a CSV file with a 'url' column."}
            </DialogDescription>
          </DialogHeader>

          <TabsContent value="single" className="mt-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)}>
                <div className="grid gap-4 py-4">
                  <FormField
                    control={form.control}
                    name="url"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Webpage URL</FormLabel>
                        <FormControl>
                          <Input
                            type="url"
                            placeholder="https://telegra.ph/example-article"
                            disabled={isLoading}
                            autoFocus
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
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
                  <Button
                    type="submit"
                    disabled={isLoading || !form.getValues("url")?.trim()}
                  >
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
            </Form>
          </TabsContent>

          <TabsContent value="csv" className="mt-4">
            <div className="grid gap-4 py-4">
              {!isImporting && !importComplete && (
                <>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">CSV File</label>
                    <div className="flex items-center gap-2">
                      <Input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv"
                        onChange={handleFileSelect}
                        className="hidden"
                        id="csv-upload"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="mr-2 h-4 w-4" />
                        {csvFile ? csvFile.name : "Select CSV File"}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      CSV must have a column named &quot;url&quot;
                    </p>
                  </div>

                  {parsedUrls.length > 0 && (
                    <div className="rounded-lg border p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          Parsed {parsedUrls.length} URLs
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        <span className="text-sm">
                          {validUrls.length} valid telegra.ph URLs
                        </span>
                      </div>
                    </div>
                  )}

                  {csvError && (
                    <p className="text-sm text-destructive">{csvError}</p>
                  )}
                </>
              )}

              {isImporting && (
                <div className="space-y-4 py-4">
                  <div className="flex items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                  <div className="text-center space-y-2">
                    <p className="font-medium">
                      Processing {importProgress.current} of{" "}
                      {importProgress.total}
                    </p>
                    <div className="flex justify-center gap-4 text-sm text-muted-foreground">
                      <span className="text-green-600 dark:text-green-400">
                        ✓ {importProgress.completed} completed
                      </span>
                      <span className="text-destructive">
                        ✗ {importProgress.failed} failed
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{
                        width: `${(importProgress.current / importProgress.total) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {importComplete && (
                <div className="space-y-4 py-4 text-center">
                  <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
                  <div>
                    <p className="font-medium">Import Complete!</p>
                    <p className="text-sm text-muted-foreground">
                      {importProgress.completed} albums created successfully
                      {importProgress.failed > 0 &&
                        `, ${importProgress.failed} failed`}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="flex-row justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isImporting}
              >
                {importComplete ? "Close" : "Cancel"}
              </Button>
              {!importComplete && (
                <Button
                  type="button"
                  onClick={handleImport}
                  disabled={validUrls.length === 0 || isImporting}
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    `Import ${validUrls.length > 0 ? `(${validUrls.length})` : ""}`
                  )}
                </Button>
              )}
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export default AddAlbumButton;
