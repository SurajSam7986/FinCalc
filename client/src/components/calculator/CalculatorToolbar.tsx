import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { BookmarkPlus, Download, Printer, RotateCcw, Share2 } from "lucide-react";

interface CalculatorToolbarProps {
  calculatorLabel: string;
  onReset: () => void;
  onSave: (name: string) => Promise<void>;
  onExportCsv?: () => void;
  isCloud?: boolean;
}

export function CalculatorToolbar({
  calculatorLabel,
  onReset,
  onSave,
  onExportCsv,
  isCloud,
}: CalculatorToolbarProps) {
  const { toast } = useToast();
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Shareable link copied",
        description: "Anyone opening this URL will see these exact inputs.",
      });
    } catch {
      toast({
        title: "Copy the URL from your address bar",
        description: "Your current inputs are saved in the page link.",
      });
    }
  };

  const handleReset = () => {
    onReset();
    toast({
      title: "Inputs reset",
      description: `${calculatorLabel} restored to default values.`,
    });
  };

  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await onSave(trimmed);
      toast({
        title: "Scenario saved",
        description: isCloud
          ? `"${trimmed}" synced to your account.`
          : `"${trimmed}" saved in this browser.`,
      });
      setName("");
      setSaveOpen(false);
    } catch (err) {
      toast({
        title: "Could not save scenario",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 shrink-0 print:hidden">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setName(`${calculatorLabel} — ${new Date().toLocaleDateString("en-IN")}`);
            setSaveOpen(true);
          }}
          className="gap-1.5 px-2.5 shrink-0"
          data-testid="button-save-scenario"
        >
          <BookmarkPlus className="h-4 w-4" />
          Save
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleShare}
          className="gap-1.5 px-2.5 shrink-0"
          data-testid="button-share"
        >
          <Share2 className="h-4 w-4" />
          Share
        </Button>
        {onExportCsv && (
          <Button
            variant="outline"
            size="sm"
            onClick={onExportCsv}
            className="gap-1.5 px-2.5 shrink-0"
            data-testid="button-export-csv"
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="gap-1.5 px-2.5 shrink-0"
          data-testid="button-print"
        >
          <Printer className="h-4 w-4" />
          Print
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleReset}
          className="gap-1.5 px-2.5 shrink-0"
          data-testid="button-reset"
        >
          <RotateCcw className="h-4 w-4" />
          Reset
        </Button>
      </div>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleConfirmSave}>
            <DialogHeader>
              <DialogTitle>Save Scenario</DialogTitle>
              <DialogDescription>
                {isCloud
                  ? "This scenario will be saved securely to your account."
                  : "Saved locally in this browser. Sign in anytime to sync across devices."}
              </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-2">
              <Label htmlFor="scenario-name">Scenario name</Label>
              <Input
                id="scenario-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., HDFC Home Loan ₹50L"
                maxLength={80}
                autoFocus
                data-testid="input-scenario-name"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSaveOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!name.trim() || saving} data-testid="button-confirm-save">
                {saving ? "Saving..." : "Save Scenario"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
