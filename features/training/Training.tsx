"use client";

import * as React from "react";
import { Activity, BookOpen, CheckCircle2, Ear, FlaskConical, GraduationCap, Plus, Tablet } from "lucide-react";
import { toast } from "sonner";
import type { Course } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { CheckRow, Field, SearchInput } from "@/components/shared/Form";
import { FileDrop } from "@/components/shared/FileDrop";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { fmtLong } from "@/lib/dates";
import { cn, uid } from "@/lib/utils";

const AUDIENCES = ["Diagone Staff", "Diagone Doctor", "Diagone Technician", "Diagone Admin", "Practice Staff"];
const ROLE_AUDIENCE = { clinic: "Practice Staff", doctor: "Diagone Doctor", technician: "Diagone Technician", operations: null } as const;
const COVERS: Record<Course["cover"], { icon: React.ElementType; bg: string }> = {
  lab: { icon: FlaskConical, bg: "from-sky-500 to-cyan-400" },
  tablet: { icon: Tablet, bg: "from-[#0b6a9a] to-[#1ab2d8]" },
  ear: { icon: Ear, bg: "from-violet-500 to-fuchsia-400" },
  balance: { icon: Activity, bg: "from-emerald-500 to-teal-400" },
  none: { icon: BookOpen, bg: "from-slate-500 to-slate-400" },
};

export function Training() {
  const { role } = useAuth();
  const data = useData();
  const [q, setQ] = React.useState("");
  const [newOpen, setNewOpen] = React.useState(false);
  const [view, setView] = React.useState<Course | null>(null);
  const [done, setDone] = React.useState<string[]>([]);
  const aud = ROLE_AUDIENCE[role];
  const courses = data.courses.filter((c) => (!aud || c.audience.includes(aud)) && (!q || `${c.name} ${c.description}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div>
      <PageHeader
        title="Training"
        actions={
          role === "operations" ? (
            <Button onClick={() => setNewOpen(true)}>
              <Plus /> New Course
            </Button>
          ) : undefined
        }
      />
      <PageBody>
        <div className="flex items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search courses" className="w-64" />
          <span className="ml-auto text-[12px] text-subtle">
            {done.length} of {courses.length} completed
          </span>
        </div>
        {courses.length === 0 ? (
          <section className="rounded-md border border-hairline bg-surface">
            <EmptyState icon={GraduationCap} title="No courses" body="Courses assigned to your role will appear here." />
          </section>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {courses.map((c) => {
              const cv = COVERS[c.cover];
              return (
                <button key={c.id} type="button" onClick={() => setView(c)} className="group overflow-hidden rounded-md border border-hairline bg-surface text-left transition hover:shadow-md">
                  <div className={cn("relative grid h-32 place-items-center bg-gradient-to-br text-white", cv.bg)}>
                    <cv.icon className="size-10 opacity-90 transition group-hover:scale-110" />
                    {done.includes(c.id) && (
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="size-3" /> Completed
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 p-4">
                    <p className="text-[13.5px] font-semibold">{c.name}</p>
                    <p className="line-clamp-2 text-[12px] text-muted">{c.description}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {c.audience.map((a) => (
                        <span key={a} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-subtle">
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </PageBody>
      <Dialog open={!!view} onOpenChange={(v) => !v && setView(null)}>
        {view && (
          <DialogContent
            title={view.name}
            description={`Added ${fmtLong(view.createdAt.slice(0, 10))} · ${view.contentFile}`}
            className="max-w-2xl"
            footer={
              <>
                <Button variant="outline" onClick={() => setView(null)}>
                  Close
                </Button>
                <Button
                  disabled={done.includes(view.id)}
                  onClick={() => {
                    setDone([...done, view.id]);
                    toast.success("Course completed", { description: view.name });
                    setView(null);
                  }}
                >
                  {done.includes(view.id) ? "Completed" : "Mark as complete"}
                </Button>
              </>
            }
          >
            <div className="space-y-3">
              <div className={cn("grid aspect-video place-items-center rounded-md bg-gradient-to-br text-white", COVERS[view.cover].bg)}>
                <div className="text-center">
                  {(() => {
                    const I = COVERS[view.cover].icon;
                    return <I className="mx-auto size-12" />;
                  })()}
                  <p className="mt-2 text-[13px] font-medium">{view.contentFile.endsWith(".mp4") ? "Video lesson" : "Reading"}</p>
                </div>
              </div>
              <p className="text-[12.5px] text-muted">{view.description}</p>
            </div>
          </DialogContent>
        )}
      </Dialog>
      <NewCourseDialog open={newOpen} onOpenChange={setNewOpen} />
    </div>
  );
}

function NewCourseDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const data = useData();
  const [name, setName] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [file, setFile] = React.useState<string | null>(null);
  const [cover, setCover] = React.useState<string | null>(null);
  const [aud, setAud] = React.useState<string[]>(["Diagone Technician"]);
  const [tried, setTried] = React.useState(false);
  const errors = { name: !name.trim() ? "Course name is required." : null, file: !file ? "Upload the course content." : null, aud: !aud.length ? "Pick at least one audience." : null };
  const reset = () => {
    setName("");
    setDesc("");
    setFile(null);
    setCover(null);
    setAud(["Diagone Technician"]);
    setTried(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="New Course"
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setTried(true);
                if (Object.values(errors).some(Boolean)) return;
                data.addCourse({ id: uid("cr"), name: name.trim(), description: desc.trim(), contentFile: file!, cover: cover ? "lab" : "none", audience: aud, createdAt: "2026-12-15T09:30:00" });
                toast.success("Course added", { description: name.trim() });
                reset();
                onOpenChange(false);
              }}
            >
              Add course
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Course name" error={tried ? errors.name : null}>
            <Input value={name} onChange={(e) => setName(e.target.value)} invalid={tried && !!errors.name} />
          </Field>
          <Field label="Description" optional>
            <Textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </Field>
          <Field label="Course content" error={tried ? errors.file : null}>
            <FileDrop compact accept=".pdf,.mp4,video/mp4,application/pdf" formats="PDF or MP4" sampleName="new-course.pdf" onFile={(f) => setFile(f.name)} />
            {file && <p className="mt-1 text-[12px] text-primary">{file}</p>}
          </Field>
          <Field label="Cover image" optional>
            <FileDrop compact accept="image/*" formats="PNG or JPG" sampleName="cover.png" onFile={(f) => setCover(f.name)} />
            {cover && <p className="mt-1 text-[12px] text-primary">{cover}</p>}
          </Field>
          <Field label="Permission" error={tried ? errors.aud : null}>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {AUDIENCES.map((a) => (
                <CheckRow key={a} label={a} checked={aud.includes(a)} onChange={(v) => setAud(v ? [...aud, a] : aud.filter((x) => x !== a))} />
              ))}
            </div>
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
