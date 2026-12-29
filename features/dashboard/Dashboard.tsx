"use client";
import { navigateTo, RouteLink } from "@/context/Router";

import * as React from "react";
import {
  CalendarCheck,
  CalendarClock,
  CalendarX,
  FileCheck2,
  FileText,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import {
  AreaChart,
  BarChart,
  Donut,
  GroupedBars,
  HBarList,
} from "@/components/shared/Charts";
import { OrderStatusPill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useLookups } from "@/lib/lookups";
import { isReportOverdue } from "@/lib/order-status";
import { patientName, scopeOrders } from "@/lib/selectors";
import { windowById } from "@/lib/scheduling";
import { DEMO_TODAY, fmtDate, fmtTime, fmtUS } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";
import {
  ChartCard,
  DashFilterBar,
  DEFAULT_FILTERS,
  filterFactor,
  GroupTitle,
  RatioCard,
  type DashFilters,
} from "./DashboardKit";

const MONTHS = ["Sep 2026", "Oct 2026", "Nov 2026", "Dec 2026"];
const sc = (n: number, f: number) => Math.max(0, Math.round(n * f));

export function Dashboard() {
  const { role } = useAuth();
  if (role === "operations") return <OpsDashboard />;
  if (role === "technician") return <TechDashboard />;
  if (role === "doctor") return <DoctorDashboard />;
  return <ClinicDashboard />;
}

/* ------------------------------------------------------------------------ */

function AnalyticsGroups({
  f,
  revenueLink,
  showMoney = true,
}: {
  f: number;
  revenueLink?: string;
  /** False leaves out revenue and what patients pay. */
  showMoney?: boolean;
}) {
  const data = useData();
  return (
    <>
      <GroupTitle>Performance</GroupTitle>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {showMoney && (
          <ChartCard
            title="Revenue"
            to={revenueLink}
            kpi={formatCurrency(sc(8169, Math.min(f, 1.4)))}
            kpiLabel="Avg out of pocket"
          >
            <BarChart
              label="Revenue by month"
              data={MONTHS.map((m, i) => ({
                label: m.slice(0, 3),
                value: sc([142000, 198000, 96000, 168000][i], f),
              }))}
              fmt={(n) => `$${Math.round(n / 1000)}k`}
            />
          </ChartCard>
        )}
        <ChartCard
          title="Appointment utilization"
          kpi={`${Math.min(96, Math.round(71 * (0.9 + (f % 0.2))))}%`}
          kpiLabel="Avg utilization"
        >
          <AreaChart
            label="Utilization this week"
            values={[38, 92, 54, 18, 61, 33, 88].map((v) => Math.min(100, v))}
            labels={["Mon", "Tue", "Wed", "Thu", "Fri", "Mon", "Tue"]}
            max={100}
          />
        </ChartCard>
        <ChartCard
          title="Activity"
          kpi={
            <span className="flex justify-center gap-8">
              <span>
                {sc(1682, f)}
                <span className="block text-[11.5px] font-normal text-muted">
                  Total referrals
                </span>
              </span>
              <span>
                {sc(1364, f)}
                <span className="block text-[11.5px] font-normal text-muted">
                  Total tests performed
                </span>
              </span>
            </span>
          }
        >
          <GroupedBars
            label="Referrals and tests performed by month"
            data={MONTHS.map((m, i) => ({
              label: m.slice(0, 3),
              values: [
                sc([380, 402, 395, 410][i], f),
                sc([300, 290, 305, 296][i], f),
              ],
            }))}
            series={[
              { name: "Referrals", color: "#1ab2d8" },
              { name: "Tests performed", color: "#2fbf71" },
            ]}
          />
        </ChartCard>
      </div>
      <GroupTitle>Orders and providers</GroupTitle>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard
          title="Cancellation reasons"
          kpi={sc(332, f)}
          kpiLabel="Total cancellation"
        >
          <Donut
            label="Cancellation reasons"
            data={[
              { label: "Insurance denied", value: 34 },
              { label: "Patient request", value: 26 },
              { label: "No show", value: 18 },
              { label: "Rescheduled", value: 14 },
              { label: "Other", value: 8 },
            ]}
          />
        </ChartCard>
        {showMoney && (
          <ChartCard
            title="Avg out of pocket"
            kpi={formatCurrency(8169)}
            kpiLabel="Avg out of pocket"
          >
            <BarChart
              label="Average out of pocket by month"
              data={MONTHS.map((m, i) => ({
                label: m.slice(0, 3),
                value: [42, 71, 36, 58][i],
              }))}
              fmt={(n) => `$${Math.round(n)}`}
            />
          </ChartCard>
        )}
        <ChartCard
          title="Top ordering providers"
          kpi={sc(1767, f)}
          kpiLabel="Total orders"
        >
          <HBarList
            data={[
              ...data.providers.map((p, i) => ({
                label: p.name,
                value: sc([136, 128, 110, 96, 71][i] ?? 60, Math.min(f, 1)),
              })),
              { label: "Dr. Ronald Richards", value: sc(69, Math.min(f, 1)) },
              { label: "Dr. Theresa Webb", value: sc(102, Math.min(f, 1)) },
            ]}
          />
        </ChartCard>
      </div>
      <GroupTitle>Insurance and patients</GroupTitle>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard
          title="Insurance verification"
          kpi={sc(1665, f)}
          kpiLabel="Total insurance verification"
        >
          <BarChart
            label="Insurance verifications by month"
            color="#4b8ef5"
            data={MONTHS.map((m, i) => ({
              label: m.slice(0, 3),
              value: sc([420, 690, 300, 520][i], f),
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Patient age"
          kpi={sc(1665, f)}
          kpiLabel="Patients tested"
        >
          <Donut
            label="Patient age"
            data={[
              { label: "60+", value: 48, color: "#1ab2d8" },
              { label: "40-59", value: 22, color: "#2fbf71" },
              { label: "20-39", value: 30, color: "#9b8afb" },
            ]}
          />
        </ChartCard>
        <ChartCard
          title="Top insurance providers"
          kpi={sc(1665, f)}
          kpiLabel="Total orders"
        >
          <BarChart
            label="Orders by insurance provider"
            color="#4b8ef5"
            data={[
              { label: "BCBS", value: sc(460, f) },
              { label: "Medicare", value: sc(710, f) },
              { label: "Aetna", value: sc(320, f) },
              { label: "UHC", value: sc(530, f) },
            ]}
          />
        </ChartCard>
      </div>
    </>
  );
}

/** Also for the owner, the lab's specialist and custom roles: each sees only the cards their permissions allow. */
function OpsDashboard() {
  const { can } = useAuth();
  const data = useData();
  const [filters, setFilters] = React.useState<DashFilters>(DEFAULT_FILTERS);
  const f = filterFactor(filters);
  const toVerify = data.orders.filter(
    (o) =>
      ["new", "insurance_verified", "scheduled"].includes(o.status) && o.hold,
  );
  const verified = toVerify.filter((o) => o.status !== "new").length;
  const rescheduled = data.orders.filter((o) =>
    o.appointmentHistory?.some((h) => h.status === "rescheduled"),
  ).length;
  return (
    <div>
      <PageHeader title="Dashboard" />
      <DashFilterBar value={filters} onApply={setFilters} />
      <PageBody>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <RatioCard
            title="Completed verification"
            eyebrow="Completed"
            value={verified}
            total={toVerify.length}
            caption="Insurance verification"
            to="orders"
          />
          <RatioCard
            title="# of rescheduled appointments"
            eyebrow="Rescheduled"
            value={rescheduled + 12}
            total={20 + rescheduled}
            caption="Appointments"
            to="schedule"
          />
          {can("booking:confirm") && (
            <ChartCard
              title="Total calls made"
              kpi={sc(2675, Math.min(f, 1))}
              kpiLabel="Total calls"
            >
              <BarChart
                label="Calls per day"
                color="#4b8ef5"
                data={["Dec 9", "Dec 10", "Dec 11", "Dec 14", "Dec 15"].map(
                  (d, i) => ({ label: d, value: [420, 690, 300, 520, 360][i] }),
                )}
              />
            </ChartCard>
          )}
          {can("intake:manage") && (
            <RatioCard
              title="Fax inbox"
              eyebrow="To process"
              value={
                data.intake.filter(
                  (i) => i.status === "new" || i.status === "in_review",
                ).length
              }
              total={data.intake.filter((i) => i.status !== "deleted").length}
              caption="Faxes and emails"
              to="fax"
            />
          )}
        </div>
        <AnalyticsGroups
          f={f}
          revenueLink="dashboard-revenue"
          showMoney={can("billing:manage")}
        />
      </PageBody>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function ClinicDashboard() {
  const { role, def } = useAuth();
  const data = useData();
  const L = useLookups();
  const [filters, setFilters] = React.useState<DashFilters>(DEFAULT_FILTERS);
  const f = filterFactor({ ...filters, practice: "all" }) * 0.2;
  const mine = scopeOrders(data.orders, role, def);
  const upcoming = mine
    .filter(
      (o) =>
        o.appointment &&
        o.appointment.date >= DEMO_TODAY &&
        ["new", "insurance_verified", "scheduled"].includes(o.status),
    )
    .sort((a, b) =>
      (a.appointment!.date + a.appointment!.windowId).localeCompare(
        b.appointment!.date + b.appointment!.windowId,
      ),
    );
  const todays = mine.filter((o) => o.appointment?.date === DEMO_TODAY);
  const reportsReady = mine.filter((o) =>
    ["result_finalized", "delivered", "closed"].includes(o.status),
  ).length;
  return (
    <div>
      <PageHeader
        title="Dashboard"
        actions={
          <Button onClick={() => navigateTo("new-order")}>
            Create patient order
          </Button>
        }
      />
      <DashFilterBar
        value={filters}
        onApply={setFilters}
        showPractice={false}
      />
      <PageBody>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <RatioCard
            title="Today's appointments"
            eyebrow="Completed"
            value={
              todays.filter((o) => o.appointment?.status === "completed").length
            }
            total={todays.length}
            caption="Appointments today"
            to="schedule"
          />
          <RatioCard
            title="Insurance"
            eyebrow="Verified"
            value={
              mine.filter(
                (o) =>
                  o.status !== "new" &&
                  o.status !== "draft" &&
                  o.status !== "needs_information",
              ).length
            }
            total={mine.filter((o) => o.status !== "draft").length}
            caption="Orders with insurance verified"
            to="orders"
          />
          <RatioCard
            title="Final reports"
            eyebrow="Delivered"
            value={reportsReady}
            total={mine.filter((o) => o.results).length}
            caption="Reports for tested patients"
            to="orders"
          />
          <ChartCard
            title="Orders placed"
            kpi={mine.length + sc(140, f)}
            kpiLabel="Orders this period"
          >
            <BarChart
              label="Orders by month"
              data={MONTHS.map((m, i) => ({
                label: m.slice(0, 3),
                value: [38, 44, 41, mine.length + 30][i],
              }))}
            />
          </ChartCard>
        </div>
        <section className="rounded-md border border-hairline bg-surface">
          <div className="flex items-center justify-between px-4 py-3">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold">
              <CalendarClock className="size-4 text-primary" /> Upcoming
              appointments
            </h3>
            <RouteLink
              to="schedule"
              className="text-[12px] font-medium text-primary hover:underline"
            >
              Open schedule
            </RouteLink>
          </div>
          <Table>
            <THead>
              <TR>
                <TH>Order ID</TH>
                <TH>Patient</TH>
                <TH>Appointment</TH>
                <TH>Location</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <TBody>
              {upcoming.slice(0, 6).map((o) => (
                <TR
                  key={o.id}
                  className="cursor-pointer hover:bg-slate-50"
                  onClick={() => navigateTo(`order-${o.id}`)}
                >
                  <TD className="font-semibold">{o.orderNumber}</TD>
                  <TD>{patientName(L.patientOf(o))}</TD>
                  <TD className="num">
                    {fmtDate(o.appointment!.date)} ·{" "}
                    {fmtTime(windowById(o.appointment!.windowId)!.start)}
                  </TD>
                  <TD>{L.location(o.diagoneLocationId)?.name}</TD>
                  <TD>
                    <OrderStatusPill order={o} />
                  </TD>
                </TR>
              ))}
              {upcoming.length === 0 && (
                <TR>
                  <TD colSpan={5}>
                    <EmptyState
                      compact
                      icon={CalendarX}
                      title="No upcoming appointments"
                      body="Booked tests will be listed here."
                    />
                  </TD>
                </TR>
              )}
            </TBody>
          </Table>
        </section>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <ChartCard
            title="Activity"
            kpi={
              <span className="flex justify-center gap-8">
                <span>
                  {sc(168, 1)}
                  <span className="block text-[11.5px] font-normal text-muted">
                    Referrals
                  </span>
                </span>
                <span>
                  {sc(136, 1)}
                  <span className="block text-[11.5px] font-normal text-muted">
                    Tests performed
                  </span>
                </span>
              </span>
            }
          >
            <GroupedBars
              label="Referrals and tests by month"
              data={MONTHS.map((m, i) => ({
                label: m.slice(0, 3),
                values: [[38, 44, 41, 45][i], [30, 36, 33, 37][i]],
              }))}
              series={[
                { name: "Referrals", color: "#1ab2d8" },
                { name: "Tests performed", color: "#2fbf71" },
              ]}
            />
          </ChartCard>
          <ChartCard
            title="Top ordering providers"
            kpi={mine.length}
            kpiLabel="Orders"
          >
            <HBarList
              data={data.providers
                .filter((p) => p.practiceId === def.persona.scopeId)
                .map((p) => ({
                  label: p.name,
                  value: mine.filter((o) => o.referringProviderId === p.id)
                    .length,
                }))}
            />
          </ChartCard>
          <ChartCard
            title="Cancellation reasons"
            kpi={mine.filter((o) => o.status === "cancelled").length + 6}
            kpiLabel="Total cancellation"
          >
            <Donut
              label="Cancellation reasons"
              data={[
                { label: "Insurance denied", value: 3 },
                { label: "Patient request", value: 2 },
                { label: "No show", value: 2 },
              ]}
            />
          </ChartCard>
        </div>
      </PageBody>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function TechDashboard() {
  const { role, def } = useAuth();
  const data = useData();
  const L = useLookups();
  const mine = scopeOrders(data.orders, role, def);
  const today = mine
    .filter((o) => o.appointment?.date === DEMO_TODAY)
    .sort((a, b) =>
      a.appointment!.windowId.localeCompare(b.appointment!.windowId),
    );
  const done = today.filter(
    (o) =>
      o.results?.submittedAt ||
      [
        "pending_result",
        "report_in_progress",
        "result_finalized",
        "delivered",
        "closed",
      ].includes(o.status),
  ).length;
  const total = today.length + 4;
  return (
    <div>
      <PageHeader title="Dashboard" />
      <PageBody>
        <div className="grid gap-4 md:grid-cols-3">
          <RatioCard
            title="Today's appointments"
            eyebrow="Completed"
            value={done + 4}
            total={total}
            caption="Completed today's appointments"
            to="schedule"
          />
          <ChartCard
            title="Daily patients submitted"
            kpi={12}
            kpiLabel="Average patients submitted"
          >
            <BarChart
              label="Patients submitted per day"
              color="#4b8ef5"
              data={["Wed", "Thu", "Fri", "Mon", "Tue"].map((d, i) => ({
                label: d,
                value: [10, 14, 9, 13, done + 4][i],
              }))}
            />
          </ChartCard>
          <ChartCard
            title="Monthly patients submitted"
            kpi={162}
            kpiLabel="Average monthly patients submitted"
          >
            <BarChart
              label="Patients submitted per month"
              color="#4b8ef5"
              data={MONTHS.map((m, i) => ({
                label: m.slice(0, 3),
                value: [148, 171, 158, 96][i],
              }))}
            />
          </ChartCard>
        </div>
        <section className="rounded-md border border-hairline bg-surface">
          <div className="px-4 py-3">
            <h3 className="text-[13px] font-semibold">
              Today&apos;s appointments
            </h3>
            <p className="text-[12px] text-subtle">
              Click an appointment to open its order and perform the tests.
            </p>
          </div>
          <Table>
            <THead>
              <TR>
                <TH>Time</TH>
                <TH>Order ID</TH>
                <TH>Patient</TH>
                <TH>Tests</TH>
                <TH>Location</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <TBody>
              {today.map((o) => (
                <TR
                  key={o.id}
                  className="cursor-pointer hover:bg-slate-50"
                  onClick={() => navigateTo(`order-${o.id}`)}
                >
                  <TD className="num font-semibold">
                    {fmtTime(windowById(o.appointment!.windowId)!.start)}
                  </TD>
                  <TD>{o.orderNumber}</TD>
                  <TD>{patientName(L.patientOf(o))}</TD>
                  <TD>
                    {o.tests.map((t) => L.test(t.testId)?.code).join(", ")}
                  </TD>
                  <TD>{L.location(o.diagoneLocationId)?.name}</TD>
                  <TD>
                    <OrderStatusPill order={o} />
                  </TD>
                </TR>
              ))}
              {today.length === 0 && (
                <TR>
                  <TD colSpan={6}>
                    <EmptyState
                      compact
                      icon={CalendarCheck}
                      title="No appointments today"
                      body="A quiet day. Today's tests will appear here."
                    />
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

/* ------------------------------------------------------------------------ */

function DoctorDashboard() {
  const { role, def } = useAuth();
  const data = useData();
  const L = useLookups();
  const mine = scopeOrders(data.orders, role, def);
  const toDo = mine
    .filter(
      (o) => o.status === "pending_result" || o.status === "report_in_progress",
    )
    .sort((a, b) =>
      (a.results?.dueDate ?? "").localeCompare(b.results?.dueDate ?? ""),
    );
  const finalized = mine.filter((o) =>
    ["result_finalized", "delivered", "closed"].includes(o.status),
  ).length;
  return (
    <div>
      <PageHeader
        title="Dashboard"
        actions={
          <Button onClick={() => navigateTo("new-order")}>
            Create patient order
          </Button>
        }
      />
      <PageBody>
        <div className="grid gap-4 md:grid-cols-3">
          <RatioCard
            title="Reports to finalize"
            eyebrow="Overdue"
            value={toDo.filter(isReportOverdue).length}
            total={toDo.length}
            caption="Reports waiting for your diagnosis"
            to="orders"
          />
          <ChartCard
            title="Daily reports finalized"
            kpi={finalized}
            kpiLabel="Finalized this month"
          >
            <BarChart
              label="Reports finalized per day"
              color="#4b8ef5"
              data={["Wed", "Thu", "Fri", "Mon", "Tue"].map((d, i) => ({
                label: d,
                value: [3, 5, 2, 4, 1][i],
              }))}
            />
          </ChartCard>
          <ChartCard
            title="Monthly reports finalized"
            kpi={42}
            kpiLabel="Average per month"
          >
            <BarChart
              label="Reports finalized per month"
              color="#4b8ef5"
              data={MONTHS.map((m, i) => ({
                label: m.slice(0, 3),
                value: [38, 47, 41, finalized + 12][i],
              }))}
            />
          </ChartCard>
        </div>
        <section className="rounded-md border border-hairline bg-surface">
          <div className="flex items-center justify-between px-4 py-3">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold">
              <FileText className="size-4 text-primary" /> Reports waiting for
              diagnosis
            </h3>
            <RouteLink
              to="orders"
              className="text-[12px] font-medium text-primary hover:underline"
            >
              All orders
            </RouteLink>
          </div>
          <Table>
            <THead>
              <TR>
                <TH>Order ID</TH>
                <TH>Patient</TH>
                <TH>Test performed date</TH>
                <TH>Due date</TH>
                <TH>Status</TH>
                <TH className="text-right">Report</TH>
              </TR>
            </THead>
            <TBody>
              {toDo.map((o) => (
                <TR key={o.id}>
                  <TD className="font-semibold">{o.orderNumber}</TD>
                  <TD>{patientName(L.patientOf(o))}</TD>
                  <TD className="num">{fmtUS(o.appointment?.date)}</TD>
                  <TD className="num">{fmtUS(o.results?.dueDate)}</TD>
                  <TD>
                    <OrderStatusPill order={o} />
                  </TD>
                  <TD className="text-right">
                    <Button
                      size="sm"
                      variant="outline-primary"
                      onClick={() => navigateTo(`diagnosis-${o.id}`)}
                    >
                      Finalize
                    </Button>
                  </TD>
                </TR>
              ))}
              {toDo.length === 0 && (
                <TR>
                  <TD colSpan={6}>
                    <EmptyState
                      compact
                      tone="success"
                      icon={FileCheck2}
                      title="No reports waiting"
                      body="Results appear here once a technician submits them."
                    />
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
