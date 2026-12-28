"use client";

import * as React from "react";
import { ClipboardList, Search, X } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import type { Icd10Code } from "@/types/domain";
import { useCatalog } from "@/context/Catalog";
import { initials } from "@/lib/utils";
import { Field } from "@/components/shared/Form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

interface Props {
  practiceId: string;
  providerId: string;
  setProviderId: (v: string) => void;
  practiceLocationId: string;
  setPracticeLocationId: (v: string) => void;
  testIds: string[];
  setTestIds: (v: string[]) => void;
  codes: Icd10Code[];
  setCodes: (v: Icd10Code[]) => void;
}

/** Step 2: who requested the order, which tests, and the diagnosis codes. All lists come from the API. */
export function StepOrder({
  practiceId,
  providerId,
  setProviderId,
  practiceLocationId,
  setPracticeLocationId,
  testIds,
  setTestIds,
  codes,
  setCodes,
}: Props) {
  const catalog = useCatalog();
  const practice = catalog.practice(practiceId);
  const providers = catalog.providers.filter(
    (p) => p.practiceId === practiceId,
  );
  // The clinic's list and the tests the company offers now decide what can be ordered. A test chosen
  // earlier that no longer can be stays visible, so it can be removed.
  const inPanel = new Set(
    (practice?.customPanel ?? []).filter((c) => c.inPanel).map((c) => c.testId),
  );
  const tests = catalog.reference?.testCatalog ?? [];
  const canOrder = new Set(
    tests.filter((t) => t.isActive && inPanel.has(t.id)).map((t) => t.id),
  );
  const offered = tests.filter((t) => canOrder.has(t.id));
  const panel = tests.filter(
    (t) => canOrder.has(t.id) || testIds.includes(t.id),
  );
  const [q, setQ] = React.useState("");
  const library = [
    ...(catalog.reference?.icd10Library ?? []),
    ...(catalog.reference?.customIcd ?? []),
  ];
  const needle = q.trim().toLowerCase();
  const hits = needle
    ? library
        .filter(
          (c) =>
            `${c.code} ${c.description}`.toLowerCase().includes(needle) &&
            !codes.some((x) => x.code === c.code),
        )
        .slice(0, 8)
    : [];
  const allChecked =
    offered.length > 0 && offered.every((t) => testIds.includes(t.id));
  const locations = practice?.locations ?? [];

  return (
    <div className="space-y-5">
      <section className="rounded-md border border-hairline bg-surface p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Requested by">
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                {providers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <span className="inline-flex items-center gap-2">
                      <span className="grid size-5 place-items-center rounded-full bg-[#e0e7ff] text-[9px] font-semibold text-[#4f46e5]">
                        {initials(p.name.replace("Dr. ", ""))}
                      </span>
                      {p.name}{" "}
                      <span className="text-subtle">· NPI {p.npi}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {locations.length > 1 && (
            <Field label="Practice location">
              <Select
                value={practiceLocationId}
                onValueChange={setPracticeLocationId}
              >
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </div>
      </section>
      <section className="rounded-md border border-hairline bg-surface">
        <div className="flex items-center justify-between px-5 py-4">
          <h2 className="text-[15px] font-semibold">Custom panel</h2>
          <span className="text-[12px] text-subtle">
            {testIds.length} selected
          </span>
        </div>
        <Table>
          <THead>
            <TR>
              <TH className="w-10">
                <input
                  type="checkbox"
                  aria-label="Select all tests"
                  checked={allChecked}
                  onChange={(e) =>
                    setTestIds(e.target.checked ? offered.map((t) => t.id) : [])
                  }
                  className="size-3.5 accent-[#d92d20]"
                />
              </TH>
              <TH className="w-24">CPT</TH>
              <TH>Description</TH>
            </TR>
          </THead>
          <TBody>
            {panel.map((t) => {
              const on = testIds.includes(t.id);
              return (
                <TR
                  key={t.id}
                  className="cursor-pointer hover:bg-slate-50"
                  onClick={() =>
                    setTestIds(
                      on
                        ? testIds.filter((x) => x !== t.id)
                        : [...testIds, t.id],
                    )
                  }
                >
                  <TD>
                    <input
                      type="checkbox"
                      readOnly
                      checked={on}
                      aria-label={t.name}
                      className="pointer-events-none size-3.5 accent-[#d92d20]"
                    />
                  </TD>
                  <TD className="num font-medium">{t.cpt}</TD>
                  <TD>
                    {t.name}
                    {!canOrder.has(t.id) && (
                      <span className="ml-2 text-[12px] text-accent">
                        No longer available. Remove it to submit the order.
                      </span>
                    )}
                  </TD>
                </TR>
              );
            })}
            {panel.length === 0 && (
              <TR>
                <TD colSpan={3}>
                  <EmptyState
                    compact
                    icon={ClipboardList}
                    title="No tests available"
                    body="There are no tests to order for this location yet."
                  />
                </TD>
              </TR>
            )}
          </TBody>
        </Table>
      </section>
      <section className="rounded-md border border-hairline bg-surface p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Diagnostic code</h2>
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ICD-10 code or description"
            className="pl-8"
            aria-label="Search diagnostic code"
          />
          {needle && (
            <div className="absolute inset-x-0 top-9 z-10 overflow-hidden rounded-md border border-hairline bg-surface shadow-lg">
              {hits.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCodes([...codes, c]);
                    setQ("");
                  }}
                  className="flex w-full gap-3 px-3 py-2 text-left text-[12.5px] hover:bg-slate-50"
                >
                  <span className="num w-16 shrink-0 font-semibold">
                    {c.code}
                  </span>
                  <span>{c.description}</span>
                </button>
              ))}
              {hits.length === 0 && (
                <p className="px-3 py-3 text-[12.5px] text-muted">
                  No code matches. Ask Diagone operations to add it to the
                  library.
                </p>
              )}
            </div>
          )}
        </div>
        {codes.length > 0 && (
          <div className="mt-3 max-w-xl overflow-hidden rounded-md border border-hairline">
            <Table>
              <THead>
                <TR>
                  <TH className="w-24">ICD</TH>
                  <TH>Description</TH>
                  <TH className="w-10" />
                </TR>
              </THead>
              <TBody>
                {codes.map((c) => (
                  <TR key={c.code}>
                    <TD className="num font-medium">{c.code}</TD>
                    <TD>{c.description}</TD>
                    <TD>
                      <button
                        type="button"
                        aria-label={`Remove ${c.code}`}
                        onClick={() =>
                          setCodes(codes.filter((x) => x.code !== c.code))
                        }
                        className="text-subtle hover:text-accent"
                      >
                        <X className="size-3.5" />
                      </button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
