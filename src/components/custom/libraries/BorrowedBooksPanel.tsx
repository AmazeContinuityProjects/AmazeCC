"use client";

import { useEffect, useState } from "react";
import { BookMarked, Plus, Trash2, RotateCcw } from "lucide-react";

type BorrowedBook = { id: string; title: string; dueDate: string; returned: boolean };
const KEY = "amazecc.borrowedBooks.v1";

function loadBooks(): BorrowedBook[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((b) => b && typeof b.title === "string")
      .map((b) => ({
        id: String(b.id ?? Date.now()),
        title: String(b.title),
        dueDate: typeof b.dueDate === "string" ? b.dueDate : "",
        returned: Boolean(b.returned),
      }));
  } catch {
    return [];
  }
}

function saveBooks(books: BorrowedBook[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(books));
  } catch {
    /* ignore */
  }
}

export default function BorrowedBooksPanel() {
  const [books, setBooks] = useState<BorrowedBook[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    setBooks(loadBooks());
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) saveBooks(books);
  }, [books, loaded]);

  const add = () => {
    const v = title.trim();
    if (!v) return;
    setBooks((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title: v, dueDate, returned: false },
      ...prev,
    ]);
    setTitle("");
    setDueDate("");
  };

  const toggleReturned = (id: string) =>
    setBooks((prev) => prev.map((b) => (b.id === id ? { ...b, returned: !b.returned } : b)));
  const remove = (id: string) => setBooks((prev) => prev.filter((b) => b.id !== id));

  const active = books.filter((b) => !b.returned).length;

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm" data-feature="borrowed-books">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookMarked className="h-4 w-4 text-foreground" />
          <div>
            <h3 className="text-sm font-extrabold text-foreground">Borrowed books</h3>
            <p className="text-xs text-muted-foreground">{active} borrowed</p>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="Book title..."
          className="min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
          aria-label="Book title"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
          aria-label="Due date"
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center justify-center gap-1 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          aria-label="Add borrowed book"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>

      <ul className="mt-3 space-y-2">
        {books.length === 0 ? (
          <li className="text-xs text-muted-foreground">No borrowed books tracked.</li>
        ) : (
          books.map((b) => (
            <li
              key={b.id}
              className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-2"
            >
              <button
                type="button"
                onClick={() => toggleReturned(b.id)}
                className="text-muted-foreground hover:text-foreground"
                aria-label={b.returned ? "Mark as borrowed" : "Mark as returned"}
              >
                <RotateCcw className={`h-4 w-4 ${b.returned ? "text-emerald-500" : ""}`} />
              </button>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm truncate ${b.returned ? "text-muted-foreground line-through" : "text-foreground"}`}
                >
                  {b.title}
                </p>
                {b.dueDate ? <p className="text-[11px] text-muted-foreground">Due {b.dueDate}</p> : null}
              </div>
              <button
                type="button"
                onClick={() => remove(b.id)}
                className="text-muted-foreground hover:text-destructive"
                aria-label="Remove book"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
