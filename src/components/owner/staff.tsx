"use client";

import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { isUpcoming } from "@/lib/actions";
import { DAY_NAMES, formatTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { OwnerSalon, Staff } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { toast } from "../toast";
import {
  Avatar,
  Button,
  CheckPill,
  ConfirmDialog,
  EmptyState,
  Field,
  FormError,
  inputClass,
  Modal,
  type Errors,
} from "../ui";
import { useSave } from "../use-save";
import { useOwnerSalon, useSavedSalon } from "./owner-shell";

const WEEK = [1, 2, 3, 4, 5, 6, 0];

export function OwnerStaff() {
  const { salon } = useSavedSalon();
  const { bookings } = useOwnerSalon();
  const { save } = useSave();
  const [editing, setEditing] = useState<Staff | "new" | null>(null);
  const [removing, setRemoving] = useState<Staff | null>(null);
  const booked = removing ? bookings.filter((b) => b.staffName === removing.name && isUpcoming(b)).length : 0;
  const add = (
    <Button onClick={() => setEditing("new")}>
      <Plus className="size-4" /> Add staff member
    </Button>
  );
  return (
    <>
      <PageTitle title="Staff" action={add}>
        Working days and services decide which times customers can book.
      </PageTitle>
      {salon.staff.length ? (
        <ul className="grid gap-5 md:grid-cols-2">
          {salon.staff.map((m) => (
            <li key={m.id} className="card flex flex-col p-6 shadow-card">
              <div className="flex items-center gap-4">
                <Avatar name={m.name} className="size-14 text-lg" />
                <div>
                  <h2 className="font-display text-xl">{m.name}</h2>
                  <p className="text-sm text-muted">{m.title}</p>
                </div>
              </div>
              <div className="mt-5 flex gap-1.5">
                {WEEK.map((d) => (
                  <span
                    key={d}
                    title={`${DAY_NAMES[d]}: ${m.days.includes(d) ? "working" : "off"}`}
                    className={`flex size-8 items-center justify-center rounded-full text-xs ${m.days.includes(d) ? "bg-blush font-medium text-rose" : "text-muted/60"}`}
                  >
                    {DAY_NAMES[d].slice(0, 2)}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-sm">
                {formatTime(m.start)} to {formatTime(m.end)}
              </p>
              <p className="mb-5 mt-4 text-sm text-muted">
                {salon.services
                  .filter((s) => m.serviceIds.includes(s.id))
                  .map((s) => s.name)
                  .join(", ") || "No services assigned yet"}
              </p>
              <div className="mt-auto flex gap-2">
                <Button variant="secondary" size="sm" aria-label={`Edit ${m.name}`} onClick={() => setEditing(m)}>
                  <Pencil className="size-3.5" /> Edit
                </Button>
                <Button variant="danger" size="sm" aria-label={`Remove ${m.name}`} onClick={() => setRemoving(m)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Users} title="Add your first team member" action={add}>
          Customers choose who they book with, so you need at least one person.
        </EmptyState>
      )}
      {editing && (
        <StaffForm salon={salon} member={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          action="Remove from team"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            const error = await save(createClient().from("staff").delete().eq("id", removing.id), "Staff member removed");
            if (error) toast(error, "error");
          }}
        >
          Customers won&apos;t be able to book with them any more.
          {booked > 0 && ` ${booked} upcoming ${booked === 1 ? "appointment stays" : "appointments stay"} under their name.`}
        </ConfirmDialog>
      )}
    </>
  );
}

function StaffForm({ salon, member, onClose }: { salon: OwnerSalon; member?: Staff; onClose: () => void }) {
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState("");
  const { busy, save } = useSave();
  return (
    <Modal title={member ? "Edit staff member" : "Add staff member"} onClose={onClose}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const f = Object.fromEntries(data) as Record<string, string>;
          const days = data.getAll("days").map(Number);
          const next: Errors = {
            name: f.name.trim().length < 2 ? "Enter a name" : undefined,
            title: f.title.trim().length < 2 ? "Enter a role, such as Senior Stylist" : undefined,
            days: days.length ? undefined : "Choose at least one working day",
            end: f.start && f.end && f.end > f.start ? undefined : "Finish must be after start",
          };
          setErrors(next);
          if (Object.values(next).some(Boolean)) return;
          const error = await save(
            createClient().rpc("save_staff", {
              p_salon: salon.dbId,
              p_member: { id: member?.id ?? null, name: f.name, title: f.title, start: f.start, end: f.end, days },
              p_services: data.getAll("services") as string[],
            }),
            member ? "Staff profile updated" : "Staff member added",
          );
          setFailed(error);
          if (!error) onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={errors.name}>
            <input name="name" maxLength={100} defaultValue={member?.name} className={inputClass} />
          </Field>
          <Field label="Role" error={errors.title}>
            <input
              name="title"
              maxLength={100}
              defaultValue={member?.title}
              placeholder="Senior Stylist"
              className={inputClass}
            />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Working days</legend>
          <div className="flex flex-wrap gap-2">
            {WEEK.map((d) => (
              <CheckPill
                key={d}
                name="days"
                value={d}
                defaultChecked={member ? member.days.includes(d) : !salon.hours[d].closed}
              >
                {DAY_NAMES[d].slice(0, 3)}
              </CheckPill>
            ))}
          </div>
          {errors.days && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {errors.days}
            </p>
          )}
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Starts">
            <input name="start" type="time" defaultValue={member?.start ?? "09:00"} className={inputClass} />
          </Field>
          <Field label="Finishes" error={errors.end}>
            <input name="end" type="time" defaultValue={member?.end ?? "18:00"} className={inputClass} />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Services</legend>
          {salon.services.length ? (
            <div className="flex flex-wrap gap-2">
              {salon.services.map((s) => (
                <CheckPill
                  key={s.id}
                  name="services"
                  value={s.id}
                  defaultChecked={member ? member.serviceIds.includes(s.id) : true}
                >
                  {s.name}
                </CheckPill>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Add services first, then assign them here.</p>
          )}
        </fieldset>
        <FormError>{failed}</FormError>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : member ? "Save changes" : "Add staff member"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
