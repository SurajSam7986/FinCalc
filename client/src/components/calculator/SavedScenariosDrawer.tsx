import { useState } from "react";
import { useLocation } from "wouter";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useSavedCalculations, type SavedScenario } from "@/hooks/use-saved-calculations";
import { useToast } from "@/hooks/use-toast";
import {
  Bookmark,
  Check,
  CloudUpload,
  ExternalLink,
  GitCompareArrows,
  Pencil,
  Trash2,
  X,
} from "lucide-react";

const ROUTE_MAP: Record<string, string> = {
  emi: "/emi",
  "prepay-vs-sip": "/prepay-vs-sip",
  "rent-vs-buy": "/rent-vs-buy",
  sip: "/sip",
  lumpsum: "/lumpsum",
  swp: "/swp",
  cagr: "/cagr-xirr",
  xirr: "/cagr-xirr",
  fd: "/fd",
  rd: "/rd",
  ppf: "/ppf-ssy",
  ssy: "/ppf-ssy",
  epf: "/epf",
  tax: "/tax",
  retirement: "/retirement",
};

const LABEL_MAP: Record<string, string> = {
  emi: "EMI",
  "prepay-vs-sip": "Prepay vs SIP",
  "rent-vs-buy": "Rent vs Buy",
  sip: "SIP",
  lumpsum: "Lumpsum",
  swp: "SWP",
  cagr: "CAGR",
  xirr: "XIRR",
  fd: "FD",
  rd: "RD",
  ppf: "PPF",
  ssy: "SSY",
  epf: "EPF",
  tax: "Income Tax",
  retirement: "Retirement",
};

function buildScenarioUrl(scenario: SavedScenario): string {
  const base = ROUTE_MAP[scenario.type] ?? "/";
  const params = new URLSearchParams();
  Object.entries(scenario.inputs).forEach(([k, v]) => {
    if (v !== undefined && v !== null) params.set(k, String(v));
  });
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function SavedScenariosDrawer() {
  const { allItems, guestCount, isCloud, renameScenario, deleteScenario, importGuestToCloud } =
    useSavedCalculations();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const selectedItems = allItems.filter((item) => selectedIds.includes(item.id));
  const canCompare =
    selectedItems.length >= 2 &&
    selectedItems.every((i) => i.type === selectedItems[0].type);

  const toggleSelect = (item: SavedScenario) => {
    setSelectedIds((prev) => {
      if (prev.includes(item.id)) return prev.filter((id) => id !== item.id);
      if (prev.length >= 3) {
        toast({ title: "Up to 3 scenarios", description: "Deselect one to compare another." });
        return prev;
      }
      if (prev.length > 0) {
        const first = allItems.find((i) => i.id === prev[0]);
        if (first && first.type !== item.type) {
          toast({
            title: "Select matching calculator types",
            description: `Pick another ${LABEL_MAP[first.type]} scenario to compare side-by-side.`,
          });
          return prev;
        }
      }
      return [...prev, item.id];
    });
  };

  const handleRename = async (id: string) => {
    if (!editName.trim()) return;
    await renameScenario(id, editName.trim());
    setEditingId(null);
    toast({ title: "Scenario renamed" });
  };

  const handleDelete = async (id: string) => {
    await deleteScenario(id);
    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
    toast({ title: "Scenario deleted" });
  };

  const handleImport = async () => {
    await importGuestToCloud();
    toast({
      title: "Browser scenarios synced",
      description: "All saved calculations are now stored in your account.",
    });
  };

  const allSummaryKeys = Array.from(
    new Set(selectedItems.flatMap((i) => Object.keys(i.summary))),
  );

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5" data-testid="button-saved-drawer">
            <Bookmark className="h-4 w-4" />
            <span className="hidden sm:inline">Saved</span>
            {allItems.length > 0 && (
              <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px] tabular-nums">
                {allItems.length}
              </Badge>
            )}
          </Button>
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-md flex flex-col">
          <SheetHeader>
            <SheetTitle>Saved Scenarios</SheetTitle>
            <SheetDescription>
              {isCloud
                ? "Synced with your account. Select 2–3 matching scenarios to compare."
                : "Stored locally in your browser. Select 2–3 matching scenarios to compare."}
            </SheetDescription>
          </SheetHeader>

          {isCloud && guestCount > 0 && (
            <div className="mt-4 rounded-lg border bg-accent/50 p-3 flex items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-medium">{guestCount} browser-saved scenario(s) found</p>
                <p className="text-muted-foreground">Import them into your cloud account.</p>
              </div>
              <Button size="sm" variant="secondary" onClick={handleImport} className="gap-1.5 shrink-0">
                <CloudUpload className="h-3.5 w-3.5" />
                Import
              </Button>
            </div>
          )}

          {selectedIds.length > 0 && (
            <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border bg-muted/50 p-2.5">
              <span className="text-xs font-medium">{selectedIds.length} selected</span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
                <Button
                  size="sm"
                  disabled={!canCompare}
                  onClick={() => setCompareOpen(true)}
                  className="gap-1.5"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  Compare
                </Button>
              </div>
            </div>
          )}

          <div className="mt-4 flex-1 overflow-y-auto space-y-2.5 pr-1">
            {allItems.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                <Bookmark className="h-8 w-8 mx-auto mb-2 opacity-40" />
                No saved scenarios yet. Click <strong>Save</strong> inside any calculator to bookmark an estimate.
              </div>
            ) : (
              allItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-lg border p-3 space-y-2 transition-colors ${
                      isSelected ? "border-primary bg-primary/5" : "bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {editingId === item.id ? (
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="h-7 text-sm"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter") void handleRename(item.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                            />
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => void handleRename(item.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => setEditingId(null)}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm truncate">{item.name}</span>
                            <Badge variant="outline" className="text-[10px]">
                              {LABEL_MAP[item.type] ?? item.type}
                            </Badge>
                          </div>
                        )}
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {new Date(item.updatedAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                          size="icon"
                          variant={isSelected ? "default" : "ghost"}
                          className="h-7 w-7"
                          title="Select to compare"
                          onClick={() => toggleSelect(item)}
                        >
                          <GitCompareArrows className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          title="Rename"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditName(item.name);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          title="Delete"
                          onClick={() => void handleDelete(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {Object.entries(item.summary)
                        .slice(0, 4)
                        .map(([k, v]) => (
                          <div key={k} className="truncate">
                            <span className="text-muted-foreground">{k}: </span>
                            <span className="font-medium tabular-nums">{v}</span>
                          </div>
                        ))}
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full h-7 text-xs gap-1.5"
                      onClick={() => {
                        setOpen(false);
                        navigate(buildScenarioUrl(item));
                      }}
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Scenario
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Side-by-Side {selectedItems[0] ? LABEL_MAP[selectedItems[0].type] : ""} Comparison
            </DialogTitle>
            <DialogDescription>
              Comparing {selectedItems.length} saved scenarios
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2.5 font-medium text-muted-foreground">Metric</th>
                  {selectedItems.map((item) => (
                    <th key={item.id} className="text-right p-2.5 font-semibold">
                      {item.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allSummaryKeys.map((key) => (
                  <tr key={key} className="border-b last:border-b-0">
                    <td className="p-2.5 text-muted-foreground">{key}</td>
                    {selectedItems.map((item) => (
                      <td key={item.id} className="p-2.5 text-right font-medium tabular-nums">
                        {item.summary[key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
