import { NextResponse } from "next/server";

export async function POST(): Promise<NextResponse> {
  return NextResponse.json(
    { error: "Not implemented. Use Supabase client auth." },
    { status: 501 },
  );
}