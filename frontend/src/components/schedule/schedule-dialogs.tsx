"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarCheck, ChevronRight, Clock } from "lucide-react";
import { FormError } from "@/components/auth/auth-card";
import { SlotPicker } from "@/components/schedule/slot-picker";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useUsers } from "@/hooks/use-gym";
import { useBook, useCreateClass, useSlots, type ClassInput } from "@/hooks/use-schedule";
import { dayLabel, formatTime } from "@/lib/schedule";
import type { Slot, UserRef } from "@/lib/types";

/** Confirms one slot a member picked on the page. */
export function ConfirmBooking({ slot, trainer, onClose }: { slot: Slot | null; trainer?: UserRef; onClose: () => void }) {
  return (
    <Dialog variant="compact" open={!!slot} onClose={onClose} title="Book this session?" description={trainer ? `With ${trainer.name}` : undefined}>
      {slot && <BookingDetails slot={slot} trainer={trainer} backLabel="Cancel" onBack={onClose} onDone={onClose} />}
    </Dialog>
  );
}

type BookingDetailsProps = { slot: Slot; trainer?: UserRef; client?: UserRef; backLabel: string; onBack: () => void; onDone: () => void };

/** The chosen time, an optional note, and the button that books it. Trainers booking for a client pass `client`. */
function BookingDetails({ slot, trainer, client, backLabel, onBack, onDone }: BookingDetailsProps) {
  const [notes, setNotes] = useState("");
  const book = useBook();
  const toast = useToast();
  const person = client ?? trainer;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 rounded-2xl border border-ink/10 bg-ink/[0.04] p-4">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-accent-text">
          <CalendarCheck className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-semibold">{dayLabel(slot.startsAt)}</p>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-3.5" aria-hidden />
            {formatTime(slot.startsAt)} – {formatTime(slot.endsAt)}
          </p>
        </div>
        {person && <Avatar name={person.name} src={person.avatarUrl} className="ml-auto" />}
      </div>
      <Field label="Anything to focus on?" htmlFor="book-notes" hint={client ? "Optional." : "Optional. Your trainer sees this."}>
        <Input id="book-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} placeholder="e.g. Deadlift form check" />
      </Field>
      <FormError message={book.error?.message} />
      <div className="sheet-actions flex justify-end gap-2">
        <Button variant="ghost" onClick={onBack}>
          {backLabel}
        </Button>
        <Button
          loading={book.isPending}
          onClick={() =>
            book.mutate(
              { startsAt: slot.startsAt, memberId: client?.id, notes },
              {
                onSuccess: () => {
                  toast({ title: "Session booked", description: `${dayLabel(slot.startsAt)} at ${formatTime(slot.startsAt)}` });
                  onDone();
                },
              },
            )
          }
        >
          Confirm booking
        </Button>
      </div>
    </div>
  );
}

/** Trainers book a session for one of their clients. One panel, three steps: who, when, confirm. */
export function BookForClientDialog({ open, clients, onClose }: { open: boolean; clients: UserRef[]; onClose: () => void }) {
  const [client, setClient] = useState<UserRef | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const slots = useSlots(14, open);

  function close() {
    setClient(null);
    setSlot(null);
    onClose();
  }

  const step = !client ? "who" : !slot ? "when" : "confirm";
  // Keyboard focus follows along, as the button that was pressed goes away with its step.
  const panel = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) panel.current?.focus({ preventScroll: true });
    shown.current = step;
  }, [step]);
  const description = { who: "Who is it for?", when: `When suits ${client?.name.split(" ")[0]}?`, confirm: `Check the details for ${client?.name.split(" ")[0]}.` }[step];

  return (
    <Dialog open={open} onClose={close} title="Book a client" description={description} className="max-w-xl">
      {/* Keyed, so each step slides in and starts fresh. */}
      <div key={step} ref={panel} tabIndex={-1} className="slide-in outline-none">
        {step === "who" &&
          (clients.length === 0 ? (
            <p className="text-sm text-muted-foreground">You don&apos;t have any clients yet. The gym owner can assign members to you.</p>
          ) : (
            <ul className="cascade -mx-3 space-y-1">
              {clients.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setClient(c)} className="group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-ink/[0.06]">
                    <Avatar name={c.name} src={c.avatarUrl} />
                    <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                    <ChevronRight className="size-5 text-muted-foreground transition group-hover:translate-x-0.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ))}
        {step === "when" && client && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar name={client.name} src={client.avatarUrl} />
              <span className="min-w-0 flex-1 truncate font-medium">{client.name}</span>
              <Button size="sm" variant="ghost" onClick={() => setClient(null)}>
                Change
              </Button>
            </div>
            {slots.data ? <SlotPicker data={slots.data} onPick={setSlot} /> : <Skeleton className="h-40 w-full" />}
          </div>
        )}
        {step === "confirm" && client && slot && <BookingDetails slot={slot} client={client} backLabel="Back" onBack={() => setSlot(null)} onDone={close} />}
      </div>
    </Dialog>
  );
}

const nextHour = () => {
  const d = new Date(Date.now() + 24 * 3600e3);
  d.setMinutes(0, 0, 0);
  d.setHours(18);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
};

export function NewClassDialog({ open, onClose, isOwner }: { open: boolean; onClose: () => void; isOwner: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title="New class" description="Members can join until it's full." className="max-w-xl">
      {open && <ClassForm isOwner={isOwner} onDone={onClose} />}
    </Dialog>
  );
}

function ClassForm({ isOwner, onDone }: { isOwner: boolean; onDone: () => void }) {
  const [form, setForm] = useState({ title: "", location: "", description: "", startsAt: nextHour(), duration: "45", capacity: "12", repeat: "1", trainerId: "" });
  const trainers = useUsers("TRAINER", isOwner);
  const create = useCreateClass();
  const toast = useToast();
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const valid = form.title.trim().length >= 2 && form.startsAt && Number(form.capacity) >= 1;

  function submit() {
    const body: ClassInput = {
      title: form.title.trim(),
      location: form.location.trim(),
      description: form.description.trim(),
      startsAt: new Date(form.startsAt).toISOString(),
      durationMinutes: Number(form.duration),
      capacity: Number(form.capacity),
      repeatWeeks: Number(form.repeat),
      ...(isOwner && { trainerId: form.trainerId || null }),
    };
    create.mutate(body, {
      onSuccess: (classes) => {
        toast({ title: classes.length > 1 ? `${classes.length} classes scheduled` : "Class scheduled", description: `${body.title} · ${dayLabel(classes[0].startsAt)} ${formatTime(classes[0].startsAt)}` });
        onDone();
      },
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Class name" htmlFor="c-title">
          <Input id="c-title" value={form.title} onChange={set("title")} placeholder="HIIT Blast" autoFocus />
        </Field>
        <Field label="Where" htmlFor="c-loc">
          <Input id="c-loc" value={form.location} onChange={set("location")} placeholder="Studio 1" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Starts" htmlFor="c-start">
          <Input id="c-start" type="datetime-local" value={form.startsAt} onChange={set("startsAt")} />
        </Field>
        <Field label="Length" htmlFor="c-dur">
          <Select id="c-dur" value={form.duration} onChange={set("duration")}>
            {[30, 45, 60, 75, 90].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Spots" htmlFor="c-cap">
          <Input id="c-cap" inputMode="numeric" value={form.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value.replace(/\D/g, "") }))} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Repeat weekly" htmlFor="c-rep">
          <Select id="c-rep" value={form.repeat} onChange={set("repeat")}>
            <option value="1">Just once</option>
            {[2, 4, 6, 8, 12].map((w) => (
              <option key={w} value={w}>
                For {w} weeks
              </option>
            ))}
          </Select>
        </Field>
        {isOwner && (
          <Field label="Trainer" htmlFor="c-trainer">
            <Select id="c-trainer" value={form.trainerId} onChange={set("trainerId")}>
              <option value="">No trainer</option>
              {trainers.data?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <Field label="Description" htmlFor="c-desc">
        <Input id="c-desc" value={form.description} onChange={set("description")} maxLength={300} placeholder="Optional" />
      </Field>
      <FormError message={create.error?.message} />
      <div className="sheet-actions flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button loading={create.isPending} disabled={!valid} onClick={submit}>
          Schedule class
        </Button>
      </div>
    </div>
  );
}
