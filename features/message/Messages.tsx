"use client";
import { RouteLink } from "@/context/Router";


import * as React from "react";
import { ArrowLeft, Mail, PenSquare, Send } from "lucide-react";
import { toast } from "sonner";
import type { MessageThread } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader } from "@/components/shared/PageHeader";
import { Field, SearchInput } from "@/components/shared/Form";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtStamp, timeAgo } from "@/lib/dates";
import { cn, initials } from "@/lib/utils";

export function Messages() {
  const { role, def } = useAuth();
  const data = useData();
  const [q, setQ] = React.useState("");
  const threads = data.threads.filter((t) => t.audience.includes(role) && (!q || `${t.subject} ${t.counterpart}`.toLowerCase().includes(q.toLowerCase())));
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [composeOpen, setComposeOpen] = React.useState(false);
  const active = data.threads.find((t) => t.id === activeId);

  const open = (t: MessageThread) => {
    setActiveId(t.id);
    if (t.unread) data.markThreadRead(t.id);
  };

  return (
    <div className="flex h-[calc(100vh-44px)] flex-col">
      <PageHeader
        title="Message"
        actions={
          <Button onClick={() => setComposeOpen(true)}>
            <PenSquare className="!size-3.5" /> New message
          </Button>
        }
      />
      <div className="flex min-h-0 flex-1">
        <aside className={cn("w-full shrink-0 flex-col border-r border-hairline bg-surface md:flex md:w-80", active ? "hidden" : "flex")}>
          <div className="border-b border-hairline p-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search messages" />
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {threads.map((t) => {
              const last = t.messages.at(-1)!;
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => open(t)} className={cn("flex w-full gap-3 border-b border-hairline px-3 py-3 text-left transition hover:bg-slate-50", t.id === activeId && "bg-primary-soft")}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e0e7ff] text-[11px] font-semibold text-[#4f46e5]">{initials(t.counterpart)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate text-[12.5px]", t.unread ? "font-semibold" : "font-medium")}>{t.counterpart}</span>
                        <span className="ml-auto shrink-0 text-[10.5px] text-subtle">{timeAgo(last.at)}</span>
                      </span>
                      <span className="block truncate text-[12px] text-ink">{t.subject}</span>
                      <span className="block truncate text-[11.5px] text-subtle">{last.body}</span>
                    </span>
                    {t.unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
            {threads.length === 0 && <li className="p-6 text-center text-[12.5px] text-subtle">No conversations.</li>}
          </ul>
        </aside>
        <section className={cn("min-w-0 flex-1 flex-col bg-canvas md:flex", active ? "flex" : "hidden")}>
          {active ? <Conversation thread={active} me={def.persona.name} isOps={role === "operations"} onBack={() => setActiveId(null)} /> : <EmptyState icon={Mail} title="Select a conversation" body="Messages with practices, patients and your team appear here." className="m-auto" />}
        </section>
      </div>
      <ComposeDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        onSent={(id) => {
          setActiveId(id);
        }}
      />
    </div>
  );
}

function Conversation({ thread, me, isOps, onBack }: { thread: MessageThread; me: string; isOps: boolean; onBack: () => void }) {
  const data = useData();
  const [body, setBody] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [thread.messages.length]);
  const send = () => {
    if (!body.trim()) return;
    data.sendMessage(thread.id, body.trim());
    setBody("");
  };
  return (
    <>
      <div className="flex items-center gap-3 border-b border-hairline bg-surface px-4 py-3">
        <Button size="icon-sm" variant="ghost" className="md:hidden" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold">{thread.subject}</p>
          <p className="text-[11.5px] text-subtle">
            {thread.counterpart} · {thread.counterpartKind === "patient" ? "Patient" : thread.counterpartKind === "practice" ? "Practice" : "Team"}
            {thread.orderId && (
              <>
                {" · "}
                <RouteLink to={`order-${thread.orderId}`} className="text-primary hover:underline">
                  {thread.orderId}
                </RouteLink>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {thread.messages.map((m) => {
          const mine = m.from === me || (isOps && m.from === "Diagone");
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[75%] rounded-lg px-3 py-2 text-[12.5px] shadow-xs", mine ? "bg-primary text-white" : "border border-hairline bg-surface")}>
                {!mine && <p className="mb-0.5 text-[11px] font-semibold text-primary">{m.from}</p>}
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className={cn("mt-1 text-right text-[10px]", mine ? "text-white/70" : "text-subtle")}>{fmtStamp(m.at)}</p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form
        className="flex items-end gap-2 border-t border-hairline bg-surface p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <Textarea
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Write a message. Enter to send, Shift+Enter for a new line."
          className="flex-1"
          aria-label="Message"
        />
        <Button type="submit" disabled={!body.trim()}>
          <Send className="!size-3.5" /> Send
        </Button>
      </form>
    </>
  );
}

function ComposeDialog({ open, onOpenChange, onSent }: { open: boolean; onOpenChange: (v: boolean) => void; onSent: (id: string) => void }) {
  const { role } = useAuth();
  const data = useData();
  const recipients =
    role === "operations"
      ? [...data.practices.filter((p) => p.status === "active").map((p) => ({ value: p.name, label: p.name, kind: "practice" as const })), { value: "Austin Technicians", label: "Austin Technicians (team)", kind: "team" as const }]
      : [{ value: "Diagone Operations", label: "Diagone Operations", kind: "team" as const }];
  const [to, setTo] = React.useState(recipients[0].value);
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [tried, setTried] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="New message"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setTried(true);
                if (!subject.trim() || !body.trim()) return;
                const r = recipients.find((x) => x.value === to)!;
                const id = data.startThread(subject.trim(), r.value, r.kind, body.trim());
                toast.success("Message sent", { description: `To ${r.value}` });
                onOpenChange(false);
                setSubject("");
                setBody("");
                setTried(false);
                onSent(id);
              }}
            >
              Send
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="To">
            <Select value={to} onValueChange={setTo}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {recipients.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Subject" error={tried && !subject.trim() ? "Subject is required." : null}>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <Field label="Message" error={tried && !body.trim() ? "Write a message." : null}>
            <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <p className="text-[11.5px] text-subtle">Don&apos;t include more patient information than needed. Messages are kept with the audit trail.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
