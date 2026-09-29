-- ============================================================
-- 021: Pending member approval
--
-- Adds members.approval_status — the gate that decides whether a
-- brand-new sign-up is allowed into the app.
--
--   waiting   -> auth account created, profile row exists, no access
--   approved  -> normal member, full access
--   rejected  -> profile row kept, access denied
--
-- IMPORTANT: members.status ALREADY EXISTS and keeps its original
-- meaning (active | suspended | expired) — the membership
-- lifecycle the admin UI reads. approval_status is a separate
-- axis: whether an admin has let this person in at all.
-- ============================================================

-- 1. The approval gate. Default is 'waiting': a row that appears
--    without an explicit decision is NOT allowed in.
ALTER TABLE members
  ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'waiting';

ALTER TABLE members
  ADD CONSTRAINT members_approval_status_check
    CHECK (approval_status IN ('waiting', 'approved', 'rejected'));

-- 2. Admins scan this column to build the pending queue.
CREATE INDEX idx_members_approval_status ON members(approval_status);

-- 3. Every row that existed before this feature predates the gate,
--    so grandfather it in. Without this, alice (the only admin)
--    would lock herself out on the first run.
UPDATE members SET approval_status = 'approved';

-- 4. Every auth account that predates this feature already had
--    access, so give it a profile row and grandfather it too.
--    (Otherwise an account with no members row is invisible to the
--    gate and to the admin's pending queue.)
INSERT INTO members (
  member_id, name, email, "avatarInitials", role,
  approval_status, status, tier, "memberSince", "lastActivity"
)
SELECT
  u.id::text,
  coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)),
  u.email,
  upper(left(coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)), 2)),
  'user',
  'approved',
  'active',
  'Standard',
  current_date,
  current_date
FROM auth.users u
WHERE u.email IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM members m WHERE m.email = u.email);

-- 5. Replace the members UPDATE policy from 018.
--
--    018's version let any member rewrite their own row and only
--    guarded against role escalation — so a waiting user could have
--    set their own approval_status to 'approved'. RLS WITH CHECK
--    sees the NEW row only, so we pin approval_status to the value
--    the row must already have had: 'approved'. That means:
--
--      * waiting / rejected users cannot UPDATE at all (USING fails)
--      * approved users cannot change their approval_status
--        (WITH CHECK fails) — only an admin can
--      * approved users cannot escalate role to admin
--      * approved users cannot change their email to someone else's
--      * admins bypass every restriction via is_admin()
DROP POLICY IF EXISTS "members_update_own" ON members;

CREATE POLICY "members_update_own" ON members
  FOR UPDATE TO authenticated
  USING (
    is_admin()
    OR (
      email = (SELECT auth.jwt() ->> 'email')
      AND approval_status = 'approved'
    )
  )
  WITH CHECK (
    is_admin()
    OR (
      email = (SELECT auth.jwt() ->> 'email')
      AND approval_status = 'approved'
      AND role <> 'admin'
    )
  );

-- 6. Read policy is intentionally left as 018's members_read_own:
--    a waiting/rejected user must still be able to read THEIR OWN
--    row, otherwise the app cannot tell them "your request is under
--    review" / "your request was declined". They can only see their
--    own row — other members stay private.
