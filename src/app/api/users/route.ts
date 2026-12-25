import { NextRequest, NextResponse } from 'next/server';
import { getDb, logAudit, saveDb, uid } from '@/lib/store';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const actor = db.users.find((u) => u.id === body.actorId) || db.users[0];
  const actorRole = db.roles.find((r) => r.id === actor.roleId)?.name || actor.makerCheckerType;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.10';

  if (body.kind === 'CREATE_USER') {
    const newUser = {
      id: uid('user'),
      fullName: body.fullName,
      email: body.email,
      employeeId: body.employeeId,
      department: body.department,
      roleId: body.roleId,
      makerCheckerType: body.makerCheckerType,
      status: 'ACTIVE' as const,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    logAudit(db, {
      userId: actor.id,
      userName: actor.fullName,
      role: actorRole,
      action: 'CREATE_USER',
      entityType: 'USER',
      entityId: newUser.id,
      newValue: newUser as unknown as Record<string, unknown>,
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, db });
  }

  if (body.kind === 'TOGGLE_USER_STATUS') {
    const target = db.users.find((u) => u.id === body.userId);
    if (!target) return NextResponse.json({ ok: false, error: 'User not found' }, { status: 404 });
    const oldStatus = target.status;
    target.status = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    logAudit(db, {
      userId: actor.id,
      userName: actor.fullName,
      role: actorRole,
      action: 'UPDATE_USER_STATUS',
      entityType: 'USER',
      entityId: target.id,
      oldValue: { status: oldStatus },
      newValue: { status: target.status },
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, db });
  }

  if (body.kind === 'UPDATE_ROLE_PERMISSIONS') {
    const role = db.roles.find((r) => r.id === body.roleId);
    if (!role) return NextResponse.json({ ok: false, error: 'Role not found' }, { status: 404 });
    const oldPerms = role.permissions;
    role.permissions = body.permissions;
    logAudit(db, {
      userId: actor.id,
      userName: actor.fullName,
      role: actorRole,
      action: 'UPDATE_ROLE_RBAC',
      entityType: 'ROLE',
      entityId: role.id,
      oldValue: { permissionsCount: oldPerms.length },
      newValue: { roleName: role.name, updated: true },
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, db });
  }

  if (body.kind === 'CREATE_ROLE') {
    const newRole = {
      id: uid('role'),
      name: body.name,
      description: body.description || '',
      isSystem: false,
      permissions: body.permissions,
    };
    db.roles.push(newRole);
    logAudit(db, {
      userId: actor.id,
      userName: actor.fullName,
      role: actorRole,
      action: 'CREATE_ROLE',
      entityType: 'ROLE',
      entityId: newRole.id,
      newValue: { name: newRole.name },
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, db });
  }

  return NextResponse.json({ ok: false, error: 'Invalid kind' }, { status: 400 });
}
