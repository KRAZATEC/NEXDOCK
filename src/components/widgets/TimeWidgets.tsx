import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Flag } from "lucide-react";

export const DigitalClockWidget: React.FC = () => {
  const [now, setNow] = useState(() => new Date());
  const [use24h, setUse24h] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="flex flex-col items-start justify-center gap-1">
      <div className="flex items-baseline justify-between w-full">
        <span className="text-3xl font-semibold tracking-tight tabular-nums text-zinc-50">
          {now.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: !use24h,
          })}
        </span>
        <button
          onClick={() => setUse24h((v) => !v)}
          className="text-[10px] px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-zinc-300"
        >
          {use24h ? "24H" : "12H"}
        </button>
      </div>
      <span className="text-xs text-zinc-400">
        {now.toLocaleDateString([], {
          weekday: "long",
          month: "short",
          day: "numeric",
          year: "numeric",
        })}
      </span>
    </div>
  );
};

export const AnalogClockWidget: React.FC = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const sec = now.getSeconds() * 6;
  const min = now.getMinutes() * 6 + now.getSeconds() * 0.1;
  const hr = (now.getHours() % 12) * 30 + now.getMinutes() * 0.5;

  return (
    <div className="flex items-center justify-center gap-4">
      <svg viewBox="0 0 100 100" className="w-24 h-24">
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="rgba(255,255,255,0.03)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="2"
        />
        {[...Array(12)].map((_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          const x1 = 50 + Math.sin(angle) * 38;
          const y1 = 50 - Math.cos(angle) * 38;
          const x2 = 50 + Math.sin(angle) * 43;
          const y2 = 50 - Math.cos(angle) * 43;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="rgba(255,255,255,0.35)"
              strokeWidth={i % 3 === 0 ? "2" : "1"}
            />
          );
        })}
        <line
          x1="50"
          y1="50"
          x2="50"
          y2="27"
          stroke="#FAFAFA"
          strokeWidth="3"
          strokeLinecap="round"
          transform={`rotate(${hr} 50 50)`}
        />
        <line
          x1="50"
          y1="50"
          x2="50"
          y2="18"
          stroke="#A1A1AA"
          strokeWidth="2"
          strokeLinecap="round"
          transform={`rotate(${min} 50 50)`}
        />
        <line
          x1="50"
          y1="55"
          x2="50"
          y2="14"
          stroke="#8B5CF6"
          strokeWidth="1.3"
          strokeLinecap="round"
          transform={`rotate(${sec} 50 50)`}
        />
        <circle cx="50" cy="50" r="2.5" fill="#8B5CF6" />
      </svg>
      <div className="text-xs text-zinc-400 space-y-0.5">
        <div className="text-zinc-200 font-medium">Local Time</div>
        <div>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
      </div>
    </div>
  );
};

export const WorldClockWidget: React.FC = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(id);
  }, []);

  const zones = [
    { label: "New York", tz: "America/New_York" },
    { label: "London", tz: "Europe/London" },
    { label: "Tokyo", tz: "Asia/Tokyo" },
    { label: "UTC", tz: "UTC" },
  ];

  return (
    <div className="grid grid-cols-2 gap-2">
      {zones.map((z) => (
        <div key={z.tz} className="rounded-lg bg-white/[0.04] px-2.5 py-1.5">
          <div className="text-[10px] text-zinc-400">{z.label}</div>
          <div className="text-sm font-medium tabular-nums text-zinc-100">
            {now.toLocaleTimeString([], {
              timeZone: z.tz,
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export const StopwatchWidget: React.FC = () => {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);

  useEffect(() => {
    if (!running) return;
    const start = Date.now() - elapsedMs;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 50);
    return () => window.clearInterval(id);
  }, [running]);

  const fmt = (ms: number) => {
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-2">
      <div className="text-2xl font-semibold tabular-nums text-zinc-100">
        {fmt(elapsedMs)}
      </div>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setRunning((r) => !r)}
          className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs flex items-center gap-1"
        >
          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          {running ? "Pause" : "Start"}
        </button>
        <button
          onClick={() => setLaps((l) => [elapsedMs, ...l].slice(0, 3))}
          disabled={!running}
          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs text-zinc-200 flex items-center gap-1"
        >
          <Flag className="w-3 h-3" /> Lap
        </button>
        <button
          onClick={() => {
            setRunning(false);
            setElapsedMs(0);
            setLaps([]);
          }}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-300"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
      {laps.length > 0 && (
        <div className="text-[11px] text-zinc-400 flex gap-2">
          {laps.map((l, i) => (
            <span key={i} className="tabular-nums">
              #{laps.length - i} {fmt(l)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export const CountdownWidget: React.FC = () => {
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span
          className={`text-2xl font-semibold tabular-nums ${
            secondsLeft === 0 ? "text-amber-400" : "text-zinc-100"
          }`}
        >
          {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
        </span>
        <div className="flex gap-1">
          {[1, 5, 10, 15].map((m) => (
            <button
              key={m}
              onClick={() => {
                setRunning(false);
                setSecondsLeft(m * 60);
              }}
              className="px-1.5 py-0.5 rounded bg-white/[0.07] hover:bg-white/15 text-[10px] text-zinc-300"
            >
              {m}m
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-1.5">
        <button
          onClick={() => setRunning((r) => !r)}
          className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs flex items-center gap-1"
        >
          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          {running ? "Pause" : "Start"}
        </button>
        <button
          onClick={() => {
            setRunning(false);
            setSecondsLeft(300);
          }}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-300"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
