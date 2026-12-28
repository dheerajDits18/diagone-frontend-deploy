"use client";

import * as React from "react";
import { Eye } from "lucide-react";
import { useCatalog } from "@/context/Catalog";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Banner, Section } from "@/components/shared/Section";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { RailTabs } from "@/components/ui/tabs";
import { describeApiError } from "@/lib/api";
import { fmtStamp } from "@/lib/dates";
import { testBuilderApi } from "@/lib/test-builder-api";
import { useLoad } from "@/lib/use-load";
import type {
  CompanyTest,
  PublishedTestVersion,
  Question,
  TestAvailability,
  TestContent,
} from "@/types/domain";
import { AvailabilitySection } from "./AvailabilitySection";
import {
  DetailsSection,
  HistorySection,
  PreparationSection,
} from "./ContentSections";
import { DraftActions } from "./DraftActions";
import { Problems } from "./Problems";
import { ReportBuilder } from "./report-builder/ReportBuilder";
import { QuestionListEditor } from "./QuestionListEditor";
import { TestPreview } from "./TestPreview";
import { UnsavedGuard } from "./UnsavedGuard";
import { ValuesEditor } from "./ValuesEditor";
import { sameContent, useDraftEditor } from "./useDraftEditor";

const MAX_QUESTIONS = 60;
const SECTIONS = [
  { value: "details", label: "Details" },
  { value: "questions", label: "Questions" },
  { value: "history", label: "Medical history" },
  { value: "values", label: "Values and limits" },
  { value: "preparation", label: "Preparation" },
  { value: "report", label: "Report template" },
  { value: "availability", label: "Clinics and technicians" },
  { value: "versions", label: "Versions" },
] as const;
type SectionId = (typeof SECTIONS)[number]["value"];

/** Where a problem the API found can be fixed. */
function sectionOf(field: string): SectionId {
  if (field.startsWith("questions")) return "questions";
  if (field.startsWith("values")) return "values";
  if (field.startsWith("report")) return "report";
  return field === "historyQuestionIds" ? "history" : "details";
}

const contentOf = ({
  name,
  cpt,
  description,
  testingPrompt,
  profile,
}: TestContent): TestContent => ({
  name,
  cpt,
  description,
  testingPrompt,
  profile,
});

/** Leaves out ticked questions the company's list no longer has: they could not be seen or unticked. */
function withKnownHistory(t: TestContent, history: Question[]): TestContent {
  const historyQuestionIds = t.profile.historyQuestionIds.filter((id) =>
    history.some((q) => q.id === id),
  );
  return { ...t, profile: { ...t.profile, historyQuestionIds } };
}

/** Opens one test: its draft, clinics, technicians and past versions (TB4). */
export function TestEditorPage({ id }: { id: string }) {
  const page = useLoad(`test:${id}`, async () => {
    const [test, history] = await Promise.all([
      testBuilderApi.test(id),
      testBuilderApi.history(),
    ]);
    return { test, history: history.questions };
  });
  const { data, mutate } = page;
  if (data)
    return (
      <TestEditor
        test={data.test}
        history={data.history}
        onSaved={(test) => mutate({ ...data, test })}
        onReload={page.reload}
      />
    );
  return (
    <div>
      <PageHeader
        title="Test"
        crumbs={[{ label: "Tests", to: "tests" }, { label: "Test" }]}
      />
      <PageBody>
        {page.status === "error" ? (
          <ErrorState
            message={describeApiError(page.error)}
            onRetry={page.reload}
          />
        ) : (
          <LoadingState />
        )}
      </PageBody>
    </div>
  );
}

function TestEditor({
  test,
  history,
  onSaved,
  onReload,
}: {
  test: CompanyTest;
  history: Question[];
  onSaved: (test: CompanyTest) => void;
  onReload: () => void;
}) {
  const catalog = useCatalog();
  // A test always has a draft or a version: a new one starts as a draft.
  const stored = contentOf(test.draft ?? test.versions[0]);
  const editor = useDraftEditor<CompanyTest, TestContent>({
    item: test,
    stored,
    start: withKnownHistory(stored, history),
    save: (content, savedAt) =>
      testBuilderApi.saveDraft(test.id, content, savedAt),
    publish: (savedAt) => testBuilderApi.publish(test.id, savedAt),
    onSaved,
  });
  const { content, setContent } = editor;
  const [section, setSection] = React.useState<SectionId>("details");
  const [availability, setAvailability] = React.useState(test.availability);
  const [preview, setPreview] = React.useState<{
    title: string;
    content: TestContent;
  } | null>(null);

  const availabilityDirty = !sameContent(availability, test.availability);
  const problems = test.draft?.problems ?? [];
  const name = content.name.trim() || test.code;
  const isLive = test.versionNo !== null && test.isOn;
  const missing = [
    ...(test.clinicCount ? [] : ["No clinic can order it."]),
    ...(test.technicianCount ? [] : ["No technician can perform it."]),
  ];

  const saveAvailability = async () => {
    try {
      const next = await testBuilderApi.setAvailability(test.id, {
        clinics: availability.clinics
          .filter((c) => c.isListed)
          .map(({ practiceId, price }) => ({ practiceId, price })),
        technicianIds: availability.technicians
          .filter((t) => t.canPerform)
          .map((t) => t.technicianId),
      });
      // Not the draft that came along: if someone else has saved one, the next save must still say so.
      onSaved({
        ...test,
        availability: next.availability,
        clinicCount: next.clinicCount,
        technicianCount: next.technicianCount,
      });
      setAvailability(next.availability);
      catalog.reload();
      return true;
    } catch {
      // The API client has already toasted the failure.
      return false;
    }
  };

  const props = { content, onChange: setContent, problems };
  return (
    <div>
      <UnsavedGuard when={editor.isDirty || availabilityDirty} />
      <PageHeader
        title={name}
        crumbs={[{ label: "Tests", to: "tests" }, { label: test.code }]}
        meta={
          <>
            <Pill tone="neutral">
              {test.versionNo === null
                ? "Not published"
                : `Version ${test.versionNo}`}
            </Pill>
            {(test.draft || editor.isDirty) && (
              <Pill tone="blue">
                {editor.isDirty ? "Unsaved changes" : "Draft"}
              </Pill>
            )}
            {test.versionNo !== null && !test.isOn && (
              <Pill tone="amber">
                {test.isRetired ? "No longer offered" : "Off"}
              </Pill>
            )}
          </>
        }
        actions={
          <>
            <Button
              variant="ghost"
              onClick={() => setPreview({ title: `Preview: ${name}`, content })}
            >
              <Eye /> Preview test
            </Button>
            <DraftActions
              editor={editor}
              hasDraft={!!test.draft}
              what={name}
              onProblems={(p) => setSection(sectionOf(p.field))}
              onPublished={catalog.reload}
              onReload={onReload}
            />
          </>
        }
      />
      <PageBody>
        <Problems
          problems={problems}
          onOpen={(p) => setSection(sectionOf(p.field))}
        />
        {isLive && missing.length > 0 && (
          <Banner
            tone="warning"
            title={missing.join(" ")}
            actions={
              section !== "availability" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSection("availability")}
                >
                  Choose clinics and technicians
                </Button>
              )
            }
          />
        )}
        <div className="flex flex-col gap-4 lg:flex-row">
          <RailTabs<SectionId>
            tabs={SECTIONS.map((s) => ({ ...s }))}
            value={section}
            onChange={setSection}
          />
          <Section
            title={SECTIONS.find((s) => s.value === section)!.label}
            className="min-w-0 flex-1"
          >
            {section === "details" && <DetailsSection {...props} />}
            {section === "questions" && (
              <QuestionListEditor
                questions={content.profile.questions}
                onChange={(questions) =>
                  setContent({
                    ...content,
                    profile: { ...content.profile, questions },
                  })
                }
                saved={stored.profile.questions}
                problems={problems}
                max={MAX_QUESTIONS}
                empty="Add anything the technician must ask or note for this test only. Medical history questions have their own section."
              />
            )}
            {section === "history" && (
              <HistorySection {...props} history={history} />
            )}
            {section === "values" && (
              <ValuesEditor
                values={content.profile.values}
                onChange={(values) =>
                  setContent({
                    ...content,
                    profile: { ...content.profile, values },
                  })
                }
                saved={stored.profile.values}
                problems={problems.filter((p) => p.field.startsWith("values"))}
              />
            )}
            {section === "preparation" && <PreparationSection {...props} />}
            {section === "report" && (
              <ReportBuilder {...props} testId={test.id} onOpen={setSection} />
            )}
            {section === "availability" && (
              <AvailabilitySection
                value={availability}
                onChange={(next: TestAvailability) => setAvailability(next)}
                isDirty={availabilityDirty}
                onSave={saveAvailability}
              />
            )}
            {section === "versions" && (
              <Versions
                versions={test.versions}
                onView={(v) =>
                  setPreview({
                    title: `${v.name}, version ${v.versionNo}`,
                    content: v,
                  })
                }
              />
            )}
          </Section>
        </div>
      </PageBody>
      {preview && (
        <TestPreview
          {...preview}
          testId={test.id}
          history={history}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

function Versions({
  versions,
  onView,
}: {
  versions: PublishedTestVersion[];
  onView: (version: PublishedTestVersion) => void;
}) {
  if (!versions.length)
    return (
      <p className="text-[12.5px] text-subtle">
        This test has never been published.
      </p>
    );
  return (
    <Table>
      <THead>
        <TR>
          <TH>Version</TH>
          <TH>Published</TH>
          <TH>By</TH>
          <TH className="w-8" />
        </TR>
      </THead>
      <TBody>
        {versions.map((v, i) => (
          <TR key={v.id}>
            <TD>
              <div className="flex items-center gap-2">
                {v.versionNo}
                {i === 0 && <Pill tone="emerald">New orders use this</Pill>}
              </div>
            </TD>
            <TD>{fmtStamp(v.publishedAt)}</TD>
            <TD>{v.isStandard ? "Diagone standard" : v.publishedBy}</TD>
            <TD>
              <Button
                variant="outline"
                size="sm"
                aria-label={`View version ${v.versionNo}`}
                onClick={() => onView(v)}
              >
                View
              </Button>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
