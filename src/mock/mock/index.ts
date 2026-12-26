/* Mock data barrel — import from here for convenience */

export * from './types';
export * from './books';
export * from './members';
export * from './borrows';
export * from './reservations';
export * from './reviews';
export * from './achievements';
export * from './notifications';
export * from './analytics';
export * from './reports';
export * from './stats';

/* Date / fine helpers live in @/lib/format so real pages can use them
 * without pulling this fixture barrel in. Re-exported here because the
 * mock data throughout the app already imports them from the barrel. */
export {
  fmtDate,
  fmtDateShort,
  timeAgo,
  daysUntil,
  daysOverdue,
  fineAmount,
} from '@/lib/format';
