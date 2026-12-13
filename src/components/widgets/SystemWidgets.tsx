import React from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { useDockStore } from "../../stores/useDockStore";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

export const CpuMonitorWidget: React.FC = () => {
  const { metrics, cpuHistory } = useDockStore();
  if (!metrics) {
    return <div className="text-xs text-zinc-400">Sampling Windows CPU...</div>;
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <div>
          <span className="text-2xl font-semibold tabular-nums text-zinc-100">
            {metrics.cpuUsagePercent.toFixed(1)}%
          </span>
          <span className="ml-2 text-[11px] text-zinc-400">
            {metrics.cpuCores} cores
          </span>
        </div>
        <span className="text-[10px] text-zinc-500 truncate max-w-[140px]">
          {metrics.cpuBrand}
        </span>
      </div>
      <div className="h-20 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={cpuHistory}>
            <defs>
              <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.5} />
                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <Tooltip
              contentStyle={{
                background: "#18181b",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: "8px",
                fontSize: "11px",
              }}
            />
            <Area
              type="monotone"
              dataKey="cpu"
              stroke="#8B5CF6"
              strokeWidth={2}
              fill="url(#cpuGrad)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const RamMonitorWidget: React.FC = () => {
  const { metrics } = useDockStore();
  if (!metrics) {
    return <div className="text-xs text-zinc-400">Reading memory...</div>;
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between">
        <span className="text-2xl font-semibold tabular-nums text-zinc-100">
          {metrics.ramUsagePercent.toFixed(0)}%
        </span>
        <span className="text-xs text-zinc-400 tabular-nums">
          {formatBytes(metrics.ramUsedBytes)} / {formatBytes(metrics.ramTotalBytes)}
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all"
          style={{ width: `${Math.min(100, metrics.ramUsagePercent)}%` }}
        />
      </div>
      <div className="text-[11px] text-zinc-400">
        Available: {formatBytes(metrics.ramAvailableBytes)}
      </div>
    </div>
  );
};

export const NetworkMonitorWidget: React.FC = () => {
  const { metrics } = useDockStore();
  if (!metrics) {
    return <div className="text-xs text-zinc-400">Reading network...</div>;
  }

  return (
    <div className="space-y-2">
      <div className="text-[11px] text-zinc-400 truncate">
        {metrics.network.interfaceName}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-white/[0.04] p-2">
          <div className="text-[10px] text-zinc-400">Download</div>
          <div className="text-sm font-semibold tabular-nums text-emerald-400">
            {formatBytes(metrics.network.rxBytesPerSec)}/s
          </div>
        </div>
        <div className="rounded-xl bg-white/[0.04] p-2">
          <div className="text-[10px] text-zinc-400">Upload</div>
          <div className="text-sm font-semibold tabular-nums text-cyan-400">
            {formatBytes(metrics.network.txBytesPerSec)}/s
          </div>
        </div>
      </div>
    </div>
  );
};

export const StorageMonitorWidget: React.FC = () => {
  const { metrics } = useDockStore();
  if (!metrics) {
    return <div className="text-xs text-zinc-400">Reading disks...</div>;
  }

  return (
    <div className="space-y-2 max-h-28 overflow-y-auto nx-scroll pr-1">
      {metrics.disks.slice(0, 3).map((d) => (
        <div key={d.mountPoint} className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-zinc-200 font-medium">{d.mountPoint}</span>
            <span className="text-zinc-400 tabular-nums">
              {formatBytes(d.availableBytes)} free / {formatBytes(d.totalBytes)}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-violet-500"
              style={{ width: `${Math.min(100, d.usagePercent)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export const BatteryMonitorWidget: React.FC = () => {
  const { metrics } = useDockStore();
  if (!metrics) {
    return <div className="text-xs text-zinc-400">Checking power...</div>;
  }
  if (!metrics.battery) {
    return (
      <div className="text-xs text-zinc-400">
        No battery detected (Desktop / AC Power)
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-2xl font-semibold tabular-nums text-zinc-100">
          {metrics.battery.percent}%
        </span>
        <span
          className={`text-xs font-medium ${
            metrics.battery.isCharging ? "text-emerald-400" : "text-zinc-400"
          }`}
        >
          {metrics.battery.statusLabel}
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full transition-all ${
            metrics.battery.percent <= 20 ? "bg-red-500" : "bg-emerald-400"
          }`}
          style={{ width: `${metrics.battery.percent}%` }}
        />
      </div>
    </div>
  );
};

export const SystemUptimeWidget: React.FC = () => {
  const { metrics } = useDockStore();
  if (!metrics) {
    return <div className="text-xs text-zinc-400">Loading system info...</div>;
  }

  const s = metrics.uptimeSeconds;
  const days = Math.floor(s / 86400);
  const hrs = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);

  return (
    <div className="space-y-2">
      <div className="text-xl font-semibold tabular-nums text-zinc-100">
        {days > 0 ? `${days}d ` : ""}
        {hrs}h {mins}m
      </div>
      <div className="text-[11px] text-zinc-400 truncate">
        GPU: {metrics.gpu?.name || "Unavailable"}
      </div>
    </div>
  );
};
