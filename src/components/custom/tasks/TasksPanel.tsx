"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, CheckCircle2, Circle } from "lucide-react";

type Task = { id: string; text: string; done: boolean; createdAt: number };
const KEY = "amazecc.tasks.v1";

function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && typeof t.id === "string" && typeof t.text === "string")
      .map((t) => ({
        id: String(t.id),
        text: String(t.text),
        done: Boolean(t.done),
        createdAt: typeof t.createdAt === "number" ? t.createdAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveTasks(tasks: Task[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  } catch {
    /* ignore */
  }
}

export default function TasksPanel() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");

  useEffect(() => {
    setTasks(loadTasks());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveTasks(tasks);
  }, [tasks, loaded]);

  const add = () => {
    const v = text.trim();
    if (!v) return;
    setTasks((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, text: v, done: false, createdAt: Date.now() },
      ...prev,
    ]);
    setText("");
  };

  const toggle = (id: string) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id: string) => setTasks((prev) => prev.filter((t) => t.id !== id));

  const remaining = tasks.filter((t) => !t.done).length;

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm" data-feature="tasks">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-foreground">Tasks</h3>
          <p className="text-xs text-muted-foreground">{remaining} open</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="Add a task..."
          className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
          aria-label="New task"
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          aria-label="Add task"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>
      <ul className="mt-3 space-y-2">
        {tasks.length === 0 ? (
          <li className="text-xs text-muted-foreground">No tasks yet.</li>
        ) : (
          tasks.map((t) => (
            <li
              key={t.id}
              className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-2"
            >
              <button
                type="button"
                onClick={() => toggle(t.id)}
                className="text-muted-foreground hover:text-foreground"
                aria-label={t.done ? "Mark undone" : "Mark done"}
              >
                {t.done ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Circle className="h-4 w-4" />}
              </button>
              <span className={`flex-1 text-sm ${t.done ? "text-muted-foreground line-through" : "text-foreground"}`}>
                {t.text}
              </span>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="text-muted-foreground hover:text-destructive"
                aria-label="Delete task"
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
