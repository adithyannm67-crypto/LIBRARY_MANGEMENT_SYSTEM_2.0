"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import styles from "@/styles/admin-shared.module.css";
import { createClient } from "@/lib/client";
import type { MemberRow, MemberStatus, MemberTier } from "@/types/database";
import { searchParamsFrom } from "@/lib/utils";

interface MemberEditModalProps {
  member: MemberRow;
  params?: Record<string, string | undefined>;

  /**
   * Optional overrides for the dismissal callbacks.
   *
   * By default the modal drives its own open/closed state through the
   * `editing` search param, which is what the member-details page wants. On
   * the members list there is no URL state, so the row owns the state and
   * passes these instead.
   */
  onClose?: () => void;
  onSaved?: () => void;
}

type FormData = {
  name: string;
  email: string;
  phone: string;
  tier: MemberTier;
  status: MemberStatus;
  institution: string;
  bio: string;
};

type FormErrors = Partial<Record<keyof FormData, string>>;

const TIERS: MemberTier[] = ["Standard", "Premium", "Staff"];
const STATUSES: MemberStatus[] = ["active", "suspended", "expired"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function initialForm(m: MemberRow): FormData {
  return {
    name: m.name,
    email: m.email,
    phone: m.phone ?? "",
    tier: m.tier,
    status: m.status,
    institution: m.institution ?? "",
    bio: m.bio ?? "",
  };
}

/** Mirrors the `upper(left(name, 2))` convention in migration 022. */
function initialsFrom(name: string): string {
  return (name.trim().slice(0, 2) || "NA").toUpperCase();
}

function validate(form: FormData): FormErrors {
  const e: FormErrors = {};
  const name = form.name.trim();
  const email = form.email.trim().toLowerCase();

  if (!name) e.name = "Name is required.";
  else if (name.length < 2) e.name = "Name must be at least 2 characters.";

  if (!email) e.email = "Email is required.";
  else if (!EMAIL_RE.test(email)) e.email = "Enter a valid email address.";

  const digits = form.phone.replace(/\D/g, "");
  if (form.phone.trim() && (digits.length < 7 || digits.length > 15))
    e.phone = "Enter a valid phone number.";

  return e;
}

export default function MemberEditModal({
  member,
  params,
  onClose: onCloseOverride,
  onSaved: onSavedOverride,

}: MemberEditModalProps) {
  const router = useRouter();
  const setEditing = (value: boolean) => {
    const p = searchParamsFrom(params ?? {});
    if (value) p.set("editing", value.toString());
    // Without this, closing the modal rebuilds the URL from `params`, which
    // still carries editing=true, and the modal reopens on the next render.
    else p.delete("editing");
    router.replace(`?${p.toString()}`);
  };

  const onSaved = () => {
    if (onSavedOverride) {
      onSavedOverride();
      return;
    }
    setEditing(false);
    router.refresh();
  };

  const onClose = () => {
    if (onCloseOverride) {
      onCloseOverride();
      return;
    }
    setEditing(false);
  };

  const [form, setForm] = useState<FormData>(initialForm(member));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name as keyof FormErrors]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name as keyof FormErrors];
        return copy;
      });
    }
  };

  const handleSave = async () => {
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    // Nothing to write, so skip the round trip.
    const original = initialForm(member);
    const changed = (Object.keys(form) as (keyof FormData)[]).some(
      (k) => form[k] !== original[k],
    );
    if (!changed) {
      onClose();
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const name = form.name.trim();
      const supabase = createClient();

      // Deliberately not editable here: member_id, role, approval_status and
      // the denormalized counters (borrowCount, fines, totalReadingHours...).
      // Changing `role` through a generic form would be a privilege-escalation
      // path, and the counters belong to the loan tables.
      const { error } = await supabase
        .from("members")
        .update({
          name,
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim() || null,
          avatarInitials: initialsFrom(name),
          tier: form.tier,
          status: form.status,
          institution: form.institution.trim() || null,
          bio: form.bio.trim() || null,
        })
        .eq("member_id", member.member_id);

      if (error) throw error;
      onSaved();
    } catch (err) {
      // PostgrestError stays in the console; the modal only shows copy an
      // admin can act on.
      console.error("Failed to update member:", err);
      // 23505 is the members.email UNIQUE violation. It is the only
      // uniqueness constraint on this update path, so it is the one case
      // worth naming -- everything else is a permissions or connectivity
      // problem an admin cannot fix from this dialog.
      const code = (err as { code?: string } | null)?.code;
      setSaveError(
        code === "23505"
          ? "That email address is already in use by another member."
          : "Failed to save changes. Check that you are signed in as an admin and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit Member"
      subtitle={member.email}
      size="md"
      footer={
        <div className={styles.formActions}>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={saving}
            onClick={handleSave}
          >
            Save Changes
          </Button>
        </div>
      }
    >
      {saveError && (
        <div role="alert" className={styles.formErrorBanner}>
          {saveError}
        </div>
      )}

      <div className={styles.formRow}>
        <label className={styles.formLabel} htmlFor="member-name">
          Name
        </label>
        <div className={styles.formField}>
          <input
            id="member-name"
            name="name"
            className={`${styles.formInput} ${errors.name ? styles.formFieldInvalid : ""}`}
            value={form.name}
            onChange={handleChange}
          />
          {errors.name && <div className={styles.formError}>{errors.name}</div>}
        </div>
      </div>

      <div className={styles.formRow}>
        <label className={styles.formLabel} htmlFor="member-email">
          Email
        </label>
        <div className={styles.formField}>
          <input
            id="member-email"
            name="email"
            type="email"
            className={`${styles.formInput} ${errors.email ? styles.formFieldInvalid : ""}`}
            value={form.email}
            onChange={handleChange}
          />
          {errors.email && (
            <div className={styles.formError}>{errors.email}</div>
          )}
        </div>
      </div>

      <div className={styles.formRow}>
        <label className={styles.formLabel} htmlFor="member-phone">
          Phone
        </label>
        <div className={styles.formField}>
          <input
            id="member-phone"
            name="phone"
            type="tel"
            className={`${styles.formInput} ${errors.phone ? styles.formFieldInvalid : ""}`}
            value={form.phone}
            onChange={handleChange}
          />
          {errors.phone && <div className={styles.formError}>{errors.phone}</div>}
        </div>
      </div>

      <div className={styles.formRow}>
        <label className={styles.formLabel} htmlFor="member-tier">
          Tier
        </label>
        <div className={styles.formField}>
          <select
            id="member-tier"
            name="tier"
            className={styles.formSelect}
            value={form.tier}
            onChange={handleChange}
          >
            {TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.formRow}>
        <label className={styles.formLabel} htmlFor="member-status">
          Status
        </label>
        <div className={styles.formField}>
          <select
            id="member-status"
            name="status"
            className={styles.formSelect}
            value={form.status}
            onChange={handleChange}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.formRow}>
        <label className={styles.formLabel} htmlFor="member-institution">
          Institution
        </label>
        <div className={styles.formField}>
          <input
            id="member-institution"
            name="institution"
            className={styles.formInput}
            value={form.institution}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className={styles.formRow}>
        <label className={styles.formLabel} htmlFor="member-bio">
          Bio
        </label>
        <div className={styles.formField}>
          <textarea
            id="member-bio"
            name="bio"
            rows={3}
            className={styles.formTextarea}
            value={form.bio}
            onChange={handleChange}
          />
        </div>
      </div>
    </Modal>
  );
}
