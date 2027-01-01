export interface Book {
  book_id: string;
  title: string;
  authors: {
    author_id: string;
    name: string;
  }[];
  isbn: string;

  category_id: string;
  category: string;
  subcategory: string;

  description: string;

  publisher_id: string;
  publisher: string;

  published_year: number;
  pages: number;
  language: string;

  rating: number;
  review_count: number;

  total_copies: number;
  available_copies: number;

  tags: string;
  is_new: boolean;
  is_bestseller: boolean;

  created_at: string;
}


export type MemberStatus = 'active' | 'suspended' | 'expired';
export type MemberTier = 'Standard' | 'Premium' | 'Staff';

/**
 * Sign-up approval gate (members.approval_status).
 *
 * Separate axis from `MemberStatus`: that one is the membership
 * lifecycle (active/suspended/expired), this one decides whether an
 * admin has let the person into the app at all.
 */
export type ApprovalStatus = 'waiting' | 'approved' | 'rejected';

export interface Member {
  member_id: string;
  name: string;
  email: string;
  phone?: string;
  avatarInitials: string;
  role: 'admin' | 'user';
  status: MemberStatus;
  approval_status: ApprovalStatus;
  tier: MemberTier;
  memberSince: string;
  institution?: string;
  bio?: string;
  borrowCount: number;
  activeLoans: number;
  overdueCount: number;
  returnedCount: number;
  reservationCount: number;
  fines: number;
  totalFinesPaid: number;
  favoriteCategory?: string;
  totalReadingHours: number;
  lastActivity: string;
}


export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  rarity: string;
  points: number;
  target: number;
}

export interface Review {
  id: string;
  member_id: string;
  member_name: string;
  book_id: string;
  book_title: string;
  rating: number;
  content: string;
  created_at: string;
  updated_at?: string;
  status: 'published' | 'pending' | 'rejected';
  flagged: boolean;
  helpful_count: number;
}

export interface UserAchievement extends Achievement {
  achievement_id: string;
  member_id: string;
  progress: number;
  unlocked: boolean;
  unlocked_at?: string;
}

export interface Author {
  author_id: string;
  name: string;
  nationality: string;
  book_count: number;
  borrow_count: number;
  rating: number;
  bio: string;
}

/**
 * The subset of `Member` the admin details page selects and renders.
 *
 * Narrower than `Member` on purpose: the details query lists columns
 * explicitly so it does not ship the denormalised counters the page never
 * reads. A full `Member` is still assignable to this.
 */
export type MemberRow = Pick<
  Member,
  | "member_id"
  | "name"
  | "email"
  | "phone"
  | "avatarInitials"
  | "role"
  | "status"
  | "approval_status"
  | "tier"
  | "memberSince"
  | "institution"
  | "bio"
  | "borrowCount"
  | "activeLoans"
  | "overdueCount"
  | "fines"
  | "lastActivity"
>;

export interface BorrowRecord {
  id: string;
  member_id: string;
  book_id: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  renewCount: number;
  maxRenews: number;
  borrowrecord_status: 'active' | 'overdue' | 'returned';
  fine: number;
  notes: string | null;
}

/**
 * A borrow record joined to its book and reshaped for display.
 *
 * Lives here rather than in a component so server data helpers can import it
 * without pulling a `"use client"` module into the server graph.
 */
export interface Loan {
  id: string;
  bookId?: string;
  bookTitle: string;
  bookAuthor: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  status: 'active' | 'overdue' | 'returned';
  renewCount?: number;
  maxRenews?: number;
}
