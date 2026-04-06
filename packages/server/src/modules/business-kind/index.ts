import { prisma } from '../../database/client';
import { RpcHandler } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { search } = params as any;
  const where: any = { disabledAt: null };
  if (search) where.name = { contains: search, mode: 'insensitive' };
  return prisma.businessKind.findMany({ where, orderBy: { name: 'asc' } });
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;
  return prisma.businessKind.create({
    data: { name: data.name, code: data.code, comment: data.comment, createdBy: ctx.userName! },
  });
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;
  return prisma.businessKind.update({ where: { id }, data: { ...data, updatedBy: ctx.userName } });
};

const disable: RpcHandler = async (params, ctx) => {
  const { id } = params as { id: string };
  await prisma.businessKind.update({ where: { id }, data: { disabledAt: new Date(), disabledBy: ctx.userName } });
  return { success: true };
};

export const businessKindMethods: Record<string, RpcHandler> = { search, create, update, disable };
