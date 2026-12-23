import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardSkeleton, PageSkeleton } from "@/components/shared/PageSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";

/** Shown while a screen's data loads from the API. */
export function LoadingState({ variant = "page" }: { variant?: "page" | "dashboard" }) {
  return variant === "dashboard" ? <DashboardSkeleton filters={false} /> : <PageSkeleton />;
}

/** Shown when a load fails. It says what happened and offers a retry. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={AlertTriangle}
      title="Could not load this page"
      body={message}
      action={onRetry ? <Button variant="outline" onClick={onRetry}>Try again</Button> : undefined}
      className="py-24"
    />
  );
}
