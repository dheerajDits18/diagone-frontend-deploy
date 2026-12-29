"use client";

import * as React from "react";
import { Building2, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Practice } from "@/types/domain";
import { navigateTo } from "@/context/Router";
import { useCatalog } from "@/context/Catalog";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field, FilterSelect, SearchInput } from "@/components/shared/Form";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { Pagination, usePaged } from "@/components/shared/Pagination";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { practiceApi } from "@/lib/practice-api";
import { formatPhone, useSaving } from "./forms";

export const SPECIALTIES = ["ENT", "AUD", "Neuro", "Primary care"];
export const PRACTICE_STATUS: Record<
  Practice["status"],
  { label: string; tone: "blue" | "neutral" | "amber" }
> = {
  active: { label: "Active", tone: "blue" },
  inactive: { label: "Inactive", tone: "neutral" },
  onboarding: { label: "Onboarding", tone: "amber" },
};

/** The company's practices (`practice:admin`), loaded from `GET /practices`. */
export function PracticesList() {
  const catalog = useCatalog();
  const [q, setQ] = React.useState("");
  const [specialty, setSpecialty] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [adding, setAdding] = React.useState(false);

  const rows = catalog.practices.filter(
    (p) =>
      (specialty === "all" || p.specialty === specialty) &&
      (status === "all" || p.status === status) &&
      (!q ||
        p.name.toLowerCase().includes(q.toLowerCase()) ||
        p.phone.includes(q)),
  );
  const paged = usePaged(rows, 10);
  const filtered = !!q || specialty !== "all" || status !== "all";

  if (catalog.status === "error")
    return (
      <ErrorState
        message={catalog.error ?? "The practices could not be loaded."}
        onRetry={catalog.reload}
      />
    );
  if (catalog.status !== "ready") return <LoadingState />;

  return (
    <div>
      <PageHeader
        title="Practices"
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add practice
          </Button>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Search practices"
            className="w-64"
          />
          <FilterSelect
            label="Specialty"
            value={specialty}
            onChange={setSpecialty}
            options={[
              { value: "all", label: "All" },
              ...SPECIALTIES.map((s) => ({ value: s, label: s })),
            ]}
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "onboarding", label: "Onboarding" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
        <section className="rounded-card border border-line-soft bg-surface shadow-card">
          {rows.length === 0 ? (
            filtered ? (
              <EmptyState
                icon={Building2}
                title="No practices match"
                body="Try a different search or clear the filters."
              />
            ) : (
              <EmptyState
                icon={Building2}
                title="No practices yet"
                body="Add the clinics that send you orders."
                action={
                  <Button onClick={() => setAdding(true)}>
                    <Plus /> Add practice
                  </Button>
                }
              />
            )
          ) : (
            <>
              <Table>
                <THead>
                  <TR>
                    <TH>Practices</TH>
                    <TH>Specialty</TH>
                    <TH>Phone</TH>
                    <TH>Location</TH>
                    <TH>Providers</TH>
                    <TH>Status</TH>
                    <TH>Color</TH>
                    <TH className="w-8" />
                  </TR>
                </THead>
                <TBody>
                  {paged.slice.map((p) => (
                    <TR
                      key={p.id}
                      className="cursor-pointer hover:bg-surface-2"
                      onClick={() => navigateTo(`practice-${p.id}`)}
                    >
                      <TD className="font-medium">{p.name}</TD>
                      <TD>{p.specialty}</TD>
                      <TD className="num">{p.phone}</TD>
                      <TD className="num">{p.locations.length}</TD>
                      <TD className="num">
                        {
                          catalog.providers.filter((r) => r.practiceId === p.id)
                            .length
                        }
                      </TD>
                      <TD>
                        <Pill tone={PRACTICE_STATUS[p.status].tone}>
                          {PRACTICE_STATUS[p.status].label}
                        </Pill>
                      </TD>
                      <TD>
                        <span
                          className="inline-block size-3 rounded-full"
                          style={{ background: p.color }}
                          aria-label={`Colour ${p.color}`}
                        />
                      </TD>
                      <TD>
                        <ChevronRight className="size-4 text-subtle" />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <Pagination {...paged} />
            </>
          )}
        </section>
      </PageBody>
      <AddPracticeDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

const COLORS = [
  "#2563eb",
  "#16a34a",
  "#f97316",
  "#a855f7",
  "#0ea5e9",
  "#ef4444",
  "#14b8a6",
  "#eab308",
];

function AddPracticeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const catalog = useCatalog();
  const { saving, run } = useSaving();
  const blank = {
    name: "",
    specialty: "ENT",
    phone: "",
    fax: "",
    email: "",
    color: COLORS[0],
  };
  const [f, setF] = React.useState(blank);
  const [tried, setTried] = React.useState(false);
  const errors = {
    name: !f.name.trim()
      ? "Practice name is required."
      : catalog.practices.some(
            (p) => p.name.toLowerCase() === f.name.trim().toLowerCase(),
          )
        ? "A practice with this name already exists."
        : null,
    phone:
      f.phone.replace(/\D/g, "").length !== 10
        ? "Enter a 10-digit phone number."
        : null,
    fax:
      f.fax.replace(/\D/g, "").length !== 10
        ? "Enter a 10-digit fax number."
        : null,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)
      ? "Enter the email where final reports go."
      : null,
  };
  const close = (v: boolean) => {
    if (saving) return;
    onOpenChange(v);
    if (!v) {
      setF(blank);
      setTried(false);
    }
  };
  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    let created: Practice | undefined;
    const ok = await run(async () => {
      created = await practiceApi.create({
        name: f.name.trim(),
        specialty: f.specialty,
        phone: f.phone,
        fax: f.fax,
        reportEmail: f.email.trim(),
        color: f.color,
      });
      catalog.putPractice(created);
    });
    if (!ok || !created) return;
    toast.success("Practice added", {
      description: "Add its locations and contacts next.",
    });
    setF(blank);
    setTried(false);
    onOpenChange(false);
    navigateTo(`practice-${created.id}`);
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        title="Add practice"
        description="The practice starts as Onboarding. Add its locations, contacts and pricing on the next page."
        footer={
          <>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => close(false)}
            >
              Cancel
            </Button>
            <Button disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Add practice"}
            </Button>
          </>
        }
      >
        <fieldset className="grid gap-3 sm:grid-cols-2" disabled={saving}>
          <legend className="mb-2 text-[13px] font-semibold">
            Practice information
          </legend>
          <Field label="Name" className="sm:col-span-2" error={E("name")}>
            <Input
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              invalid={!!E("name")}
              placeholder="e.g. Burson ENT"
            />
          </Field>
          <Field label="Clinic specialty">
            <Select
              value={f.specialty}
              onValueChange={(v) => setF({ ...f, specialty: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SPECIALTIES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Report email" error={E("email")}>
            <Input
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
              invalid={!!E("email")}
              placeholder="reports@practice.com"
            />
          </Field>
          <Field label="Office phone" error={E("phone")}>
            <Input
              value={f.phone}
              onChange={(e) =>
                setF({ ...f, phone: formatPhone(e.target.value) })
              }
              invalid={!!E("phone")}
            />
          </Field>
          <Field label="Office fax" error={E("fax")}>
            <Input
              value={f.fax}
              onChange={(e) => setF({ ...f, fax: formatPhone(e.target.value) })}
              invalid={!!E("fax")}
            />
          </Field>
          <Field label="Color config" className="sm:col-span-2">
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setF({ ...f, color: c })}
                  aria-label={`Colour ${c}`}
                  className={`size-6 rounded-full ring-offset-2 ${f.color === c ? "ring-2 ring-primary" : ""}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </Field>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
