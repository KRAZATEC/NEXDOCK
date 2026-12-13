import React, { useState } from "react";
import { Plus, SlidersHorizontal, X } from "lucide-react";
import { useDockStore } from "../../stores/useDockStore";
import { WIDGET_LIST, WIDGET_REGISTRY } from "./registry";
import { WidgetCard } from "./WidgetCard";
import { WidgetInstance } from "../../types";

export const WidgetHub: React.FC = () => {
  const { settings, widgets, saveWidget, removeWidget } = useDockStore();
  const [editMode, setEditMode] = useState(false);
  const [showAddDrawer, setShowAddDrawer] = useState(false);

  const handleAddWidget = async (type: string) => {
    const def = WIDGET_REGISTRY[type];
    if (!def) return;
    const instance: WidgetInstance = {
      id: `w-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      widgetType: type,
      profileId: settings.activeProfileId,
      enabled: true,
      sortOrder: widgets.length,
      colSpan: def.defaultColSpan,
      rowSpan: def.defaultRowSpan,
      config: {},
    };
    await saveWidget(instance);
    setShowAddDrawer(false);
  };

  const handleResize = async (inst: WidgetInstance) => {
    await saveWidget({
      ...inst,
      colSpan: inst.colSpan === 2 ? 1 : 2,
    });
  };

  const handleMove = async (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= widgets.length) return;
    const a = widgets[idx];
    const b = widgets[target];
    await Promise.all([
      saveWidget({ ...a, sortOrder: target }),
      saveWidget({ ...b, sortOrder: idx }),
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Desktop Widgets
          </h2>
          <p className="text-xs text-zinc-400">
            Modular widgets for your active profile ({settings.activeProfileId})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditMode((e) => !e)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
              editMode
                ? "bg-violet-600/25 border-violet-500/50 text-violet-200"
                : "bg-white/[0.05] border-white/10 text-zinc-300 hover:bg-white/10"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {editMode ? "Done Editing" : "Customize"}
          </button>
          <button
            onClick={() => setShowAddDrawer((s) => !s)}
            className="px-3 py-1.5 rounded-xl text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Widget
          </button>
        </div>
      </div>

      {showAddDrawer && (
        <div className="nx-glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-200">
              Widget Library ({WIDGET_LIST.length} available)
            </span>
            <button
              onClick={() => setShowAddDrawer(false)}
              className="text-zinc-400 hover:text-zinc-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto nx-scroll pr-1">
            {WIDGET_LIST.map((def) => (
              <button
                key={def.type}
                onClick={() => handleAddWidget(def.type)}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-left transition-colors"
              >
                <span className="mt-0.5 text-violet-400">{def.icon}</span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-100 truncate">
                    {def.name}
                  </div>
                  <div className="text-[10px] text-zinc-400 line-clamp-2">
                    {def.description}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {widgets.length === 0 ? (
        <div className="nx-glass rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm text-zinc-300">No widgets in this profile yet.</p>
          <button
            onClick={() => setShowAddDrawer(true)}
            className="px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs text-white"
          >
            Add your first widget
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {widgets.map((inst, idx) => {
            const def = WIDGET_REGISTRY[inst.widgetType];
            if (!def) return null;
            const Comp = def.component;
            return (
              <WidgetCard
                key={inst.id}
                instance={inst}
                title={def.name}
                icon={def.icon}
                editMode={editMode}
                onResize={() => handleResize(inst)}
                onMove={(delta) => handleMove(idx, delta)}
                onRemove={() => removeWidget(inst.id)}
              >
                <Comp instance={inst} />
              </WidgetCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
