"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Bell, BellOff, CheckCheck, CheckCircle2, ListChecks, X } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LineTabs } from "@/components/ui/tabs";
import { fmtDate, timeAgo } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Right-hand drawer (Tasks, Notifications). */
function SidePanel({ open, onOpenChange, title, children, right }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/25 data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out" />
        <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[400px] flex-col border-l border-hairline bg-surface shadow-2xl outline-none data-[state=open]:animate-drawer-in data-[state=closed]:animate-drawer-out">
          <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
            <DialogPrimitive.Title className="text-[15px] font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            <div className="ml-auto">{right}</div>
            <DialogPrimitive.Close className="grid size-7 place-items-center rounded border border-hairline text-subtle hover:bg-slate-50" aria-label="Close">
              <X className="size-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function TasksPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { role } = useAuth();
  const data = useData();
  const [tab, setTab] = React.useState<"todo" | "done">("todo");
  const mine = data.tasks.filter((t) => t.audience.includes(role));
  const list = mine.filter((t) => (tab === "todo" ? !t.done : t.done));
  const routeFor = (orderId?: string) => (!orderId ? "dashboard" : role === "doctor" ? `diagnosis-${orderId}` : role === "technician" ? `test-${orderId}` : `order-${orderId}`);
  const actionLabel = role === "technician" ? "Submit" : "Review";

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title="Tasks"
      right={
        <LineTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "todo", label: `To-do (${mine.filter((t) => !t.done).length})` },
            { value: "done", label: "Done" },
          ]}
        />
      }
    >
      {list.length === 0 && (
        <EmptyState compact tone={tab === "todo" ? "success" : "neutral"} icon={tab === "todo" ? CheckCircle2 : ListChecks} title={tab === "todo" ? "You're all done" : "Nothing completed yet"} body={tab === "todo" ? "No open tasks. New ones will show up here." : "Tasks you finish will be listed here."} />
      )}
      <ul className="divide-y divide-hairline">
        {list.map((t) => (
          <li key={t.id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[12.5px] font-semibold text-ink">{t.title}</p>
              <Badge tone={t.done ? "emerald" : "neutral"} dot>
                {t.done ? "Done" : "To-do"}
              </Badge>
            </div>
            <p className="mt-0.5 text-[11.5px] text-subtle">Due day: {fmtDate(t.due, true)}</p>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex gap-2">
                {!t.done && (
                  <Button
                    size="sm"
                    variant="outline-primary"
                    onClick={() => {
                      onOpenChange(false);
                      navigateTo(routeFor(t.orderId));
                    }}
                  >
                    {actionLabel}
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => data.toggleTask(t.id)}>
                  {t.done ? "Reopen" : "Mark done"}
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </SidePanel>
  );
}

export function NotificationsPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { role } = useAuth();
  const data = useData();
  const [tab, setTab] = React.useState<"unread" | "read">("unread");
  const mine = data.notifications.filter((n) => n.audience.includes(role));
  const list = mine.filter((n) => (tab === "unread" ? !n.read : n.read));
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title="Notifications"
      right={
        <LineTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "unread", label: `Unread (${mine.filter((n) => !n.read).length})` },
            { value: "read", label: "Read" },
          ]}
        />
      }
    >
      {tab === "unread" && list.length > 0 && (
        <div className="flex justify-end border-b border-hairline px-4 py-2">
          <button type="button" onClick={() => data.markAllNotificationsRead(role)} className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline">
            <CheckCheck className="size-3.5" /> Mark all as read
          </button>
        </div>
      )}
      {list.length === 0 && (
        <EmptyState compact tone={tab === "unread" ? "success" : "neutral"} icon={tab === "unread" ? BellOff : Bell} title={tab === "unread" ? "You're all caught up" : "No read notifications"} body={tab === "unread" ? "New notifications will appear here." : "Notifications you have read are kept here."} />
      )}
      <ul className="divide-y divide-hairline">
        {list.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => {
                data.markNotificationRead(n.id);
                onOpenChange(false);
                if (n.route) navigateTo(n.route);
              }}
              className={cn("block w-full px-4 py-3 text-left hover:bg-slate-50", !n.read && "bg-primary-soft/40")}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12.5px] font-semibold text-ink">{n.title}</p>
                <span className="shrink-0 text-[11px] text-subtle">{timeAgo(n.at)}</span>
              </div>
              <p className="mt-0.5 text-[12px] text-muted">{n.body}</p>
            </button>
          </li>
        ))}
      </ul>
    </SidePanel>
  );
}
