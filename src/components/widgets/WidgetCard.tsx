import React from "react";
import { ArrowLeft, ArrowRight, Maximize2, Minimize2, Trash2 } from "lucide-react";
import { WidgetInstance } from "../../types";

interface WidgetCardProps {
  instance: WidgetInstance;
  title: string;
  icon: React.ReactNode;
  editMode: boolean;
  onResize: () => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  children: React.ReactNode;
}

class WidgetErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="text-xs text-red-400 py-4 text-center">
          Widget encountered an error and was isolated safely.
        </div>
      );
    }
    return this.props.children;
  }
}

export const WidgetCard: React.FC<WidgetCardProps> = ({
  instance,
  title,
  icon,
  editMode,
  onResize,
  onMove,
  onRemove,
  children,
}) => {
  return (
    <div
      className={`${
        instance.colSpan === 2 ? "col-span-2" : "col-span-1"
      } nx-glass rounded-2xl p-4 flex flex-col justify-between transition-all hover:border-white/20`}
      style={{ minHeight: "172px" }}
    >
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
          <span className="text-violet-400">{icon}</span>
          <span>{title}</span>
        </div>

        {editMode && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => onMove(-1)}
              title="Move Left"
              className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-zinc-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onMove(1)}
              title="Move Right"
              className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-zinc-100"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onResize}
              title={instance.colSpan === 2 ? "Shrink to 1x1" : "Expand to 2x1"}
              className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-zinc-100"
            >
              {instance.colSpan === 2 ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              onClick={onRemove}
              title="Remove Widget"
              className="p-1 rounded-md hover:bg-red-500/20 text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col justify-center">
        <WidgetErrorBoundary>{children}</WidgetErrorBoundary>
      </div>
    </div>
  );
};
