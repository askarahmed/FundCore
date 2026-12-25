'use client';

import React, { useState } from 'react';
import { UserPlus, Shield, Check } from 'lucide-react';
import { AMSDatabase, MakerCheckerType, ModulePermission, Role, User } from '@/lib/types';
import { Modal, StatusBadge } from '../ui';

export function UsersRbacModule({
  db,
  currentUser,
  onRefresh,
  notify,
}: {
  db: AMSDatabase;
  currentUser: User;
  onRefresh: (newDb: AMSDatabase) => void;
  notify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [subTab, setSubTab] = useState<'USERS' | 'RBAC'>('USERS');
  const [showAddUser, setShowAddUser] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role>(db.roles[0]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('Fund Operations');
  const [roleId, setRoleId] = useState(db.roles[1]?.id || db.roles[0].id);
  const [mcType, setMcType] = useState<MakerCheckerType>('MAKER');

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'CREATE_USER',
        actorId: currentUser.id,
        fullName,
        email,
        employeeId,
        department,
        roleId,
        makerCheckerType: mcType,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`User ${fullName} created.`, 'success');
      onRefresh(data.db);
      setShowAddUser(false);
      setFullName('');
      setEmail('');
      setEmployeeId('');
    }
  }

  async function toggleStatus(userId: string) {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'TOGGLE_USER_STATUS', actorId: currentUser.id, userId }),
    });
    const data = await res.json();
    if (data.ok) {
      notify('User status updated.', 'success');
      onRefresh(data.db);
    }
  }

  async function togglePermission(
    role: Role,
    moduleName: ModulePermission['module'],
    field: 'canView' | 'canCreate' | 'canApprove' | 'canDelete' | 'canExport'
  ) {
    const updated = role.permissions.map((p) =>
      p.module === moduleName ? { ...p, [field]: !p[field] } : p
    );
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'UPDATE_ROLE_PERMISSIONS',
        actorId: currentUser.id,
        roleId: role.id,
        permissions: updated,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      onRefresh(data.db);
      const refreshedRole = data.db.roles.find((r: Role) => r.id === role.id);
      if (refreshedRole) setSelectedRole(refreshedRole);
      notify(`Updated ${role.name} permission for ${moduleName}.`, 'success');
    }
  }

  const activeRole = db.roles.find((r) => r.id === selectedRole.id) || db.roles[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Admin, Users & RBAC Permission Matrix</h2>
          <p className="text-sm text-slate-500">
            Manage internal back-office staff, Maker-Checker designations, and granular module permissions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-white border border-slate-200 rounded-xl p-1 flex">
            <button
              onClick={() => setSubTab('USERS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                subTab === 'USERS' ? 'bg-emerald-700 text-white' : 'text-slate-600'
              }`}
            >
              Internal Users ({db.users.length})
            </button>
            <button
              onClick={() => setSubTab('RBAC')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                subTab === 'RBAC' ? 'bg-emerald-700 text-white' : 'text-slate-600'
              }`}
            >
              RBAC Matrix ({db.roles.length} Roles)
            </button>
          </div>
          {subTab === 'USERS' && (
            <button
              onClick={() => setShowAddUser(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
            >
              <UserPlus className="w-4 h-4" /> New User
            </button>
          )}
        </div>
      </div>

      {subTab === 'USERS' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Employee ID</th>
                <th className="px-4 py-3">Full Name & Email</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Assigned Role</th>
                <th className="px-4 py-3">Maker-Checker</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.users.map((u) => {
                const role = db.roles.find((r) => r.id === u.roleId);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.employeeId}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{u.fullName}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{u.department}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{role?.name}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                        {u.makerCheckerType}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleStatus(u.id)}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 h-fit">
            <div className="text-xs font-semibold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-700" /> System Roles
            </div>
            {db.roles.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedRole(r)}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  activeRole.id === r.id
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold text-sm">{r.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">{r.description}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{activeRole.name} — Granular Module Permissions</h3>
                <p className="text-xs text-slate-500">Click any checkbox to toggle permission in real time.</p>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left">Module</th>
                  <th className="px-4 py-3 text-center">View</th>
                  <th className="px-4 py-3 text-center">Create / Maker</th>
                  <th className="px-4 py-3 text-center">Approve / Checker</th>
                  <th className="px-4 py-3 text-center">Delete</th>
                  <th className="px-4 py-3 text-center">Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRole.permissions.map((perm) => (
                  <tr key={perm.module} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{perm.module}</td>
                    {(['canView', 'canCreate', 'canApprove', 'canDelete', 'canExport'] as const).map((field) => (
                      <td key={field} className="px-4 py-3 text-center">
                        <button
                          onClick={() => togglePermission(activeRole, perm.module, field)}
                          className={`w-6 h-6 rounded-md inline-flex items-center justify-center border transition ${
                            perm[field]
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={showAddUser} onClose={() => setShowAddUser(false)} title="Create Back-Office User" maxWidth="max-w-lg">
        <form onSubmit={createUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="e.g. Saad Al-Mutairi"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Employee ID</label>
              <input
                required
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="EMP-1006"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Corporate Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="s.almutairi@alriyadah-am.sa"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {db.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
              <select
                value={mcType}
                onChange={(e) => setMcType(e.target.value as MakerCheckerType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="MAKER">MAKER</option>
                <option value="CHECKER">CHECKER</option>
                <option value="DUAL">DUAL</option>
                <option value="ADMIN">ADMIN</option>
                <option value="VIEWER">VIEWER</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddUser(false)} className="px-4 py-2 rounded-xl border text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">
              Create User
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
