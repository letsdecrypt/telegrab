import { useState, useCallback, useRef } from "react";
import { graphql, ConnectionHandler } from "relay-runtime";
import { useMutation } from "react-relay";
import type { RecordSourceSelectorProxy } from "relay-runtime";
import { z } from "zod";
import type { AddAlbumButtonMutation as AddAlbumButtonMutationType } from "./__generated__/AddAlbumButtonMutation.graphql.ts";
import { Button, Input, Modal, Progress, Tabs } from "@animal-island/react";
import { Plus, Loader2, Upload, FileText, CheckCircle2 } from "@/lib/icons";
import { cn } from "@/lib/utils";

const urlSchema = z.url({
  message: "Please enter a valid URL",
  protocol: /^https$/,
  hostname: /^telegra\.ph$/,
});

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
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);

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

  const resetState = useCallback(() => {
    setUrl("");
    setUrlError(null);
    setActiveTab("single");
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
  }, []);

  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      if (isLoading || isImporting) return;
      setOpen(newOpen);
      if (!newOpen) {
        resetState();
      }
    },
    [resetState, isLoading, isImporting],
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
    async (targetUrl: string): Promise<boolean> => {
      return new Promise((resolve) => {
        commitMutation({
          variables: {
            input: { url: targetUrl },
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
    (e: React.FormEvent) => {
      e.preventDefault();
      const result = urlSchema.safeParse(url);
      if (!result.success) {
        setUrlError(result.error.issues[0]?.message ?? "Please enter a valid URL");
        return;
      }
      setUrlError(null);

      commitMutation({
        variables: {
          input: { url: result.data },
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
          setUrl("");
          setOpen(false);
        },
        onError: (err) => {
          setUrlError(
            err.message || "Failed to create album, please try again",
          );
        },
      });
    },
    [url, commitMutation],
  );

  const singleContent = (
    <form onSubmit={handleSubmit}>
      <div className="grid gap-4 py-4">
        <div className="grid gap-2">
          <label htmlFor="album-url" className="text-sm font-medium">
            Webpage URL
          </label>
          <Input
            id="album-url"
            type="url"
            placeholder="https://telegra.ph/example-article"
            disabled={isLoading}
            autoFocus
            value={url}
            status={urlError ? "error" : undefined}
            onChange={(e) => {
              setUrl(e.target.value);
              if (urlError) setUrlError(null);
            }}
          />
          {urlError && (
            <p className="text-sm" style={{ color: "var(--animal-error-color)" }}>
              {urlError}
            </p>
          )}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="default"
          htmlType="button"
          onClick={() => handleOpenChange(false)}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button
          type="primary"
          htmlType="submit"
          loading={isLoading}
          disabled={isLoading || !url.trim()}
          icon={isLoading ? <Loader2 className="animate-spin" /> : undefined}
        >
          {isLoading ? "Creating..." : "Create"}
        </Button>
      </div>
    </form>
  );

  const csvContent = (
    <div className="grid gap-4 py-4">
      {!isImporting && !importComplete && (
        <>
          <div className="grid gap-2">
            <label className="text-sm font-medium" htmlFor="csv-upload">
              CSV File
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
                id="csv-upload"
              />
              <Button
                type="default"
                block
                icon={<Upload />}
                onClick={() => fileInputRef.current?.click()}
              >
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
            <p className="text-sm" style={{ color: "var(--animal-error-color)" }}>
              {csvError}
            </p>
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
              Processing {importProgress.current} of {importProgress.total}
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
          <Progress
            percent={
              importProgress.total > 0
                ? (importProgress.current / importProgress.total) * 100
                : 0
            }
            size="small"
            showInfo
            ariaLabel="CSV import progress"
          />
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

      <div className="flex justify-end gap-2">
        <Button
          type="default"
          htmlType="button"
          onClick={() => handleOpenChange(false)}
          disabled={isImporting}
        >
          {importComplete ? "Close" : "Cancel"}
        </Button>
        {!importComplete && (
          <Button
            type="primary"
            htmlType="button"
            onClick={handleImport}
            loading={isImporting}
            disabled={validUrls.length === 0 || isImporting}
            icon={isImporting ? <Loader2 className="animate-spin" /> : undefined}
          >
            {isImporting
              ? "Importing..."
              : `Import ${validUrls.length > 0 ? `(${validUrls.length})` : ""}`}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Button
        type="primary"
        size="large"
        className={cn(
          "fixed bottom-10 right-6 z-50 rounded-full shadow-lg",
          className,
        )}
        aria-label="Add Album"
        icon={
          <Plus
            className={cn(
              "transition-transform duration-300 ease-in-out",
              open && "rotate-45",
            )}
          />
        }
        onClick={() => setOpen(true)}
      />
      <Modal
        open={open}
        onClose={() => handleOpenChange(false)}
        title="Add Album"
        width={520}
        typewriter={false}
        maskClosable={!isLoading && !isImporting}
        footer={null}
      >
        <p className="text-sm text-muted-foreground">
          {activeTab === "single"
            ? "Enter a webpage URL and the system will automatically parse and create an album."
            : "Import multiple albums from a CSV file with a 'url' column."}
        </p>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          className="mt-3"
          ariaLabel="Add album mode"
          items={[
            { key: "single", label: "Single", children: singleContent },
            { key: "csv", label: "CSV", children: csvContent },
          ]}
        />
      </Modal>
    </>
  );
}

export default AddAlbumButton;
