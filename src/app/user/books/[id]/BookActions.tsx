"use client";
import React, { useState } from 'react';
import { Heart, CalendarClock, BookMarked, Share2, CheckCircle } from 'lucide-react';
import Button from '@/components/ui/Button';
import styles from './BookDetailsPage.module.css';

interface BookActionsProps {
  isAvailable: boolean;
}

export default function BookActions({ isAvailable }: BookActionsProps) {
  const [wishlisted, setWishlisted] = useState(false);
  const [borrowed, setBorrowed] = useState(false);
  const [reserved, setReserved] = useState(false);

  if (borrowed) {
    return (
      <div className={`${styles.banner} ${styles.bannerSuccess}`}>
        <CheckCircle size={14}/> Borrowed! Check My Borrows for due date.
      </div>
    );
  }

  if (reserved) {
    return (
      <div className={`${styles.banner} ${styles.bannerWarning}`}>
        <CalendarClock size={14}/> Reserved! We'll notify you when ready.
      </div>
    );
  }
return (
  <div className={styles.actions}>
    {isAvailable ? (
      <Button
        variant="primary"
        size="lg"
        leadingIcon={<BookMarked size={17} />}
        onClick={() => setBorrowed(true)}
      >
        Borrow now
      </Button>
    ) : (
      <Button
        variant="outline"
        size="lg"
        leadingIcon={<CalendarClock size={17} />}
        onClick={() => setReserved(true)}
      >
        Reserve
      </Button>
    )}

    {/* Wishlist */}
    <Button
      variant="ghost"
      size="lg"
      iconOnly
      leadingIcon={
        <Heart
          size={19}
          strokeWidth={2}
          color="#E11D48"
          fill={wishlisted ? "#E11D48" : "none"}
        />
      }
      onClick={() => setWishlisted(v => !v)}
      aria-label="Wishlist"
      title="Add to wishlist"
    />

    {/* Share */}
    <Button
      variant="ghost"
      size="lg"
      iconOnly
      leadingIcon={
        <Share2
          size={19}
          strokeWidth={2}
          color="#475569"
        />
      }
      aria-label="Share"
      title="Share book"
    />
  </div>
);
}
