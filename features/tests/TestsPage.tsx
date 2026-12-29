"use client";

import * as React from "react";
import { AlertTriangle, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { useCatalog } from "@/context/Catalog";
import { RouteLink } from "@/context/Router";
import { Toggle } from "@/components/shared/Form";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Section } from "@/components/shared/Section";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { describeApiError } from "@/lib/api";
import { testBuilderApi } from "@/lib/test-builder-api";
import { useLoad } from "@/lib/use-load";
import type { CompanyTestSummary, ReportSettings } from "@/types/domain";
import { AddTestDialog } from "./AddTestDialog";
import { TestsNav } from "./TestsNav";

/** The company's tests: what is on, which version new orders use, and what still stops an order (TB4). */
export function TestsPage() {
  const [adding, setAdding] = React.useState(false);
  const page = useLoad("tests", async () => {
    const [tests, settings] = await Promise.all([
      testBuilderApi.tests(),
      testBuilderApi.reportSettings(),
    ]);
    return { tests, settings };
  });
  const { data, mutate } = page;

  return (
    <div>
      <PageHeader
        title="Tests"
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add test
          </Button>
        }
        tabs={<TestsNav current="tests" />}
      />
      <PageBody>
        {page.status === "error" ? (
          <ErrorState
            message={describeApiError(page.error)}
            onRetry={page.reload}
          />
        ) : !data ? (
          <LoadingState />
        ) : (
          <>
            <TestsTable
              tests={data.tests}
              onChanged={(t) =>
                mutate({
                  ...data,
                  tests: data.tests.map((x) => (x.id === t.id ? t : x)),
                })
              }
            />
            <CstSetting
              settings={data.settings}
              onChanged={(settings) => mutate({ ...data, settings })}
            />
          </>
        )}
      </PageBody>
      {adding && <AddTestDialog onClose={() => setAdding(false)} />}
    </div>
  );
}

function TestsTable({
  tests,
  onChanged,
}: {
  tests: CompanyTestSummary[];
  onChanged: (test: CompanyTestSummary) => void;
}) {
  const catalog = useCatalog();
  // One change at a time: each answer replaces a row of the list as it was when the change began.
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const turn = async (t: CompanyTestSummary, isOn: boolean) => {
    setBusyId(t.id);
    try {
      onChanged(await testBuilderApi.turn(t.id, isOn));
      catalog.reload();
      toast.success(`${t.name} is ${isOn ? "on" : "off"}`, {
        description: isOn
          ? "New orders can include it."
          : "New orders can't include it. Orders already submitted keep it.",
      });
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card">
      <Table>
        <THead>
          <TR>
            <TH>Test</TH>
            <TH>Version</TH>
            <TH>Clinics</TH>
            <TH>Technicians</TH>
            <TH>On</TH>
            <TH className="w-8" />
          </TR>
        </THead>
        <TBody>
          {tests.map((t) => (
            <TR key={t.id} className="hover:bg-surface-2">
              <TD>
                <RouteLink
                  to={`tests-${t.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {t.name}
                </RouteLink>
                <p className="text-[12px] text-subtle">
                  {t.code}
                  {t.cpt && ` · CPT ${t.cpt}`} ·{" "}
                  {t.isStandard ? "Standard" : "Your own"}
                </p>
              </TD>
              <TD>
                <div className="flex flex-wrap items-center gap-1.5">
                  {t.versionNo === null ? (
                    <Pill tone="neutral">Not published</Pill>
                  ) : (
                    <span>{t.versionNo}</span>
                  )}
                  {t.hasDraft && t.versionNo !== null && (
                    <Pill tone="blue">Draft changes</Pill>
                  )}
                </div>
              </TD>
              <TD>
                <Count n={t.clinicCount} none="No clinic" warn={t.isOn} />
              </TD>
              <TD>
                <Count
                  n={t.technicianCount}
                  none="No technician"
                  warn={t.isOn}
                />
              </TD>
              <TD>
                {t.isRetired ? (
                  <span className="text-[12px] text-subtle">
                    No longer offered
                  </span>
                ) : t.versionNo === null ? (
                  <span className="text-[12px] text-subtle">
                    Publish it first
                  </span>
                ) : (
                  <Toggle
                    label={`${t.name} on`}
                    checked={t.isOn}
                    disabled={busyId !== null}
                    onChange={(on) => void turn(t, on)}
                  />
                )}
              </TD>
              <TD>
                <RouteLink
                  to={`tests-${t.id}`}
                  aria-label={`Open ${t.name}`}
                  tabIndex={-1}
                >
                  <ChevronRight className="size-4 text-subtle" />
                </RouteLink>
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </section>
  );
}

function Count({ n, none, warn }: { n: number; none: string; warn: boolean }) {
  if (n) return <>{n}</>;
  return warn ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-medium text-amber-700">
      <AlertTriangle className="size-3.5" aria-hidden /> {none}
    </span>
  ) : (
    <span className="text-subtle">{none}</span>
  );
}

function CstSetting({
  settings,
  onChanged,
}: {
  settings: ReportSettings;
  onChanged: (settings: ReportSettings) => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const set = async (cstSection: boolean) => {
    setBusy(true);
    try {
      onChanged(await testBuilderApi.setReportSettings({ cstSection }));
      toast.success(`CST section is ${cstSection ? "on" : "off"}`, {
        description: "This applies to orders submitted from now on.",
      });
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="Report settings">
      <div className="flex items-center gap-3">
        <Toggle
          label="CST section in reports"
          checked={settings.cstSection}
          disabled={busy}
          onChange={(on) => void set(on)}
        />
        <div>
          <p className="text-[13px] font-medium">CST section in reports</p>
          <p className="text-[12px] text-subtle">
            Orders already submitted keep the setting they had.
          </p>
        </div>
      </div>
    </Section>
  );
}
