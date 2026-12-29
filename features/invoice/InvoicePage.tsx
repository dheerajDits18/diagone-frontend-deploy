"use client";
import { RouteLink } from "@/context/Router";


import * as React from "react";
import { Download, FilePlus2, Receipt } from "lucide-react";
import { toast } from "sonner";
import type { Invoice, InvoiceStatus } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { testCatalog } from "@/mockData";
import { useLookups } from "@/lib/lookups";
import { fmtStamp, fmtUS } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";

const STATUS: Record<InvoiceStatus, { label: string; tone: "neutral" | "blue" | "emerald" | "rose" }> = {
  draft: { label: "Draft", tone: "neutral" },
  issued: { label: "Issued", tone: "blue" },
  settled_offline: { label: "Settled offline", tone: "emerald" },
  void: { label: "Void", tone: "rose" },
};
const PERIODS = [
  { value: "all", label: "All dates" },
  { value: "2026-12", label: "December 2026" },
  { value: "2026-11", label: "November 2026" },
  { value: "2026-10", label: "October 2026" },
];
const total = (inv: Invoice) => inv.lines.reduce((s, l) => s + l.amount, 0);

export function InvoicePage() {
  const data = useData();
  const L = useLookups();
  const [draft, setDraft] = React.useState({ practice: "all", period: "all", test: "all" });
  const [f, setF] = React.useState(draft);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [genOpen, setGenOpen] = React.useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(f);
  const rows = data.invoices.filter((i) => (f.practice === "all" || i.practiceId === f.practice) && (f.period === "all" || i.periodStart.startsWith(f.period)) && (f.test === "all" || i.lines.some((l) => l.testId === f.test)));
  const open = data.invoices.find((i) => i.id === openId);

  const exportCsv = () => {
    const csv = ["Invoice,Practice,Period start,Period end,Status,Amount", ...rows.map((i) => `${i.id},"${L.practice(i.practiceId)?.name}",${i.periodStart},${i.periodEnd},${STATUS[i.status].label},${(total(i) / 100).toFixed(2)}`)].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "diagone-invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported", { description: `${rows.length} invoice(s) to diagone-invoices.csv` });
  };

  return (
    <div>
      <PageHeader
        title="Invoice"
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download className="!size-3.5" /> Export
            </Button>
            <Button onClick={() => setGenOpen(true)}>
              <FilePlus2 className="!size-3.5" /> Generate invoice
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-end gap-3 border-b border-hairline bg-surface px-4 py-3 md:px-5">
        {(
          [
            ["Practices", "practice", [{ value: "all", label: "All practices" }, ...data.practices.map((p) => ({ value: p.id, label: p.name }))]],
            ["Date range", "period", PERIODS],
            ["Test", "test", [{ value: "all", label: "All tests" }, ...testCatalog.map((t) => ({ value: t.id, label: `${t.cpt} ${t.code}` }))]],
          ] as [string, keyof typeof draft, { value: string; label: string }[]][]
        ).map(([label, key, opts]) => (
          <div key={key} className="space-y-1">
            <Label>{label}</Label>
            <Select value={draft[key]} onValueChange={(v) => setDraft({ ...draft, [key]: v })}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {opts.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
        <Button disabled={!dirty} onClick={() => setF(draft)}>
          Apply
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            const c = { practice: "all", period: "all", test: "all" };
            setDraft(c);
            setF(c);
          }}
        >
          Clear
        </Button>
      </div>
      <PageBody>
        <p className="text-[12px] text-subtle">Invoices are generated from performed tests at each practice&apos;s agreed prices, with bundle codes applied. Payments are collected outside Diagone and recorded here as settled offline.</p>
        <section className="rounded-card border border-line-soft bg-surface shadow-card">
          {rows.length === 0 ? (
            <EmptyState icon={Receipt} title="No invoices" body="Change the filters or generate an invoice for a practice." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Invoice</TH>
                  <TH>Practice</TH>
                  <TH>Period</TH>
                  <TH className="text-right">Lines</TH>
                  <TH className="text-right">Amount</TH>
                  <TH>Status</TH>
                  <TH>Issued</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((i) => (
                  <TR key={i.id} className="cursor-pointer hover:bg-surface-2" onClick={() => setOpenId(i.id)}>
                    <TD className="num font-medium text-primary">{i.id}</TD>
                    <TD>{L.practice(i.practiceId)?.name}</TD>
                    <TD className="num">
                      {fmtUS(i.periodStart)} – {fmtUS(i.periodEnd)}
                    </TD>
                    <TD className="num text-right">{i.lines.length}</TD>
                    <TD className="num text-right font-medium">{formatCurrency(total(i))}</TD>
                    <TD>
                      <Pill tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Pill>
                    </TD>
                    <TD className="num text-[12px]">{i.issuedAt ? fmtStamp(i.issuedAt) : "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </section>
      </PageBody>
      {open && <InvoiceDialog invoice={open} onClose={() => setOpenId(null)} />}
      <GenerateDialog open={genOpen} onOpenChange={setGenOpen} onCreated={setOpenId} />
    </div>
  );
}

function InvoiceDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const data = useData();
  const L = useLookups();
  const practice = L.practice(invoice.practiceId);
  const [note, setNote] = React.useState("");
  const [settling, setSettling] = React.useState(false);
  // Apply the practice's bundle rules for display.
  const byOrder = new Map<string, typeof invoice.lines>();
  invoice.lines.forEach((l) => byOrder.set(l.orderId, [...(byOrder.get(l.orderId) ?? []), l]));
  const bundled = practice?.bundles.flatMap((b) =>
    [...byOrder.entries()].filter(([, lines]) => b.whenCpts.every((c) => lines.some((l) => l.cpt === c))).map(([orderId]) => ({ orderId, b })),
  ) ?? [];
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        title={`Invoice ${invoice.id}`}
        description={`${practice?.name} · ${fmtUS(invoice.periodStart)} – ${fmtUS(invoice.periodEnd)}`}
        size="wide"
        footer={
          <>
            <Button variant="outline" onClick={() => toast.success("Downloaded", { description: `${invoice.id}.pdf` })}>
              <Download className="!size-3.5" /> Download PDF
            </Button>
            {invoice.status === "draft" && (
              <>
                <Button
                  variant="destructive-outline"
                  onClick={() => {
                    data.setInvoiceStatus(invoice.id, "void");
                    toast.success("Invoice voided");
                  }}
                >
                  Void
                </Button>
                <Button
                  onClick={() => {
                    data.setInvoiceStatus(invoice.id, "issued");
                    toast.success("Invoice issued", { description: `Emailed to ${practice?.reportEmail}.` });
                  }}
                >
                  Issue invoice
                </Button>
              </>
            )}
            {invoice.status === "issued" && <Button onClick={() => setSettling(true)}>Mark settled offline</Button>}
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Pill tone={STATUS[invoice.status].tone}>{STATUS[invoice.status].label}</Pill>
            {invoice.settledNote && <span className="text-[12px] text-subtle">{invoice.settledNote}</span>}
          </div>
          <Table>
            <THead>
              <TR>
                <TH>Order</TH>
                <TH>Patient</TH>
                <TH>Service date</TH>
                <TH>CPT</TH>
                <TH>Test</TH>
                <TH className="text-right">Amount</TH>
              </TR>
            </THead>
            <TBody>
              {invoice.lines.map((l, i) => (
                <TR key={i}>
                  <TD className="num">
                    <RouteLink to={`order-${l.orderId}`} onClick={onClose} className="text-primary hover:underline">
                      {l.orderId}
                    </RouteLink>
                  </TD>
                  <TD>{l.patientLabel}</TD>
                  <TD className="num">{fmtUS(l.serviceDate)}</TD>
                  <TD className="num">{l.cpt}</TD>
                  <TD>{testCatalog.find((t) => t.id === l.testId)?.name}</TD>
                  <TD className="num text-right">{formatCurrency(l.amount)}</TD>
                </TR>
              ))}
              <TR>
                <TD colSpan={5} className="text-right font-semibold">
                  Total
                </TD>
                <TD className="num text-right font-semibold">{formatCurrency(total(invoice))}</TD>
              </TR>
            </TBody>
          </Table>
          {bundled.length > 0 && (
            <Banner tone="info" title="Bundle pricing applies">
              {bundled.map(({ orderId, b }) => `${orderId}: ${b.whenCpts.join(" + ")} billed as ${b.billAsCpt} (${formatCurrency(b.price)})`).join("; ")}
            </Banner>
          )}
          {settling && (
            <div className="space-y-2 rounded-md border border-hairline p-3">
              <Field label="Payment note" hint="For example: Check #10482 received Mon 7 Dec">
                <Input value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setSettling(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={!note.trim()}
                  onClick={() => {
                    data.setInvoiceStatus(invoice.id, "settled_offline", note.trim());
                    setSettling(false);
                    toast.success("Marked settled offline");
                  }}
                >
                  Save
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function GenerateDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; onCreated: (id: string) => void }) {
  const data = useData();
  const [practice, setPractice] = React.useState("pr_lakeside");
  const [period, setPeriod] = React.useState("2026-12");
  const ranges: Record<string, [string, string]> = { "2026-12": ["2026-12-01", "2026-12-31"], "2026-11": ["2026-11-01", "2026-11-30"], "2026-10": ["2026-10-01", "2026-10-31"] };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Generate invoice"
        description="Includes every performed test in the period that hasn't been invoiced yet."
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const inv = data.generateInvoice(practice, ...ranges[period]);
                if (!inv) return toast.error("Nothing to invoice", { description: "No uninvoiced performed tests for that practice and period." });
                toast.success("Invoice generated", { description: `${inv.id}: ${inv.lines.length} line(s).` });
                onOpenChange(false);
                onCreated(inv.id);
              }}
            >
              Generate
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Practice">
            <Select value={practice} onValueChange={setPractice}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.practices.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Period">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.slice(1).map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
