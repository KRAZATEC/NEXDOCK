import React, { useState } from "react";
import { Check, Edit3, Layers, Plus, Trash2 } from "lucide-react";
import { useDockStore } from "../../stores/useDockStore";
import { api } from "../../services/api";
import { Profile } from "../../types";

export const ProfilesView: React.FC = () => {
  const { settings, profiles, switchProfile, refreshProfiles } = useDockStore();
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const profile: Profile = {
      id: `prof-${Date.now()}`,
      name,
      icon: "Layers",
      description: newDesc.trim() || "Custom workspace profile",
      isDefault: false,
      pinnedAppIds: [],
      createdAt: new Date().toISOString(),
    };
    await api.saveProfile(profile);
    await refreshProfiles();
    await switchProfile(profile.id);
    setNewName("");
    setNewDesc("");
  };

  const handleRename = async (p: Profile) => {
    if (!editName.trim()) return;
    await api.saveProfile({ ...p, name: editName.trim() });
    await refreshProfiles();
    setEditingId(null);
  };

  const handleDelete = async (id: string) => {
    await api.deleteProfile(id);
    if (settings.activeProfileId === id) {
      await switchProfile("developer");
    }
    await refreshProfiles();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-zinc-100">
          Workspace Profiles
        </h2>
        <p className="text-xs text-zinc-400">
          Each profile stores its own widget layout and productivity setup in SQLite.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {profiles.map((p) => {
          const active = p.id === settings.activeProfileId;
          return (
            <div
              key={p.id}
              className={`nx-glass rounded-2xl p-4 flex flex-col justify-between gap-3 border transition-all ${
                active ? "border-violet-500/60 bg-violet-500/10" : ""
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Layers className="w-4 h-4 text-violet-400" />
                  {active && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-600 text-white font-medium">
                      Active
                    </span>
                  )}
                </div>

                {editingId === p.id ? (
                  <div className="flex gap-1">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 bg-white/10 rounded px-2 py-0.5 text-xs text-zinc-100 focus:outline-none"
                    />
                    <button
                      onClick={() => handleRename(p)}
                      className="p-1 rounded bg-emerald-600 text-white"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="text-sm font-semibold text-zinc-100">
                    {p.name}
                  </div>
                )}

                <p className="text-[11px] text-zinc-400 line-clamp-2">
                  {p.description}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <button
                  onClick={() => switchProfile(p.id)}
                  disabled={active}
                  className="text-xs font-medium text-violet-300 hover:text-violet-200 disabled:opacity-40"
                >
                  {active ? "Selected" : "Switch"}
                </button>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditingId(p.id);
                      setEditName(p.name);
                    }}
                    title="Rename"
                    className="p-1 rounded hover:bg-white/10 text-zinc-400"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {!p.isDefault && (
                    <button
                      onClick={() => handleDelete(p.id)}
                      title="Delete Profile"
                      className="p-1 rounded hover:bg-red-500/20 text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Custom Profile */}
      <form
        onSubmit={handleCreate}
        className="nx-glass rounded-2xl p-4 flex items-end gap-3"
      >
        <div className="flex-1 space-y-1">
          <label className="text-[11px] text-zinc-400">New Profile Name</label>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g., Trading, Design, Gaming"
            className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-violet-500/50"
          />
        </div>
        <div className="flex-1 space-y-1">
          <label className="text-[11px] text-zinc-400">Description</label>
          <input
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Optional description"
            className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-violet-500/50"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Create
        </button>
      </form>
    </div>
  );
};
