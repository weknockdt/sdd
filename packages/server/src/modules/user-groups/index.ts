import { prisma } from '../../database/client';
import { RpcHandler } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { search } = params as any;
  const where: any = { disabledAt: null };
  if (search) where.name = { contains: search, mode: 'insensitive' };
  return prisma.sysUserGroup.findMany({ where, orderBy: { name: 'asc' } });
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;
  return prisma.sysUserGroup.create({
    data: { name: data.name, role: data.role, shortId: data.shortId, comment: data.comment, createdBy: ctx.userName! },
  });
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;
  return prisma.sysUserGroup.update({ where: { id }, data: { ...data, updatedBy: ctx.userName } });
};

const disable: RpcHandler = async (params, ctx) => {
  const { id } = params as { id: string };
  await prisma.sysUserGroup.update({ where: { id }, data: { disabledAt: new Date(), disabledBy: ctx.userName } });
  return { success: true };
};

export const userGroupMethods: Record<string, RpcHandler> = { search, create, update, disable };
