import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getUser() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  const { data: { user } } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname;

  // The approval screen used to be two routes: /pending-review for
  // 'waiting' and /request-declined for 'rejected'. Both states are one
  // page now (it reads approval_status itself), so old links and old
  // bookmarks land there instead of on a 404.
  if (pathname === '/pending-review' || pathname === '/request-declined') {
    const url = request.nextUrl.clone()
    url.pathname = '/approval-status'
    return NextResponse.redirect(url)
  }

  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');
  const isPublicPath =
    pathname === '/' ||
    pathname.startsWith('/api/') ||
    pathname === '/api' ||
    pathname.startsWith('/sign-in') ||
    pathname.startsWith('/sign-up') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/verify-email') ||
    pathname === '/approval-status' ||
    pathname === '/oauth/consent';

  if (!user && !isPublicPath) {
    // no user, redirect to sign-in
    const url = request.nextUrl.clone()
    url.pathname = '/sign-in'
    return NextResponse.redirect(url)
  }

  // Sign-up approval gate. One lookup feeds both the gate and the
  // admin-role check below. RLS allows reading your own row (and an
  // admin reading every row), so this sees the real approval status —
  // it is not something the client can talk its way past.
  if (user && !isPublicPath) {
    const { data: member } = await supabase
      .from('members')
      .select('role, approval_status')
      .eq('email', user.email!)
      .limit(1)
      .maybeSingle()

    // No row, 'waiting', or 'rejected' — none of them may come in. They
    // all go to the one approval-status page, which picks the message
    // from the DB.
    if (member?.approval_status !== 'approved') {
      const url = request.nextUrl.clone()
      url.pathname = '/approval-status'
      url.search = ''
      return NextResponse.redirect(url)
    }

    // Admin area requires the 'admin' role from the members table.
    if (isAdminPath && member.role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/user/dashboard'
      url.search = ''
      return NextResponse.redirect(url)
    }
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}
