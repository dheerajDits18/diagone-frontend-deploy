"use client";

import * as React from "react";
import {
  AlarmClock,
  ClipboardList,
  FileCheck2,
  FileClock,
  FileSignature,
  Gauge,
  Timer,
} from "lucide-react";
import { RouteLink } from "@/context/Router";
import { HBarList } from "@/components/shared/Charts";
import { KpiCard } from "@/components/shared/KpiCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { LineTabs } from "@/components/ui/tabs";
import { describeApiError } from "@/lib/api";
import { fmtStampZone, fmtUS } from "@/lib/dates";
import { fmtElapsed } from "@/lib/duration";
import { performanceApi } from "@/lib/performance-api";
import { useLoad } from "@/lib/use-load";
import type { CompanyPerformance, PerformanceDays } from "@/types/domain";
import { ChartCard, GroupTitle } from "./DashboardKit";

type Period = `${PerformanceDays}`;
const PERIODS: { value: Period; label: string }[] = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

/** The company owner's home (OP1 to OP7). Every figure comes from the API. */
export function OwnerDashboard() {
  const [period, setPeriod] = React.useState<Period>("30");
  const load = useLoad(period, () =>
    performanceApi.get(Number(period) as PerformanceDays),
  );
  return (
    <div>
      <PageHeader
        title="Dashboard"
        tabs={
          <LineTabs<Period>
            tabs={PERIODS}
            value={period}
            onChange={setPeriod}
          />
        }
      />
      {load.status === "error" ? (
        <ErrorState
          message={describeApiError(load.error)}
          onRetry={load.reload}
        />
      ) : load.data ? (
        <Figures data={load.data} />
      ) : (
        <Loading />
      )}
    </div>
  );
}

function Loading() {
  return (
    <PageBody>
      <div
        aria-busy="true"
        aria-label="Loading"
        className="grid gap-5 md:grid-cols-2 xl:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
        <Skeleton className="h-64 md:col-span-2 xl:col-span-4" />
      </div>
    </PageBody>
  );
}

const elapsed = (minutes: number | null) =>
  minutes === null ? "—" : fmtElapsed(minutes);
const signedCount = (n: number) =>
  n === 0
    ? "No reports signed in this period"
    : `${n} ${n === 1 ? "report" : "reports"} signed in this period`;

function Figures({ data }: { data: CompanyPerformance }) {
  const { orderToSigned, latestSigned, reports, ordersByClinic } = data;
  if (!orderToSigned.count && !reports.waiting && !ordersByClinic.length)
    return (
      <EmptyState
        icon={ClipboardList}
        title="Nothing to show for this period"
        body="Figures appear here once clinics submit orders and reports are signed. Try a longer period."
        className="py-24"
      />
    );
  return (
    <PageBody>
      <GroupTitle>Order to signed report</GroupTitle>
      <div className="grid gap-5 md:grid-cols-2">
        <KpiCard
          icon={Timer}
          tone="brand"
          label="Average time"
          value={elapsed(orderToSigned.averageMinutes)}
          sub={signedCount(orderToSigned.count)}
        />
        <KpiCard
          icon={Gauge}
          tone="info"
          label="Median time"
          value={elapsed(orderToSigned.medianMinutes)}
          sub={
            orderToSigned.count
              ? "Half of the reports took less time than this"
              : signedCount(0)
          }
        />
      </div>

      <GroupTitle>Reports</GroupTitle>
      <div className="grid gap-5 md:grid-cols-3">
        <KpiCard
          icon={FileSignature}
          tone="brand"
          label="Waiting for a signature"
          value={reports.waiting}
          sub="Now, including results sent back to be corrected"
        />
        <KpiCard
          icon={AlarmClock}
          tone={reports.overdue ? "danger" : "ok"}
          label="Overdue"
          value={
            <span className={reports.overdue ? "text-danger-text" : undefined}>
              {reports.overdue}
            </span>
          }
          sub="Waiting now, past the due date"
        />
        <KpiCard
          icon={FileClock}
          tone={reports.signedLate ? "warn" : "ok"}
          label="Signed late"
          value={reports.signedLate}
          sub="Signed in this period, after the due date"
        />
      </div>

      <Panel title="Overdue reports">
        {reports.overdueList.length === 0 ? (
          <EmptyState
            compact
            tone="success"
            icon={FileCheck2}
            title="No overdue reports"
          />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Order ID</TH>
                <TH>Clinic</TH>
                <TH>Due date</TH>
              </TR>
            </THead>
            <TBody>
              {reports.overdueList.map((r) => (
                <TR key={r.orderId}>
                  <TD>
                    <OrderLink id={r.orderId} number={r.orderNumber} />
                  </TD>
                  <TD>{r.clinic}</TD>
                  <TD className="num">{fmtUS(r.dueDate)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>

      <Panel title="Latest signed reports">
        {latestSigned.length === 0 ? (
          <EmptyState
            compact
            icon={FileClock}
            title="No reports signed in this period"
          />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Order ID</TH>
                <TH>Clinic</TH>
                <TH>Submitted</TH>
                <TH>Signed</TH>
                <TH className="text-right">Time taken</TH>
              </TR>
            </THead>
            <TBody>
              {latestSigned.map((r) => (
                <TR key={r.orderId}>
                  <TD>
                    <OrderLink id={r.orderId} number={r.orderNumber} />
                  </TD>
                  <TD>{r.clinic}</TD>
                  <TD className="num whitespace-nowrap">
                    {fmtStampZone(r.submittedAt)}
                  </TD>
                  <TD className="num whitespace-nowrap">
                    {fmtStampZone(r.signedAt)}
                  </TD>
                  <TD className="num whitespace-nowrap text-right">
                    {fmtElapsed(r.elapsedMinutes)}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>

      <ChartCard title="Orders by clinic">
        <p className="mb-3 text-[12px] text-muted">
          Orders submitted in this period, including cancelled ones. Drafts are
          not counted.
        </p>
        {ordersByClinic.length === 0 ? (
          <EmptyState
            compact
            icon={ClipboardList}
            title="No orders submitted in this period"
          />
        ) : (
          <HBarList
            data={ordersByClinic.map((c) => ({
              label: c.clinic,
              value: c.orders,
            }))}
          />
        )}
      </ChartCard>
    </PageBody>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-card">
      <h3 className="px-5 pb-3 pt-[1.1rem] text-base font-semibold tracking-[-0.005em] text-ink">
        {title}
      </h3>
      {children}
    </section>
  );
}

function OrderLink({ id, number }: { id: string; number: string }) {
  return (
    <RouteLink
      to={`order-${id}`}
      className="font-semibold text-primary hover:underline"
    >
      {number}
    </RouteLink>
  );
}
