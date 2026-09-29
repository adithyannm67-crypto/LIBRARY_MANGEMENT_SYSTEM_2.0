import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  await params;
  // TODO: get book by id
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  await params;
  // TODO: update book (admin) — must verify admin role before implementing
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  await params;
  // TODO: delete book (admin) — must verify admin role before implementing
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}
