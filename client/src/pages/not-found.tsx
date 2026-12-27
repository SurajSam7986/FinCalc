import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex items-center justify-center py-20 px-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-7 w-7 text-destructive shrink-0" />
            <h1 className="text-2xl font-semibold text-foreground">Page not found</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            The calculator or page you requested doesn&apos;t exist or may have moved.
          </p>
          <Button asChild className="gap-2">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
