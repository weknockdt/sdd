import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';
import { hashPassword } from '../../middleware/auth';

const search: RpcHandler = async (params) => {
  const { search, page = 1, pageSize = 100 } = params as any;
  const where: any = { disabledAt: null };
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { person: { firstName: { contains: search, mode: 'insensitive' } } },
      { person: { lastName: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const [data, total] = await Promise.all([
    prisma.sysUser.findMany({
      where,
      include: { person: true, group: { select: { name: true, role: true } } },
      skip: ((page as number) - 1) * (pageSize as number),
      take: pageSize as number,
    }),
    prisma.sysUser.count({ where }),
  ]);

  return { data: data.map(u => ({ ...u, password: undefined })), total, page, pageSize };
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;
  const hashed = await hashPassword(data.password);

  const person = await prisma.sysPerson.create({
    data: {
      firstName: data.firstName, lastName: data.lastName,
      nickName: data.nickName, phone: data.phone, email: data.email,
      createdBy: ctx.userName!,
    },
  });

  const user = await prisma.sysUser.create({
    data: {
      name: data.userName, password: hashed,
      personId: person.id, groupId: data.groupId,
      createdBy: ctx.userName!,
    },
  });

  return { ...user, password: undefined };
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;
  const user = await prisma.sysUser.findUnique({ where: { id }, include: { person: true } });
  if (!user) throw RpcError.notFound('User not found');

  if (data.firstName || data.lastName || data.phone || data.email) {
    await prisma.sysPerson.update({
      where: { id: user.personId },
      data: {
        ...(data.firstName && { firstName: data.firstName }),
        ...(data.lastName && { lastName: data.lastName }),
        ...(data.phone && { phone: data.phone }),
        ...(data.email && { email: data.email }),
        updatedBy: ctx.userName,
      },
    });
  }

  if (data.groupId) {
    await prisma.sysUser.update({ where: { id }, data: { groupId: data.groupId, updatedBy: ctx.userName } });
  }

  return { success: true };
};

const disable: RpcHandler = async (params, ctx) => {
  const { id } = params as { id: string };
  await prisma.sysUser.update({ where: { id }, data: { disabledAt: new Date(), disabledBy: ctx.userName } });
  return { success: true };
};

export const userMethods: Record<string, RpcHandler> = { search, create, update, disable };
