"use client";

import { Clock, Pencil, Plus, Scissors, Trash2 } from "lucide-react";
import { useState } from "react";
import { CATEGORIES, categoryName } from "@/data/categories";
import { isUpcoming } from "@/lib/actions";
import { isInstant } from "@/lib/availability";
import { formatDuration, lkr } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { OwnerSalon, Service } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { toast } from "../toast";
import { Button, CheckPill, ConfirmDialog, EmptyState, Field, FormError, inputClass, Modal, type Errors } from "../ui";
import { useSave } from "../use-save";
import { useOwnerSalon, useSavedSalon } from "./owner-shell";

export function OwnerServices() {
  const { salon } = useSavedSalon();
  const { bookings } = useOwnerSalon();
  const { save } = useSave();
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const booked = deleting ? bookings.filter((b) => b.serviceName === deleting.name && isUpcoming(b)).length : 0;
  const add = (
    <Button onClick={() => setEditing("new")}>
      <Plus className="size-4" /> Add service
    </Button>
  );

  return (
    <>
      <PageTitle title="Services" action={add}>
        What customers can book, and what it costs.
      </PageTitle>
      {salon.services.length ? (
        <ul className="card divide-y divide-line shadow-card">
          {salon.services.map((s) => {
            const team = salon.staff.filter((m) => m.serviceIds.includes(s.id));
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-4 p-5 sm:px-6">
                <div className="min-w-0 flex-1 basis-64">
                  <h2 className="font-medium">{s.name}</h2>
                  <p className="mt-0.5 text-sm text-muted">{s.description}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5" /> {formatDuration(s.duration)}
                    </span>
                    <span>{categoryName(s.category)}</span>
                    <span>{isInstant(s) ? "Book now" : "Send inquiry first"}</span>
                    {!team.length && (
                      <span className="text-amber-800">No staff assigned, so customers can&apos;t book it</span>
                    )}
                  </p>
                </div>
                <span className="font-display text-xl tabular-nums">{lkr(s.price)}</span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                    <Pencil className="size-3.5" /> Edit
                  </Button>
                  <Button variant="danger" size="sm" aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={Scissors} title="Add your first service" action={add}>
          Customers can book as soon as you add a service and someone to perform it.
        </EmptyState>
      )}
      {editing && (
        <ServiceForm salon={salon} service={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          action="Delete service"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            const error = await save(createClient().from("services").delete().eq("id", deleting.id), "Service deleted");
            if (error) toast(error, "error");
          }}
        >
          Customers won&apos;t be able to book it any more.
          {booked > 0 && ` ${booked} upcoming ${booked === 1 ? "appointment stays" : "appointments stay"} in your calendar.`}
        </ConfirmDialog>
      )}
    </>
  );
}

function ServiceForm({ salon, service, onClose }: { salon: OwnerSalon; service?: Service; onClose: () => void }) {
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState("");
  const { busy, save } = useSave();
  return (
    <Modal title={service ? "Edit service" : "Add service"} onClose={onClose}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const f = Object.fromEntries(data) as Record<string, string>;
          const price = Number(f.price);
          const duration = Number(f.duration);
          const next: Errors = {
            name: f.name.trim().length < 2 ? "Enter a service name" : undefined,
            description: f.description.trim().length < 5 ? "Add a short description" : undefined,
            price: Number.isInteger(price) && price >= 100 && price <= 1000000 ? undefined : "Enter LKR 100 or more",
            duration: Number.isInteger(duration) && duration >= 10 && duration <= 480 ? undefined : "Between 10 and 480",
          };
          setErrors(next);
          if (Object.values(next).some(Boolean)) return;
          const error = await save(
            createClient().rpc("save_service", {
              p_salon: salon.dbId,
              p_service: {
                id: service?.id ?? null,
                name: f.name,
                description: f.description,
                category: f.category,
                price,
                duration,
                instant: f.instant ? f.instant === "yes" : null,
              },
              p_staff: data.getAll("staff") as string[],
            }),
            service ? "Service updated" : "Service added",
          );
          setFailed(error);
          if (!error) onClose();
        }}
      >
        <Field label="Service name" error={errors.name}>
          <input name="name" maxLength={100} defaultValue={service?.name} className={inputClass} />
        </Field>
        <Field label="Category">
          <select name="category" defaultValue={service?.category} className={inputClass}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Description" error={errors.description}>
          <textarea name="description" rows={2} maxLength={500} defaultValue={service?.description} className={inputClass} />
        </Field>
        <Field label="How do customers book?">
          <select
            name="instant"
            defaultValue={service?.instant === undefined ? "" : service.instant ? "yes" : "no"}
            className={inputClass}
          >
            <option value="">Automatic: haircuts book now, others send inquiry</option>
            <option value="yes">Book now</option>
            <option value="no">Send inquiry first</option>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Price (LKR)" error={errors.price}>
            <input name="price" type="number" inputMode="numeric" defaultValue={service?.price} className={inputClass} />
          </Field>
          <Field label="Duration (minutes)" error={errors.duration}>
            <input
              name="duration"
              type="number"
              inputMode="numeric"
              step={5}
              defaultValue={service?.duration ?? 60}
              className={inputClass}
            />
          </Field>
        </div>
        {salon.staff.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Performed by</legend>
            <div className="flex flex-wrap gap-2">
              {salon.staff.map((m) => (
                <CheckPill
                  key={m.id}
                  name="staff"
                  value={m.id}
                  defaultChecked={service ? m.serviceIds.includes(service.id) : true}
                >
                  {m.name}
                </CheckPill>
              ))}
            </div>
          </fieldset>
        )}
        <FormError>{failed}</FormError>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : service ? "Save changes" : "Add service"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
