"use client";

import { useState, useEffect } from "react";
import { Users, Plus, Trash2, Mail, Loader2, UserPlus, Crown, ChevronDown, ChevronRight } from "lucide-react";
import { dashApi, Team, TeamMember } from "@/lib/auth-api";

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<Record<string, TeamMember[]>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamDesc, setNewTeamDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const [inviteEmail, setInviteEmail] = useState<Record<string, string>>({});
  const [inviting, setInviting] = useState<Record<string, boolean>>({});

  useEffect(() => {
    dashApi.getTeams()
      .then(setTeams)
      .catch(() => setErr("Failed to load teams"))
      .finally(() => setLoading(false));
  }, []);

  const toggleExpand = async (teamId: string) => {
    if (expanded === teamId) { setExpanded(null); return; }
    setExpanded(teamId);
    if (!members[teamId]) {
      const m = await dashApi.getMembers(teamId).catch(() => []);
      setMembers(prev => ({ ...prev, [teamId]: m }));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true); setErr("");
    try {
      const t = await dashApi.createTeam(newTeamName, newTeamDesc || undefined);
      setTeams(prev => [t, ...prev]);
      setNewTeamName(""); setNewTeamDesc(""); setShowCreate(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setCreating(false);
    }
  };

  const handleInvite = async (teamId: string) => {
    const email = inviteEmail[teamId];
    if (!email) return;
    setInviting(prev => ({ ...prev, [teamId]: true }));
    try {
      await dashApi.inviteMember(teamId, email);
      setInviteEmail(prev => ({ ...prev, [teamId]: "" }));
      const m = await dashApi.getMembers(teamId);
      setMembers(prev => ({ ...prev, [teamId]: m }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Invite failed");
    } finally {
      setInviting(prev => ({ ...prev, [teamId]: false }));
    }
  };

  const handleRemoveMember = async (teamId: string, memberId: string) => {
    try {
      await dashApi.removeMember(teamId, memberId);
      setMembers(prev => ({ ...prev, [teamId]: prev[teamId].filter(m => m.id !== memberId) }));
    } catch { /* ignore */ }
  };

  const handleDeleteTeam = async (teamId: string) => {
    if (!confirm("Delete this team?")) return;
    try {
      await dashApi.deleteTeam(teamId);
      setTeams(prev => prev.filter(t => t.id !== teamId));
      if (expanded === teamId) setExpanded(null);
    } catch { /* ignore */ }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Teams</h1>
        <p>Create teams and invite collaborators to share workflows.</p>
      </div>

      {err && <div className="auth-err" style={{ marginBottom: 16 }}>{err}</div>}

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <button className="dash-btn-primary" onClick={() => setShowCreate(v => !v)}>
          <Plus size={14} /> New team
        </button>
      </div>

      {showCreate && (
        <div className="dash-panel" style={{ marginBottom: 16 }}>
          <h2 className="dash-panel-title">Create team</h2>
          <form onSubmit={handleCreate} className="dash-form">
            <div className="dash-field">
              <label>Team name</label>
              <input value={newTeamName} onChange={e => setNewTeamName(e.target.value)} required placeholder="Acme Corp" />
            </div>
            <div className="dash-field">
              <label>Description <span style={{ color: "#94a3b8", fontWeight: 400 }}>(optional)</span></label>
              <input value={newTeamDesc} onChange={e => setNewTeamDesc(e.target.value)} placeholder="What this team works on" />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="dash-btn-primary" disabled={creating}>
                {creating ? <><Loader2 size={14} className="auth-spin" /> Creating…</> : "Create team"}
              </button>
              <button type="button" className="dash-btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="dash-empty">Loading…</div>
      ) : teams.length === 0 ? (
        <div className="dash-empty">
          <Users size={28} />
          <p>No teams yet. Create one to collaborate with others.</p>
        </div>
      ) : (
        <div className="dash-team-list">
          {teams.map(team => (
            <div key={team.id} className="dash-panel dash-team-card">
              <div className="dash-team-header">
                <button className="dash-team-toggle" onClick={() => toggleExpand(team.id)}>
                  {expanded === team.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                <div className="dash-team-icon"><Users size={18} /></div>
                <div style={{ flex: 1 }}>
                  <p className="dash-team-name">{team.name}</p>
                  {team.description && <p className="dash-team-desc">{team.description}</p>}
                </div>
                <span className="dash-team-plan">{team.plan_tier}</span>
                <button className="dash-revoke-btn" onClick={() => handleDeleteTeam(team.id)}>
                  <Trash2 size={13} />
                </button>
              </div>

              {expanded === team.id && (
                <div className="dash-team-members">
                  {/* Invite */}
                  <div className="dash-invite-row">
                    <Mail size={14} color="#94a3b8" />
                    <input
                      type="email"
                      placeholder="Invite by email…"
                      value={inviteEmail[team.id] ?? ""}
                      onChange={e => setInviteEmail(prev => ({ ...prev, [team.id]: e.target.value }))}
                      className="dash-invite-input"
                    />
                    <button
                      className="dash-btn-primary"
                      style={{ padding: "6px 12px" }}
                      onClick={() => handleInvite(team.id)}
                      disabled={inviting[team.id]}
                    >
                      {inviting[team.id] ? <Loader2 size={13} className="auth-spin" /> : <UserPlus size={13} />}
                    </button>
                  </div>

                  {(members[team.id] ?? []).map(m => (
                    <div key={m.id} className="dash-member-row">
                      <div className="dash-member-avatar">
                        {m.invited_email[0].toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="dash-member-email">{m.invited_email}</p>
                        <p className="dash-member-meta">
                          {m.role === "owner" && <Crown size={10} />} {m.role} · {m.status}
                        </p>
                      </div>
                      {m.role !== "owner" && (
                        <button className="dash-revoke-btn" onClick={() => handleRemoveMember(team.id, m.id)}>
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
