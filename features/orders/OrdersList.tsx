"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-dialog";
import {
  ClipboardList,
  Download,
  FileText,
  Filter,
  Mail,
  Plus,
  Printer,
  SearchX,
} from "lucide-react";
import type { OrderSummary } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { useRouter, navigateTo } from "@/context/Router";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field, FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pagination, usePaged } from "@/components/shared/Pagination";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import {
  ClosedDayPill,
  OrderStatusPill,
  useStatusDisplay,
} from "@/components/shared/StatusPill";
import { NextStepSummary } from "@/components/shared/NextStepSummary";
import { MaskedField } from "@/components/shared/MaskedField";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { DOC_LABEL } from "./Documents";
import { openableFiles, signedReportUrl } from "@/lib/order-files";
import { useOrders } from "@/lib/orders-api";
import { isReportDueSoon, isReportOverdue } from "@/lib/order-status";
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
const NO_RANGES: Ranges = {
  scheduleFrom: "",
  scheduleTo: "",
  verifiedFrom: "",
  verifiedTo: "",
  completedFrom: "",
  completedTo: "",
  resultsFrom: "",
  resultsTo: "",
};
const inRange = (v: string | undefined, from: string, to: string) =>
  (!from && !to) || (!!v && (!from || v >= from) && (!to || v <= to));

export function OrdersList() {
  const { role, can } = useAuth();
  const L = useCatalog();
  const live = useOrders();
  const { navigate } = useRouter();
  const statusDisplay = useStatusDisplay();
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [location, setLocation] = React.useState("all");
  const [ranges, setRanges] = React.useState<Ranges>(NO_RANGES);

  // The API has already limited the list to what this user may see.
  const base =
    role === "doctor"
      ? live.orders.filter((o) => o.results?.submittedAt)
      : live.orders;

  const statusOptions = Array.from(
    new Set(base.map((o) => statusDisplay(o).label)),
  );
  const rows = base
    .filter((o) => {
      const p = L.patientOf(o);
      const hay =
        `${o.orderNumber} ${p?.firstName} ${p?.lastName}`.toLowerCase();
      return (
        (!q || hay.includes(q.toLowerCase())) &&
        (status === "all" || statusDisplay(o).label === status) &&
        (location === "all" || o.diagoneLocationId === location) &&
        inRange(o.appointment?.date, ranges.scheduleFrom, ranges.scheduleTo) &&
        inRange(
          o.tests
            .find((t) => t.insurance.verifiedAt)
            ?.insurance.verifiedAt?.slice(0, 10),
          ranges.verifiedFrom,
          ranges.verifiedTo,
        ) &&
        inRange(
          o.results?.submittedAt?.slice(0, 10),
          ranges.completedFrom,
          ranges.completedTo,
        ) &&
        inRange(
          o.report?.finalizedAt?.slice(0, 10),
          ranges.resultsFrom,
          ranges.resultsTo,
        )
      );
    })
    .sort((a, b) => {
      if (role === "doctor")
        return (
          urgency(b) - urgency(a) ||
          (a.results?.dueDate ?? "").localeCompare(b.results?.dueDate ?? "")
        );
      // Newest first. Ids are UUIDs, so they say nothing about order.
      return (
        b.createdAt.localeCompare(a.createdAt) ||
        b.orderNumber.localeCompare(a.orderNumber, undefined, { numeric: true })
      );
    });
  const paged = usePaged(rows, 10);
  const activeRanges = Object.values(ranges).filter(Boolean).length;

  const open = (o: OrderSummary) => {
    if (o.status === "draft") navigate(`new-order-${o.id}`);
    else if (role === "doctor" && o.results?.submittedAt)
      navigate(`diagnosis-${o.id}`);
    else if (
      can("report:sign_lab") &&
      o.reportSigner === "lab_specialist" &&
      o.results?.submittedAt
    )
      navigate(`diagnosis-${o.id}`);
    else navigate(`order-${o.id}`);
  };

  // First load: shimmer the whole screen, header included, so nothing sits there un-loaded.
  if (live.status === "loading") return <LoadingState />;

  return (
    <div>
      <PageHeader
        title="Orders"
        actions={
          can("order:create") && role !== "doctor" ? (
            <Button onClick={() => navigateTo("new-order")}>
              <Plus /> Create patient order
            </Button>
          ) : undefined
        }
      />
      <PageBody>
        {live.status === "error" && (
          <ErrorState
            message={live.error ?? "The orders could not be loaded."}
            onRetry={live.reload}
          />
        )}
        {live.status === "ready" && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={q}
                onChange={setQ}
                placeholder="Search orders"
                className="w-60"
              />
              {(role === "doctor" || role === "operations") && (
                <FilterSelect
                  label="Location"
                  value={location}
                  onChange={setLocation}
                  options={[
                    { value: "all", label: "All" },
                    ...(L.reference?.diagoneLocations ?? []).map((l) => ({
                      value: l.id,
                      label: l.name.replace("Diagone ", ""),
                    })),
                  ]}
                />
              )}
              <FilterSelect
                label="Status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "all", label: "All" },
                  ...statusOptions.map((s) => ({ value: s, label: s })),
                ]}
              />
              {role !== "doctor" && role !== "technician" && (
                <MoreFilter
                  value={ranges}
                  onChange={setRanges}
                  count={activeRanges}
                />
              )}
              <span className="ml-auto text-[12px] text-subtle">
                {rows.length} orders
              </span>
            </div>
            <section className="rounded-card border border-line-soft bg-surface shadow-card">
              {rows.length === 0 ? (
                base.length ? (
                  <EmptyState
                    icon={SearchX}
                    title="No orders match your search"
                    body="Nothing fits the current search and filters. Clear them to see every order."
                    action={
                      <Button
                        variant="outline"
                        onClick={() => {
                          setQ("");
                          setStatus("all");
                          setLocation("all");
                          setRanges(NO_RANGES);
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={ClipboardList}
                    title="No orders yet"
                    body="Orders you can see will appear here as soon as one is placed."
                  />
                )
              ) : (
                <>
                  <Table>
                    <THead>
                      <TR>
                        <TH>Order ID</TH>
                        <TH>First name</TH>
                        <TH>Last name</TH>
                        <TH>Next step</TH>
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
                        const w = o.appointment
                          ? L.window(o.appointment.windowId)
                          : undefined;
                        return (
                          <TR
                            key={o.id}
                            className="cursor-pointer hover:bg-surface-2"
                            onClick={() => open(o)}
                          >
                            <TD className="font-medium text-primary">
                              {o.orderNumber}
                            </TD>
                            <TD className="font-medium">{p?.firstName}</TD>
                            <TD className="font-medium">{p?.lastName}</TD>
                            <TD className="min-w-60 max-w-80">
                              <NextStepSummary
                                orderId={o.id}
                                nextStep={o.nextStep}
                                warnings={o.warnings}
                              />
                            </TD>
                            {role === "doctor" ? (
                              <>
                                <TD>
                                  {L.location(
                                    o.diagoneLocationId,
                                  )?.name.replace("Diagone ", "")}
                                </TD>
                                <TD className="num">
                                  {fmtUS(o.appointment?.date)}
                                </TD>
                                <TD
                                  className={cn(
                                    "num",
                                    isReportOverdue(o) &&
                                      "font-medium text-accent",
                                    isReportDueSoon(o) &&
                                      "font-medium text-amber-700",
                                  )}
                                >
                                  {fmtUS(o.results?.dueDate)}
                                </TD>
                                <TD>
                                  <OrderStatusPill order={o} />
                                </TD>
                                <TD onClick={(e) => e.stopPropagation()}>
                                  {o.report?.finalizedAt ? (
                                    <ReportDownload order={o} />
                                  ) : o.reportSigner === "lab_specialist" ? (
                                    // L2: the lab's specialist signs this one.
                                    <span className="text-[12px] text-subtle">
                                      The lab signs
                                    </span>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline-primary"
                                      onClick={() =>
                                        navigateTo(`diagnosis-${o.id}`)
                                      }
                                    >
                                      Finalize
                                    </Button>
                                  )}
                                </TD>
                              </>
                            ) : (
                              <>
                                <TD onClick={(e) => e.stopPropagation()}>
                                  {p && (
                                    <MaskedField
                                      value={fmtUS(p.dob)}
                                      kind="dob"
                                      label="Date of birth"
                                      entityId={o.id}
                                    />
                                  )}
                                </TD>
                                {role === "operations" && (
                                  <TD className="max-w-40 truncate">
                                    {L.practice(o.practiceId)?.name}
                                  </TD>
                                )}
                                {role === "technician" && (
                                  <TD>
                                    {o.tests.map((t) => t.test.code).join(", ")}
                                  </TD>
                                )}
                                <TD className="num">
                                  {o.appointment && w ? (
                                    <span className="leading-tight">
                                      <span className="block text-[11.5px] text-subtle">
                                        {fmtTime(w.start)}
                                      </span>
                                      {fmtUS(o.appointment.date)}
                                      {o.appointment.onClosedDay &&
                                        role !== "clinic" && (
                                          <ClosedDayPill className="mt-1 flex w-fit max-w-28 whitespace-normal rounded-md" />
                                        )}
                                    </span>
                                  ) : (
                                    <span className="text-subtle">
                                      Not booked
                                    </span>
                                  )}
                                </TD>
                                <TD className="num">
                                  {fmtUS(o.results?.submittedAt?.slice(0, 10))}
                                </TD>
                                <TD>
                                  <OrderStatusPill order={o} />
                                </TD>
                                {role === "operations" && (
                                  <TD>
                                    <DeliveryIcons order={o} />
                                  </TD>
                                )}
                                <TD
                                  className="text-center"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Attachments order={o} />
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
          </>
        )}
      </PageBody>
    </div>
  );
}

/** Late reports first, then the ones due soon. */
const urgency = (o: OrderSummary) =>
  isReportOverdue(o) ? 2 : isReportDueSoon(o) ? 1 : 0;

function DeliveryIcons({ order }: { order: OrderSummary }) {
  const dl = order.report?.deliveries ?? [];
  if (!dl.length) return <span className="text-subtle">—</span>;
  return (
    <span className="flex items-center gap-1.5">
      {dl.map((d) => {
        const Icon = d.channel === "email" ? Mail : Printer;
        const tone =
          d.status === "delivered"
            ? "text-emerald-600"
            : d.status === "failed"
              ? "text-accent"
              : "text-amber-500";
        return (
          <Tooltip
            key={d.id}
            content={`${d.channel === "email" ? "Email" : "Fax"} ${d.status}${d.error ? `: ${d.error}` : ""}`}
          >
            <Icon
              className={cn("size-4", tone)}
              aria-label={`${d.channel} ${d.status}`}
            />
          </Tooltip>
        );
      })}
    </span>
  );
}

/** Downloads the signed report. The API decides who may, as on the order page. */
function ReportDownload({ order }: { order: OrderSummary }) {
  const url = signedReportUrl(order);
  if (!url) return <span className="text-subtle">—</span>;
  return (
    <Button size="sm" variant="outline" asChild>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Download the report for order ${order.orderNumber}`}
      >
        <Download className="!size-3.5" /> Download
      </a>
    </Button>
  );
}

/** The order's files that open (O7), as a menu. The API decides who may, as on the order page. */
function Attachments({ order }: { order: OrderSummary }) {
  const files = openableFiles(order, DOC_LABEL);
  if (!files.length)
    return (
      <FileText
        className="mx-auto size-4 text-slate-300"
        aria-label="No attachments"
      />
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Files of order ${order.orderNumber}: ${files.length}`}
        >
          <FileText aria-hidden /> {files.length}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {files.map((f) => (
          <DropdownMenuItem key={f.id} asChild>
            <a href={f.url} target="_blank" rel="noopener noreferrer">
              <Download aria-hidden /> {f.label}
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MoreFilter({
  value,
  onChange,
  count,
}: {
  value: Ranges;
  onChange: (r: Ranges) => void;
  count: number;
}) {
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
          {count > 0 && (
            <span className="num rounded-full bg-primary px-1.5 text-[10.5px] text-white">
              {count}
            </span>
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Overlay className="fixed inset-0 z-40" />
        <Popover.Content className="fixed right-6 top-36 z-50 w-[420px] max-w-[calc(100vw-2rem)] rounded-card border border-line-soft bg-surface shadow-card shadow-xl outline-none">
          <Popover.Title className="border-b border-hairline px-4 py-3 text-[14px] font-semibold">
            More filter
          </Popover.Title>
          <Popover.Description className="sr-only">
            Filter orders by date ranges
          </Popover.Description>
          <div className="space-y-3 px-4 py-3">
            {rows.map(([label, from, to]) => (
              <Field key={label} label={label}>
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={draft[from]}
                    onChange={(e) =>
                      setDraft({ ...draft, [from]: e.target.value })
                    }
                    aria-label={`${label} from`}
                  />
                  <span className="text-subtle">–</span>
                  <Input
                    type="date"
                    value={draft[to]}
                    min={draft[from]}
                    onChange={(e) =>
                      setDraft({ ...draft, [to]: e.target.value })
                    }
                    aria-label={`${label} to`}
                  />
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
