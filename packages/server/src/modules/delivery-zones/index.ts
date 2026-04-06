import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { search } = params as any;
  const where: any = { disabledAt: null };
  if (search) where.name = { contains: search, mode: 'insensitive' };
  return prisma.deliveryZone.findMany({
    where, orderBy: { name: 'asc' },
    include: { establishments: { where: { disabledAt: null }, select: { name: true, id: true } } },
  });
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;
  return prisma.deliveryZone.create({
    data: { name: data.name, address: data.address, polygon: data.polygon, createdBy: ctx.userName! },
  });
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;
  return prisma.deliveryZone.update({ where: { id }, data: { ...data, updatedBy: ctx.userName } });
};

const disable: RpcHandler = async (params, ctx) => {
  const { id } = params as { id: string };
  await prisma.deliveryZone.update({ where: { id }, data: { disabledAt: new Date(), disabledBy: ctx.userName } });
  return { success: true };
};

export const deliveryZoneMethods: Record<string, RpcHandler> = { search, create, update, disable };
