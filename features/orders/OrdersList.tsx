"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-dialog";
import { ClipboardList, Download, FileText, Filter, Mail, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import type { Order, OrderDocument } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { useRouter } from "@/context/Router";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field, FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pagination, usePaged } from "@/components/shared/Pagination";
import { OrderStatusPill } from "@/components/shared/StatusPill";
import { MaskedField } from "@/components/shared/MaskedField";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { DocPreviewDialog, DOC_LABEL } from "./Documents";
import { diagoneLocations } from "@/mockData";
import { useLookups } from "@/lib/lookups";
import { isReportOverdue, scopeOrders, statusDisplay } from "@/lib/selectors";
import { windowById } from "@/lib/scheduling";
import { fmtTime, fmtUS } from "@/lib/dates";
import { cn } from "@/lib/utils";

interface Ranges {
  scheduleFrom: string;
  scheduleTo: string;
  verifiedFrom: string;
  verifiedTo: string;
  completedFrom: string;
  completedTo: string;
  resultsFrom: string;
  resultsTo: string;
}
const NO_RANGES: Ranges = { scheduleFrom: "", scheduleTo: "", verifiedFrom: "", verifiedTo: "", completedFrom: "", completedTo: "", resultsFrom: "", resultsTo: "" };
const inRange = (v: string | undefined, from: string, to: string) => (!from && !to) || (!!v && (!from || v >= from) && (!to || v <= to));

export function OrdersList() {
  const { role, def, can } = useAuth();
  const data = useData();
  const L = useLookups();
  const { navigate } = useRouter();
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [location, setLocation] = React.useState("all");
  const [ranges, setRanges] = React.useState<Ranges>(NO_RANGES);
  const [preview, setPreview] = React.useState<{ order: Order; doc: OrderDocument } | null>(null);

  const scoped = scopeOrders(data.orders, role, def);
  const withDrafts = role === "clinic" ? scoped : scoped.filter((o) => o.status !== "draft");
  const base = role === "doctor" ? withDrafts.filter((o) => o.results?.submittedAt) : withDrafts;

  const statusOptions = Array.from(new Set(base.map((o) => statusDisplay(o).label)));
  const rows = base
    .filter((o) => {
      const p = L.patientOf(o);
      const hay = `${o.id} ${p?.firstName} ${p?.lastName}`.toLowerCase();
      return (
        (!q || hay.includes(q.toLowerCase())) &&
        (status === "all" || statusDisplay(o).label === status) &&
        (location === "all" || o.diagoneLocationId === location) &&
        inRange(o.appointment?.date, ranges.scheduleFrom, ranges.scheduleTo) &&
        inRange(o.tests.find((t) => t.insurance.verifiedAt)?.insurance.verifiedAt?.slice(0, 10), ranges.verifiedFrom, ranges.verifiedTo) &&
        inRange(o.results?.submittedAt?.slice(0, 10), ranges.completedFrom, ranges.completedTo) &&
        inRange(o.report?.finalizedAt?.slice(0, 10), ranges.resultsFrom, ranges.resultsTo)
      );
    })
    .sort((a, b) => {
      if (role === "doctor") return (isReportOverdue(b) ? 1 : 0) - (isReportOverdue(a) ? 1 : 0) || (a.results?.dueDate ?? "").localeCompare(b.results?.dueDate ?? "");
      return b.id.localeCompare(a.id);
    });
  const paged = usePaged(rows, 10);
  const activeRanges = Object.values(ranges).filter(Boolean).length;

  const open = (o: Order) => {
    if (o.status === "draft") navigate(`new-order-${o.id}`);
    else if (role === "doctor" && o.results?.submittedAt) navigate(`diagnosis-${o.id}`);
    else navigate(`order-${o.id}`);
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        actions={
          can("order:create") && role !== "doctor" ? (
            <Button onClick={() => (window.location.hash = "new-order")}>
              <Plus /> Create patient order
            </Button>
          ) : undefined
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search orders" className="w-60" />
          {(role === "doctor" || role === "operations") && (
            <FilterSelect label="Location" value={location} onChange={setLocation} options={[{ value: "all", label: "All" }, ...diagoneLocations.map((l) => ({ value: l.id, label: l.name.replace("Diagone ", "") }))]} />
          )}
          <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "All" }, ...statusOptions.map((s) => ({ value: s, label: s }))]} />
          {role !== "doctor" && role !== "technician" && <MoreFilter value={ranges} onChange={setRanges} count={activeRanges} />}
          <span className="ml-auto text-[12px] text-subtle">{rows.length} orders</span>
        </div>
        <section className="rounded-md border border-hairline bg-surface">
          {rows.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No orders match" body={base.length ? "Change the search or filters." : "Orders you can see will appear here."} />
          ) : (
            <>
              <Table>
                <THead>
                  <TR>
                    <TH>Order ID</TH>
                    <TH>First name</TH>
                    <TH>Last name</TH>
                    {role === "doctor" ? (
                      <>
                        <TH>Location</TH>
                        <TH>Test performed date</TH>
                        <TH>Due date</TH>
                        <TH>Status</TH>
                        <TH>Report</TH>
                      </>
                    ) : (
                      <>
                        <TH>DOB</TH>
                        {role === "operations" && <TH>Practice</TH>}
                        {role === "technician" && <TH>Tests</TH>}
                        <TH>Appointment date</TH>
                        <TH>Completed date</TH>
                        <TH>Status</TH>
                        {role === "operations" && <TH>Delivery</TH>}
                        <TH className="text-center">Attachments</TH>
                      </>
                    )}
                  </TR>
                </THead>
                <TBody>
                  {paged.slice.map((o) => {
                    const p = L.patientOf(o);
                    const w = o.appointment ? windowById(o.appointment.windowId) : undefined;
                    return (
                      <TR key={o.id} className="cursor-pointer hover:bg-slate-50" onClick={() => open(o)}>
                        <TD className="font-medium text-primary">{o.id}</TD>
                        <TD className="font-medium">{p?.firstName}</TD>
                        <TD className="font-medium">{p?.lastName}</TD>
                        {role === "doctor" ? (
                          <>
                            <TD>{L.location(o.diagoneLocationId)?.name.replace("Diagone ", "")}</TD>
                            <TD className="num">{fmtUS(o.appointment?.date)}</TD>
                            <TD className={cn("num", isReportOverdue(o) && "font-medium text-accent")}>{fmtUS(o.results?.dueDate)}</TD>
                            <TD>
                              <OrderStatusPill order={o} />
                            </TD>
                            <TD onClick={(e) => e.stopPropagation()}>
                              {o.report?.finalizedAt ? (
                                <Button size="sm" variant="ghost" className="text-primary" onClick={() => toast.success("Downloaded", { description: `Final_report_${o.id}.pdf` })}>
                                  <Download className="!size-3.5" /> Download
                                </Button>
                              ) : (
                                <Button size="sm" variant="outline-primary" onClick={() => (window.location.hash = `diagnosis-${o.id}`)}>
                                  Finalize
                                </Button>
                              )}
                            </TD>
                          </>
                        ) : (
                          <>
                            <TD onClick={(e) => e.stopPropagation()}>{p && <MaskedField value={fmtUS(p.dob)} kind="dob" label="Date of birth" entityId={o.id} />}</TD>
                            {role === "operations" && <TD className="max-w-40 truncate">{L.practice(o.practiceId)?.name}</TD>}
                            {role === "technician" && <TD>{o.tests.map((t) => L.test(t.testId)?.code).join(", ")}</TD>}
                            <TD className="num">
                              {o.appointment && w ? (
                                <span className="leading-tight">
                                  <span className="block text-[11.5px] text-subtle">{fmtTime(w.start)}</span>
                                  {fmtUS(o.appointment.date)}
                                </span>
                              ) : (
                                <span className="text-subtle">Not booked</span>
                              )}
                            </TD>
                            <TD className="num">{fmtUS(o.results?.submittedAt?.slice(0, 10))}</TD>
                            <TD>
                              <OrderStatusPill order={o} />
                            </TD>
                            {role === "operations" && (
                              <TD>
                                <DeliveryIcons order={o} />
                              </TD>
                            )}
                            <TD className="text-center" onClick={(e) => e.stopPropagation()}>
                              <AttachmentMenu order={o} onOpen={(doc) => setPreview({ order: o, doc })} />
                            </TD>
                          </>
                        )}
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
      {preview && <DocPreviewDialog order={data.orders.find((o) => o.id === preview.order.id)!} doc={preview.doc} onClose={() => setPreview(null)} />}
    </div>
  );
}

function DeliveryIcons({ order }: { order: Order }) {
  const dl = order.report?.deliveries ?? [];
  if (!dl.length) return <span className="text-subtle">—</span>;
  return (
    <span className="flex items-center gap-1.5">
      {dl.map((d) => {
        const Icon = d.channel === "email" ? Mail : Printer;
        const tone = d.status === "delivered" ? "text-emerald-600" : d.status === "failed" ? "text-accent" : "text-amber-500";
        return (
          <Tooltip key={d.id} content={`${d.channel === "email" ? "Email" : "Fax"} ${d.status}${d.error ? `: ${d.error}` : ""}`}>
            <Icon className={cn("size-4", tone)} aria-label={`${d.channel} ${d.status}`} />
          </Tooltip>
        );
      })}
    </span>
  );
}

/** Attachment icon: menu grouped like the design (Insurance, History, Superbill, appointments, declined). */
export function AttachmentMenu({ order, onOpen }: { order: Order; onOpen: (doc: OrderDocument) => void }) {
  const docs = order.documents;
  if (!docs.length) return <FileText className="mx-auto size-4 text-slate-300" aria-label="No attachments" />;
  const groups: [string, OrderDocument[]][] = [
    ["Insurance", docs.filter((d) => d.kind === "insurance_card")],
    ["History", docs.filter((d) => d.kind === "testing_information")],
    ["Superbill", docs.filter((d) => d.kind === "superbill")],
    ["Declined", docs.filter((d) => d.kind === "declination_report")],
    ["Report", docs.filter((d) => d.kind === "final_report")],
    ["Uploads", docs.filter((d) => ["demographics", "hearing_test", "office_notes", "referral"].includes(d.kind))],
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="rounded p-1 text-primary hover:bg-primary-soft" aria-label={`Attachments for ${order.id}`}>
          <FileText className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {groups
          .filter(([, list]) => list.length)
          .map(([label, list], i) => (
            <React.Fragment key={label}>
              {i > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel>{label}</DropdownMenuLabel>
              {list.map((d) => (
                <DropdownMenuItem key={d.id} onSelect={() => onOpen(d)} className="text-[12.5px]">
                  <FileText className="text-primary" />
                  <span className="truncate">{label === "Uploads" ? `${DOC_LABEL[d.kind]}: ${d.fileName}` : d.fileName}</span>
                </DropdownMenuItem>
              ))}
            </React.Fragment>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MoreFilter({ value, onChange, count }: { value: Ranges; onChange: (r: Ranges) => void; count: number }) {
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState(value);
  const rows: [string, keyof Ranges, keyof Ranges][] = [
    ["Schedule Date range", "scheduleFrom", "scheduleTo"],
    ["Insurance Verified range", "verifiedFrom", "verifiedTo"],
    ["Test Completed range", "completedFrom", "completedTo"],
    ["Results range", "resultsFrom", "resultsTo"],
  ];
  return (
    <Popover.Root
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setDraft(value);
      }}
    >
      <Popover.Trigger asChild>
        <Button variant="outline">
          <Filter className="!size-3.5" /> More filter
          {count > 0 && <span className="num rounded-full bg-primary px-1.5 text-[10.5px] text-white">{count}</span>}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Overlay className="fixed inset-0 z-40" />
        <Popover.Content className="fixed right-6 top-36 z-50 w-[420px] max-w-[calc(100vw-2rem)] rounded-md border border-hairline bg-surface shadow-xl outline-none">
          <Popover.Title className="border-b border-hairline px-4 py-3 text-[14px] font-semibold">More filter</Popover.Title>
          <Popover.Description className="sr-only">Filter orders by date ranges</Popover.Description>
          <div className="space-y-3 px-4 py-3">
            {rows.map(([label, from, to]) => (
              <Field key={label} label={label}>
                <div className="flex items-center gap-2">
                  <Input type="date" value={draft[from]} onChange={(e) => setDraft({ ...draft, [from]: e.target.value })} aria-label={`${label} from`} />
                  <span className="text-subtle">–</span>
                  <Input type="date" value={draft[to]} min={draft[from]} onChange={(e) => setDraft({ ...draft, [to]: e.target.value })} aria-label={`${label} to`} />
                </div>
              </Field>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-hairline px-4 py-3">
            <Button
              variant="outline"
              onClick={() => {
                setDraft(NO_RANGES);
                onChange(NO_RANGES);
                setOpen(false);
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              Filter
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
