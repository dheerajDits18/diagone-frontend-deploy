"use client";

import * as React from "react";
import {
  ClipboardList,
  FileSearch,
  Plus,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import type { Icd10Code } from "@/types/domain";
import { useCatalog } from "@/context/Catalog";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/shared/Form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Avatar,
  Placeholder,
  StepCard,
  TickBox,
  tileClass,
} from "./WizardChrome";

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
      <StepCard
        icon={Stethoscope}
        title="Referral"
        description="Who requested this order, and for which practice location."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Requested by">
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                {providers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <span className="inline-flex items-center gap-2">
                      <Avatar name={p.name} className="size-5 text-[9px]" />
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
      </StepCard>

      <StepCard
        icon={ClipboardList}
        title="Custom panel"
        description="The tests this practice can order. Tap a test to add or remove it."
        actions={
          <>
            <Badge tone={testIds.length ? "teal" : "neutral"}>
              {testIds.length} selected
            </Badge>
            {offered.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setTestIds(allChecked ? [] : offered.map((t) => t.id))
                }
                aria-pressed={allChecked}
              >
                <TickBox on={allChecked} />
                Select all
              </Button>
            )}
          </>
        }
      >
        {panel.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {panel.map((t) => {
              const on = testIds.includes(t.id);
              const gone = !canOrder.has(t.id);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setTestIds(
                        on
                          ? testIds.filter((x) => x !== t.id)
                          : [...testIds, t.id],
                      )
                    }
                    className={cn(
                      tileClass(on),
                      "flex h-full items-start gap-3",
                      gone && "border-danger/40",
                    )}
                    aria-pressed={on}
                  >
                    <span className="pt-0.5">
                      <TickBox on={on} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="num block text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle">
                        CPT {t.cpt}
                      </span>
                      <span className="mt-0.5 block text-[13px] font-semibold text-ink">
                        {t.name}
                      </span>
                      {gone && (
                        <span className="mt-1 block text-[12px] text-accent">
                          No longer available. Remove it to submit the order.
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            compact
            icon={ClipboardList}
            title="No tests available"
            body="There are no tests to order for this location yet."
          />
        )}
      </StepCard>

      <StepCard
        icon={FileSearch}
        title="Diagnostic codes"
        description="Add at least one ICD-10 code that explains why the tests are needed."
        actions={
          codes.length > 0 ? (
            <Badge tone="teal">
              {codes.length} {codes.length === 1 ? "code" : "codes"}
            </Badge>
          ) : undefined
        }
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ICD-10 code or description"
            className="pl-9"
            aria-label="Search diagnostic code"
          />
          {needle && (
            <div className="absolute inset-x-0 top-11 z-10 max-h-80 overflow-auto rounded-ctl border border-hairline bg-surface p-1 shadow-pop">
              {hits.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCodes([...codes, c]);
                    setQ("");
                  }}
                  className="flex w-full items-center gap-3 rounded-ctl-sm px-3 py-2 text-left text-[13px] text-ink hover:bg-primary-soft hover:text-primary-text"
                >
                  <span className="num w-16 shrink-0 font-semibold">
                    {c.code}
                  </span>
                  <span className="min-w-0 flex-1">{c.description}</span>
                  <Plus className="size-3.5 shrink-0 text-subtle" aria-hidden />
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
        {codes.length > 0 ? (
          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {codes.map((c) => (
              <li
                key={c.code}
                className="flex items-center gap-3 rounded-ctl border border-hairline bg-surface-2/60 px-3 py-2.5"
              >
                <span className="num rounded-ctl-sm bg-primary-soft px-2 py-0.5 text-[12px] font-semibold text-primary-text">
                  {c.code}
                </span>
                <span className="min-w-0 flex-1 text-[13px] text-ink">
                  {c.description}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${c.code}`}
                  onClick={() =>
                    setCodes(codes.filter((x) => x.code !== c.code))
                  }
                  className="text-subtle hover:text-accent"
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <Placeholder
            className="mt-4"
            icon={FileSearch}
            title="No codes added yet"
            body="Search above and pick a code to add it."
          />
        )}
      </StepCard>
    </div>
  );
}
