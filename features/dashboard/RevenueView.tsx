"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Pagination, usePaged } from "@/components/shared/Pagination";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useLookups } from "@/lib/lookups";
import { patientName } from "@/lib/selectors";
import { fmtUS } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";

/**
 * Revenue drill-down from the dashboard: practices first, then the orders that
 * make up one practice's revenue.
 */
export function RevenueView({ practiceId }: { practiceId?: string }) {
  const data = useData();
  const L = useLookups();
  const practice = practiceId ? L.practice(practiceId) : undefined;

  const rows = React.useMemo(
    () =>
      data.practices
        .filter((p) => p.status !== "onboarding")
        .map((p, i) => {
          const orders = data.orders.filter(
            (o) => o.practiceId === p.id && o.status !== "draft",
          );
          const performed = orders.flatMap((o) =>
            o.tests
              .filter((t) => t.status === "performed")
              .map((t) => ({ o, t })),
          );
          const revenue = performed.reduce(
            (s, { t }) =>
              s +
              (p.customPanel.find((c) => c.testId === t.testId)?.price ?? 0),
            0,
          );
          // Seeded history so smaller practices still show a believable year.
          const base = [182, 96, 74, 61, 58, 43, 39, 22, 18, 12][i] ?? 10;
          return {
            practice: p,
            location: p.locations[0]?.address.city ?? "—",
            referrals: orders.length + base,
            verified:
              orders.filter(
                (o) => o.status !== "new" && o.status !== "needs_information",
              ).length + Math.round(base * 0.92),
            performed: performed.length + Math.round(base * 0.81),
            revenue: revenue + base * 18_500,
          };
        })
        .sort((a, b) => b.revenue - a.revenue),
    [data.practices, data.orders],
  );
  const paged = usePaged(rows, 10);

  if (practice) {
    const orders = data.orders.filter(
      (o) =>
        o.practiceId === practice.id &&
        o.tests.some((t) => t.status === "performed"),
    );
    return (
      <div>
        <PageHeader
          title={practice.name}
          crumbs={[
            { label: "Dashboard", to: "dashboard" },
            { label: "Revenue", to: "dashboard-revenue" },
            { label: practice.name },
          ]}
          actions={
            <Button
              variant="outline-primary"
              onClick={() => navigateTo("dashboard")}
            >
              Filter dashboard to this practice
            </Button>
          }
        />
        <PageBody>
          <section className="rounded-card border border-line-soft bg-surface shadow-card">
            <Table>
              <THead>
                <TR>
                  <TH>Order ID</TH>
                  <TH>Patient name</TH>
                  <TH>Location</TH>
                  <TH>Test date</TH>
                  <TH>Tests performed</TH>
                  <TH className="text-right">Revenue</TH>
                </TR>
              </THead>
              <TBody>
                {orders.map((o) => {
                  const done = o.tests.filter((t) => t.status === "performed");
                  const rev = done.reduce(
                    (s, t) =>
                      s +
                      (practice.customPanel.find((c) => c.testId === t.testId)
                        ?.price ?? 0),
                    0,
                  );
                  return (
                    <TR
                      key={o.id}
                      className="cursor-pointer hover:bg-surface-2"
                      onClick={() => navigateTo(`order-${o.id}`)}
                    >
                      <TD className="font-medium text-primary">
                        {o.orderNumber}
                      </TD>
                      <TD>{patientName(L.patientOf(o))}</TD>
                      <TD>{L.location(o.diagoneLocationId)?.name}</TD>
                      <TD className="num">{fmtUS(o.appointment?.date)}</TD>
                      <TD>
                        {done.map((t) => L.test(t.testId)?.code).join(", ")}
                      </TD>
                      <TD className="num text-right">{formatCurrency(rev)}</TD>
                    </TR>
                  );
                })}
                {orders.length === 0 && (
                  <TR>
                    <TD colSpan={6} className="py-10 text-center text-subtle">
                      No performed tests for this practice in the period.
                    </TD>
                  </TR>
                )}
              </TBody>
            </Table>
          </section>
        </PageBody>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Revenue"
        crumbs={[{ label: "Dashboard", to: "dashboard" }, { label: "Revenue" }]}
      />
      <PageBody>
        <section className="rounded-card border border-line-soft bg-surface shadow-card">
          <Table>
            <THead>
              <TR>
                <TH>Practice</TH>
                <TH>Location</TH>
                <TH className="text-right">Referrals</TH>
                <TH className="text-right">Insurance verification</TH>
                <TH className="text-right">Tests performed</TH>
                <TH className="text-right">Revenue</TH>
              </TR>
            </THead>
            <TBody>
              {paged.slice.map((r) => (
                <TR
                  key={r.practice.id}
                  className="cursor-pointer hover:bg-surface-2"
                  onClick={() => navigateTo(`revenue-${r.practice.id}`)}
                >
                  <TD className="font-medium text-primary">
                    {r.practice.name}
                  </TD>
                  <TD>{r.location}</TD>
                  <TD className="num text-right">{r.referrals}</TD>
                  <TD className="num text-right">{r.verified}</TD>
                  <TD className="num text-right">{r.performed}</TD>
                  <TD className="num text-right font-medium">
                    {formatCurrency(r.revenue)}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination {...paged} />
        </section>
      </PageBody>
    </div>
  );
}
