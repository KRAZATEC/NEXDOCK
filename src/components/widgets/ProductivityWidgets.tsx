import React, { useEffect, useState } from "react";
import { Check, Pause, Play, Plus, RotateCcw, Trash2 } from "lucide-react";
import { api } from "../../services/api";
import { TodoItem, WidgetInstance } from "../../types";
import { useDockStore } from "../../stores/useDockStore";

export const PomodoroWidget: React.FC = () => {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [cycles, setCycles] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          setRunning(false);
          if (mode === "focus") {
            setCycles((c) => c + 1);
            setMode("break");
            return 5 * 60;
          } else {
            setMode("focus");
            return 25 * 60;
          }
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
            mode === "focus"
              ? "bg-violet-500/20 text-violet-300"
              : "bg-emerald-500/20 text-emerald-300"
          }`}
        >
          {mode === "focus" ? "Focus" : "Break"} • {cycles} cycles
        </span>
      </div>
      <div className="text-2xl font-semibold tabular-nums text-zinc-100">
        {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
      </div>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setRunning((r) => !r)}
          className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs flex items-center gap-1"
        >
          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          {running ? "Pause" : "Start"}
        </button>
        <button
          onClick={() => {
            setRunning(false);
            setMode("focus");
            setSeconds(25 * 60);
          }}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-300"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

export const QuickNotesWidget: React.FC = () => {
  const [content, setContent] = useState("");
  const [savedState, setSavedState] = useState<"idle" | "saving" | "saved">("idle");

  useEffect(() => {
    api.listNotes().then((notes) => {
      if (notes[0]) setContent(notes[0].content);
    });
  }, []);

  const handleChange = (val: string) => {
    setContent(val);
    setSavedState("saving");
  };

  useEffect(() => {
    if (savedState !== "saving") return;
    const t = window.setTimeout(async () => {
      await api.saveNote("default-note", "Scratchpad", content);
      setSavedState("saved");
    }, 450);
    return () => window.clearTimeout(t);
  }, [content, savedState]);

  return (
    <div className="flex flex-col h-full gap-1.5">
      <textarea
        value={content}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Type quick notes (auto-saved to SQLite)..."
        className="w-full flex-1 min-h-[96px] bg-white/[0.04] border border-white/[0.08] rounded-xl p-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 resize-none focus:outline-none focus:border-violet-500/50 nx-scroll"
      />
      <div className="text-[10px] text-zinc-500 text-right">
        {savedState === "saving"
          ? "Saving..."
          : savedState === "saved"
            ? "Saved locally"
            : "Synced"}
      </div>
    </div>
  );
};

export const TodoListWidget: React.FC = () => {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [draft, setDraft] = useState("");

  const load = async () => {
    const list = await api.listTodos();
    setTodos(list);
  };

  useEffect(() => {
    load();
  }, []);

  const addTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    await api.upsertTodo(`todo-${Date.now()}`, text, false);
    setDraft("");
    await load();
  };

  const toggleTodo = async (item: TodoItem) => {
    await api.upsertTodo(item.id, item.text, !item.completed);
    await load();
  };

  const removeTodo = async (id: string) => {
    await api.deleteTodo(id);
    await load();
  };

  return (
    <div className="flex flex-col gap-2 h-full">
      <form onSubmit={addTodo} className="flex gap-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add task..."
          className="flex-1 bg-white/[0.05] border border-white/[0.08] rounded-lg px-2.5 py-1 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/50"
        />
        <button
          type="submit"
          className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </form>
      <div className="space-y-1 max-h-24 overflow-y-auto nx-scroll pr-1">
        {todos.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between gap-2 text-xs py-1 px-1.5 rounded-lg hover:bg-white/[0.04] group"
          >
            <button
              onClick={() => toggleTodo(t)}
              className="flex items-center gap-2 text-left flex-1 min-w-0"
            >
              <span
                className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                  t.completed
                    ? "bg-emerald-500/30 border-emerald-400 text-emerald-300"
                    : "border-zinc-500"
                }`}
              >
                {t.completed && <Check className="w-2.5 h-2.5" />}
              </span>
              <span
                className={`truncate ${
                  t.completed ? "line-through text-zinc-500" : "text-zinc-200"
                }`}
              >
                {t.text}
              </span>
            </button>
            <button
              onClick={() => removeTodo(t.id)}
              className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-red-400"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DailyGoalsWidget: React.FC<{ instance: WidgetInstance }> = ({
  instance,
}) => {
  const { saveWidget } = useDockStore();
  const goals: { text: string; done: boolean }[] = Array.isArray(
    instance.config?.goals,
  )
    ? (instance.config.goals as { text: string; done: boolean }[])
    : [
        { text: "Deep work session", done: false },
        { text: "Inbox zero", done: false },
      ];

  const [draft, setDraft] = useState("");

  const persistGoals = async (next: { text: string; done: boolean }[]) => {
    await saveWidget({
      ...instance,
      config: { ...instance.config, goals: next },
    });
  };

  const completed = goals.filter((g) => g.done).length;
  const pct = goals.length > 0 ? Math.round((completed / goals.length) * 100) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-zinc-400">
        <span>
          {completed}/{goals.length} completed
        </span>
        <span className="text-cyan-400 font-medium">{pct}%</span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="space-y-1 max-h-20 overflow-y-auto nx-scroll">
        {goals.map((g, idx) => (
          <button
            key={idx}
            onClick={() => {
              const next = goals.map((item, i) =>
                i === idx ? { ...item, done: !item.done } : item,
              );
              persistGoals(next);
            }}
            className="w-full flex items-center gap-2 text-xs text-left py-0.5"
          >
            <span
              className={`w-3 h-3 rounded-full border ${
                g.done ? "bg-cyan-400 border-cyan-400" : "border-zinc-500"
              }`}
            />
            <span className={g.done ? "line-through text-zinc-500" : "text-zinc-200"}>
              {g.text}
            </span>
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          persistGoals([...goals, { text: draft.trim(), done: false }]);
          setDraft("");
        }}
        className="flex gap-1"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="New goal..."
          className="flex-1 bg-white/[0.05] border border-white/[0.08] rounded-lg px-2 py-1 text-[11px] text-zinc-100 focus:outline-none"
        />
      </form>
    </div>
  );
};
