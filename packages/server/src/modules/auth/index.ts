import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';
import { generateToken, comparePassword, hashPassword } from '../../middleware/auth';
import { UserRole } from '@finanzas/shared';

// Legacy role mapping (matches CAuthenticationService)
function mapRole(dbRole: string): string {
  const adminRoles = ['#Adm_Asistant#', 'Administrative', 'Dispatcher', 'Business_Manager', 'Human_Resources', 'Administrator'];
  if (adminRoles.includes(dbRole)) return UserRole.ADMIN;
  if (dbRole === 'Establishment') return UserRole.RESTAURANT;
  return UserRole.DRIVER;
}

const login: RpcHandler = async (params) => {
  const { username, password } = params as { username: string; password: string };

  if (!username || !password) {
    throw RpcError.invalidParams('Username and password are required');
  }

  const user = await prisma.sysUser.findFirst({
    where: { name: username, disabledAt: null },
    include: { person: true, group: true },
  });

  if (!user) {
    throw RpcError.unauthorized('Invalid credentials');
  }

  const valid = await comparePassword(password, user.password);
  if (!valid) {
    throw RpcError.unauthorized('Invalid credentials');
  }

  const role = mapRole(user.group.role);
  const token = generateToken({ userId: user.id, userName: user.name, role });

  return {
    token,
    user: {
      id: user.id,
      userName: user.name,
      firstName: user.person.firstName,
      lastName: user.person.lastName,
      role,
      groupName: user.group.name,
    },
  };
};

const changePassword: RpcHandler = async (params, ctx) => {
  const { currentPassword, newPassword } = params as { currentPassword: string; newPassword: string };

  if (!ctx.userId) throw RpcError.unauthorized();

  const user = await prisma.sysUser.findUnique({ where: { id: ctx.userId } });
  if (!user) throw RpcError.notFound('User not found');

  const valid = await comparePassword(currentPassword, user.password);
  if (!valid) throw RpcError.validation('Current password is incorrect');

  const hashed = await hashPassword(newPassword);
  await prisma.sysUser.update({
    where: { id: ctx.userId },
    data: { password: hashed, updatedBy: ctx.userName, updatedAt: new Date() },
  });

  return { success: true };
};

const me: RpcHandler = async (_params, ctx) => {
  if (!ctx.userId) throw RpcError.unauthorized();

  const user = await prisma.sysUser.findUnique({
    where: { id: ctx.userId },
    include: { person: true, group: true },
  });

  if (!user) throw RpcError.notFound('User not found');

  return {
    id: user.id,
    userName: user.name,
    firstName: user.person.firstName,
    lastName: user.person.lastName,
    nickName: user.person.nickName,
    phone: user.person.phone,
    email: user.person.email,
    role: mapRole(user.group.role),
    groupName: user.group.name,
  };
};

export const authMethods: Record<string, RpcHandler> = {
  login,
  changePassword,
  me,
};
