"use client";
import { navigateTo, RouteLink } from "@/context/Router";


import * as React from "react";
import { Inbox, Mail, Phone, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { IntakeItem } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field, FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pagination, usePaged } from "@/components/shared/Pagination";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { LineTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useLookups } from "@/lib/lookups";
import { DEMO_TODAY, fmtStamp } from "@/lib/dates";

const TAGS: IntakeItem["tag"][] = ["referral", "insurance", "records", "other"];
const TAG_TONE = { referral: "blue", insurance: "violet", records: "teal", other: "neutral" } as const;
const STATUS = {
  new: { label: "New", tone: "blue" },
  in_review: { label: "In review", tone: "amber" },
  needs_information: { label: "Pending", tone: "amber" },
  converted: { label: "Order placed", tone: "emerald" },
  deleted: { label: "Deleted", tone: "neutral" },
} as const;

export function Faxes() {
  const data = useData();
  const L = useLookups();
  const [view, setView] = React.useState<"inbox" | "processed">("inbox");
  const [q, setQ] = React.useState("");
  const [caller, setCaller] = React.useState("all");
  const [received, setReceived] = React.useState("all");
  const [assign, setAssign] = React.useState<IntakeItem | null>(null);
  const [del, setDel] = React.useState<IntakeItem | null>(null);

  const items = data.intake.filter((i) => i.status !== "deleted" && (view === "inbox" ? ["new", "in_review"].includes(i.status) : ["converted", "needs_information"].includes(i.status)));
  const callers = Array.from(new Set(items.map((i) => i.from)));
  const rows = items
    .filter(
      (i) =>
        (!q || i.tag.includes(q.toLowerCase()) || i.subject.toLowerCase().includes(q.toLowerCase())) &&
        (caller === "all" || i.from === caller) &&
        (received === "all" || (received === "today" ? i.receivedAt.startsWith(DEMO_TODAY) : !i.receivedAt.startsWith(DEMO_TODAY))),
    )
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const paged = usePaged(rows, 10);

  return (
    <div>
      <PageHeader
        title="Faxes"
        tabs={
          <LineTabs
            value={view}
            onChange={setView}
            tabs={[
              { value: "inbox", label: `Inbox (${data.intake.filter((i) => ["new", "in_review"].includes(i.status)).length})` },
              { value: "processed", label: "Processed" },
            ]}
          />
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search Tag" className="w-56" />
          <FilterSelect label="Caller ID" value={caller} onChange={setCaller} options={[{ value: "all", label: "All" }, ...callers.map((c) => ({ value: c, label: c }))]} />
          <FilterSelect
            label="Received Date"
            value={received}
            onChange={setReceived}
            options={[
              { value: "all", label: "All" },
              { value: "today", label: "Today" },
              { value: "earlier", label: "Earlier" },
            ]}
          />
          <p className="ml-auto text-[12px] text-subtle">Faxes and referral emails land here. Place an order to book directly.</p>
        </div>
        <section className="rounded-card border border-line-soft bg-surface shadow-card">
          {rows.length === 0 ? (
            <EmptyState icon={Inbox} title={view === "inbox" ? "Inbox is clear" : "Nothing processed yet"} body={view === "inbox" ? "New faxes and referral emails will appear here." : undefined} />
          ) : (
            <>
              <Table>
                <THead>
                  <TR>
                    <TH>Tag</TH>
                    <TH>Caller ID</TH>
                    <TH>Subject</TH>
                    <TH>Received Date</TH>
                    <TH>Status</TH>
                    <TH className="text-center">Assign Caller ID</TH>
                    <TH className="text-center">Place Order</TH>
                    <TH className="text-center">Delete</TH>
                  </TR>
                </THead>
                <TBody>
                  {paged.slice.map((i) => {
                    const practice = i.matchedPracticeId ? L.practice(i.matchedPracticeId) : undefined;
                    return (
                      <TR key={i.id} className="hover:bg-surface-2">
                        <TD>
                          <Select value={i.tag} onValueChange={(v) => data.updateIntake(i.id, { tag: v as IntakeItem["tag"] })} disabled={view !== "inbox"}>
                            <SelectTrigger className="h-7 w-28 border-0 bg-transparent px-0 shadow-none focus:ring-0" aria-label={`Tag for ${i.id}`}>
                              <Pill tone={TAG_TONE[i.tag]} dot={false} className="capitalize">
                                {i.tag}
                              </Pill>
                            </SelectTrigger>
                            <SelectContent>
                              {TAGS.map((t) => (
                                <SelectItem key={t} value={t} className="capitalize">
                                  {t}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TD>
                        <TD>
                          <span className="flex items-center gap-1.5">
                            {i.channel === "fax" ? <Printer className="size-3.5 text-subtle" /> : <Mail className="size-3.5 text-subtle" />}
                            <span className="num">{i.from}</span>
                          </span>
                          <span className={practice ? "text-[11.5px] text-primary" : "text-[11.5px] text-accent"}>{practice?.name ?? "Unknown caller"}</span>
                        </TD>
                        <TD className="max-w-64 truncate">
                          {i.subject}
                          <span className="block text-[11.5px] text-subtle">{i.pages} page(s)</span>
                        </TD>
                        <TD className="num">{fmtStamp(i.receivedAt)}</TD>
                        <TD>
                          <Pill tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Pill>
                          {i.orderId && (
                            <RouteLink to={`order-${i.orderId}`} className="ml-2 text-[12px] text-primary hover:underline">
                              {i.orderId}
                            </RouteLink>
                          )}
                        </TD>
                        <TD className="text-center">
                          <Tooltip content="Assign caller ID to a practice">
                            <Button size="icon-sm" variant="ghost" aria-label="Assign caller ID" disabled={view !== "inbox"} onClick={() => setAssign(i)}>
                              <Phone className="!size-3.5 text-primary" />
                            </Button>
                          </Tooltip>
                        </TD>
                        <TD className="text-center">
                          <Tooltip content={practice ? "Place order from this referral" : "Assign the caller ID first"}>
                            <span>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Place order"
                                disabled={view !== "inbox" || !practice}
                                onClick={() => {
                                  data.updateIntake(i.id, { status: "in_review" });
                                  navigateTo(`fax-order-${i.id}`);
                                }}
                              >
                                <Plus className="!size-4 text-primary" />
                              </Button>
                            </span>
                          </Tooltip>
                        </TD>
                        <TD className="text-center">
                          <Button size="icon-sm" variant="ghost" aria-label="Delete" disabled={view !== "inbox"} onClick={() => setDel(i)}>
                            <Trash2 className="!size-3.5 text-accent" />
                          </Button>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
              <Pagination {...paged} />
            </>
          )}
        </section>
      </PageBody>
      {assign && <AssignDialog item={assign} onClose={() => setAssign(null)} />}
      <Dialog open={!!del} onOpenChange={(v) => !v && setDel(null)}>
        <DialogContent
          title="Delete this item?"
          description="It is removed from the inbox. The audit trail keeps a record."
          footer={
            <>
              <Button variant="outline" onClick={() => setDel(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (del) data.updateIntake(del.id, { status: "deleted" });
                  toast.success("Deleted", { description: del?.subject });
                  setDel(null);
                }}
              >
                Delete
              </Button>
            </>
          }
        >
          <p className="text-[12.5px]">{del?.subject}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AssignDialog({ item, onClose }: { item: IntakeItem; onClose: () => void }) {
  const data = useData();
  const [practice, setPractice] = React.useState(item.matchedPracticeId ?? "");
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        title="Assign Caller ID"
        description={`Future ${item.channel === "fax" ? "faxes" : "emails"} from ${item.from} will be matched automatically.`}
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!practice}
              onClick={() => {
                data.updateIntake(item.id, { matchedPracticeId: practice });
                toast.success("Caller ID assigned", { description: data.practices.find((p) => p.id === practice)?.name });
                onClose();
              }}
            >
              Assign
            </Button>
          </>
        }
      >
        <Field label="Practice">
          <Select value={practice} onValueChange={setPractice}>
            <SelectTrigger>
              <SelectValue placeholder="Select practice" />
            </SelectTrigger>
            <SelectContent>
              {data.practices
                .filter((p) => p.status === "active")
                .map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </Field>
      </DialogContent>
    </Dialog>
  );
}
