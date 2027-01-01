import { notFound } from 'next/navigation';

import {
  ArrowLeft, Star, BookOpen, Calendar, Globe, Hash, Building,
} from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import BookCard from '@/components/features/BookCard';
import styles from './BookDetailsPage.module.css';
import { createClient } from '@/lib/server';
import type { Book, Review } from '@/types/database';
import BookActions from './BookActions';
import { getBookById, getRelatedBooks } from '@/services/books.service';
import { getReviewsByBookId } from '@/services/review.service';


interface Props {
  params: Promise<{ id: string }>;
}

export default async function BookDetailsPage({ params }: Props) {
  const { id } = await params;
  const book = await getBookById(id);


  if (!book) {
    notFound();
  }

  // Fetch related books (same category, excluding current)
  const related = await getRelatedBooks(book.category, book.book_id);

  // Fetch reviews for this book
  const reviewsUntyped = await getReviewsByBookId(book.book_id);

  const reviews = (reviewsUntyped ?? []) as Review[];
  return (
    <div className={styles.page}>
      <Button isBackButton className={styles.back}>
        <ArrowLeft size={14} /> Back to catalog
      </Button>

      {/* Hero */}
      <div className={styles.hero}>
        <div className={styles.cover} style={{ background: `linear-gradient(160deg, #000000, #333333)` }}>
          <div className={styles.spine} />
          {book.is_bestseller && <Badge variant="warning" className={styles.b1}>Bestseller</Badge>}
          {book.is_new && <Badge variant="accent" className={book.is_bestseller ? styles.b2 : styles.b1}>New</Badge>}
        </div>

        <div className={styles.info}>
          <div className={styles.cat}>{book.category} · {book.subcategory}</div>
          <h1 className={styles.title}>{book.title}</h1>
          <div className={styles.author}>by {book.authors.map((author) => author.name).join(", ")}</div>

          <div className={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map(i => <Star key={i} size={14} fill={i <= Math.round(book.rating) ? '#F59E0B' : 'transparent'} color="#F59E0B" />)}
            <span style={{ fontWeight: 600, fontSize: 14 }}>{book.rating}</span>
            <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>({book.review_count.toLocaleString()} reviews)</span>
          </div>

          {/* Interactive actions — only this part is a client component */}
          <BookActions isAvailable={book.available_copies > 0} />

          {/* Metadata — pure server render */}
          <div className={styles.meta}>
            {[
              { icon: <Calendar size={13} />, label: 'Published', value: String(book.published_year) },
              { icon: <BookOpen size={13} />, label: 'Pages', value: book.pages.toLocaleString() },
              { icon: <Globe size={13} />, label: 'Language', value: book.language },
              { icon: <Building size={13} />, label: 'Publisher', value: book.publisher },
              { icon: <Hash size={13} />, label: 'ISBN', value: book.isbn },
            ].map(m => (
              <div key={m.label} className={styles.metaItem}>
                <span style={{ color: 'var(--muted-foreground)' }}>{m.icon}</span>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--muted-foreground)', marginBottom: 1 }}>{m.label}</div>
                  <div style={{ fontSize: 12, fontWeight: 500 }}>{m.value}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Body — all server-rendered */}
      <div className={styles.body}>
        <Card>
          <Card.Header><Card.Title>About this book</Card.Title></Card.Header>
          <Card.Body>
            <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>{book.description}</p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 14 }}>
              {book.tags.split(',').map(t => <Badge key={t} variant="outline">#{t}</Badge>)}
            </div>
          </Card.Body>
        </Card>
{/*
        <Card>
          <Card.Header>
            <div>
              <Card.Title>Reader reviews</Card.Title>
              <Card.Description>{book.review_count.toLocaleString()} reviews · {book.rating} average</Card.Description>
            </div>
          </Card.Header>
          <Card.Body style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {reviews.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted-foreground)', textAlign: 'center', padding: '16px 0' }}>No reviews yet. Be the first!</p>
            ) : reviews.map(r => (
              <div key={r.id} style={{ paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>{r.member_name[0]}</div>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{r.member_name}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {[1, 2, 3, 4, 5].map(i => <Star key={i} size={11} fill={i <= r.rating ? '#F59E0B' : 'transparent'} color="#F59E0B" />)}
                  </div>
                </div>
                <p style={{ fontSize: 13, color: 'var(--muted-foreground)', lineHeight: 1.6, margin: '0 0 4px' }}>{r.content}</p>
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
              </div>
            ))}
          </Card.Body>
        </Card>
        
        */}

        {(related ?? []).length > 0 && (
          <div>
            <div className={styles.relatedTitle}>More in {book.category}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px,1fr))', gap: 14 }}>
              {related!.map(b => <BookCard key={b.book_id} book={b} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
