import { NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/lib/server';
import type { ApprovalStatus } from '@/types/database';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Approve or reject a pending sign-up.
 *
 *   POST /api/members/:id/approval  { "action": "approve" | "reject" }
 *
 * The admin check here is defense-in-depth: the RLS UPDATE policy on
 * members already refuses this write for anyone who is not an admin,
 * and only admins can move approval_status at all.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { id } = await params;

  let action: string | null = null;
  try {
    const body = await request.json();
    action = typeof body?.action === 'string' ? body.action : null;
  } catch {
    // malformed body -> handled by the 400 below
  }

  if (action !== 'approve' && action !== 'reject') {
    return NextResponse.json(
      { error: "action must be 'approve' or 'reject'" },
      { status: 400 },
    );
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { data: me } = await supabase
    .from('members')
    .select('role')
    .eq('email', user.email!)
    .limit(1)
    .maybeSingle();

  if (me?.role !== 'admin') {
    return NextResponse.json({ error: 'Admin role required' }, { status: 403 });
  }

  const approval_status: ApprovalStatus =
    action === 'approve' ? 'approved' : 'rejected';

  const { data, error } = await supabase
    .from('members')
    .update({ approval_status })
    .eq('member_id', id)
    .select('member_id, name, email, approval_status')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  }

  return NextResponse.json({ member: data });
}
