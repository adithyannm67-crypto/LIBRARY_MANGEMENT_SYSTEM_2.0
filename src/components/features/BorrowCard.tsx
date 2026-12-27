import React from 'react';
import { AlertCircle, Clock, RotateCcw, CheckCircle, ChevronRight } from 'lucide-react';
import { Loan, getBook, daysUntil, fmtDate, fmtDateShort } from '../../mock/portalData';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import styles from './BorrowCard.module.css';

import Link from 'next/link';
import type { BorrowRecord } from '@/types/database';

type BorrowLoan = Loan | BorrowRecord;

function getBookId(loan: BorrowLoan): string {
  return 'bookId' in loan ? loan.bookId : loan.book_id;
}

function getBorrowStatus(loan: BorrowLoan): string {
  return 'status' in loan ? loan.status : loan.borrowrecord_status;
}

interface BorrowCardProps {
  loan: BorrowLoan;
  onReturn?: (id: string) => void;
  onRenew?: (id: string) => void;

  compact?: boolean;
}

export default function BorrowCard({ loan, onReturn, onRenew, compact }: BorrowCardProps) {
  const bookId = getBookId(loan);
  const book = bookId ? getBook(bookId) : undefined;
  const loanAny = loan as unknown as { bookTitle?: string; bookAuthor?: string; books?: { title?: string; author?: string } };
  const title = book?.title ?? loanAny.bookTitle ?? loanAny.books?.title ?? "Untitled";
  const author = book?.author ?? loanAny.bookAuthor ?? loanAny.books?.author ?? "";
  const coverColor = (book as { coverColor?: string } | undefined)?.coverColor ?? "#4F46E5";
  const coverAccent = (book as { coverAccent?: string } | undefined)?.coverAccent ?? "#818cf8";
  const href = bookId ? `/user/books/${bookId}` : undefined;

  const isOverdue = getBorrowStatus(loan) === 'overdue';
  const days = daysUntil(loan.dueAt);
  const renewCount = (loan as { renewCount?: number }).renewCount ?? 0;
  const maxRenews = (loan as { maxRenews?: number }).maxRenews ?? 2;
  const canRenew = renewCount < maxRenews;
  const loanId = (loan as { id?: string }).id ?? (loan as { borrowrecord_id?: string }).borrowrecord_id ?? "";

  return (
    <div className={`${styles.card} ${isOverdue ? styles.overdue : ''} ${compact ? styles.compact : ''}`}>
      <div className={styles.cover} style={{ background: `linear-gradient(160deg, ${coverColor}, ${coverAccent})` }}>
        <div className={styles.coverSpine} />
      </div>
      <div className={styles.info}>
        <div className={styles.header}>
          <div>
            {href ? (
              <Link href={href} style={{textDecoration: "none"}} className={styles.title} >{title}</Link>
            ) : (
              <div className={styles.title}>{title}</div>
            )}
            <div className={styles.author}>{author ? `by ${author}` : ""}</div>
          </div>
          <Badge variant={isOverdue ? 'destructive' : days <= 3 ? 'warning' : 'success'}>
            {isOverdue ? 'Overdue' : `Due ${fmtDateShort(loan.dueAt)}`}
          </Badge>
        </div>
        <div className={styles.meta}>
          {isOverdue ? (
            <span className={styles.overdueNote}><AlertCircle size={12}/> {Math.abs(days)} days overdue</span>
          ) : (
            <span className={styles.dueMeta}><Clock size={12}/> {days} days remaining</span>
          )}
          <span className={styles.metaItem}>Borrowed {fmtDateShort(loan.borrowedAt)}</span>
          {renewCount > 0 && <span className={styles.metaItem}>Renewed {renewCount}x</span>}
        </div>
        {!compact && (
          <div className={styles.actions}>
            {onReturn && <Button variant="outline" size="sm" onClick={() => onReturn(loanId)}>Return</Button>}
            {onRenew && canRenew && (
              <Button variant="ghost" size="sm" leadingIcon={<RotateCcw size={13}/>} onClick={() => onRenew(loanId)}>
                Renew
              </Button>
            )}
            {onRenew && !canRenew && (
              <span className={styles.maxRenew}>Max renewals reached</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface BorrowHistoryRowProps {
  loan: BorrowLoan;
  
}

export function BorrowHistoryRow({ loan, }: BorrowHistoryRowProps) {
  const book = getBook(getBookId(loan));
  if (!book) return null;

  const onTime = loan.returnedAt && new Date(loan.returnedAt) <= new Date(loan.dueAt);

  return (
    <div className={styles.historyRow}>
      <div className={styles.historyCover} style={{ background: `linear-gradient(160deg, ${book.coverColor}, ${book.coverAccent})` }} />
      <div className={styles.historyInfo}>
        <Link
        style={{textDecoration: "none"}}
          href={`/user/books/${book.id}`}
          className={styles.title}
        
        >
          {book.title}
        </Link>
        <div className={styles.author}>by {book.author}</div>
        <div className={styles.historyMeta}>
          <span>{fmtDateShort(loan.borrowedAt)} → {fmtDateShort(loan.returnedAt!)}</span>
          {loan.renewCount > 0 && <span>Renewed {loan.renewCount}×</span>}
        </div>
      </div>
      <Badge variant={onTime ? 'success' : 'destructive'}>
        {onTime ? 'On time' : 'Late'}
      </Badge>
    </div>
  );
}
