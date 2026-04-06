import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { search, page = 1, pageSize = 100, includeDisabled = false } = params as any;

  const where: any = {};
  if (!includeDisabled) where.disabledAt = null;
  if (search) where.name = { contains: search, mode: 'insensitive' };

  const [data, total] = await Promise.all([
    prisma.establishment.findMany({
      where,
      include: {
        businessKind: { select: { name: true, code: true } },
        deliveryZone: { select: { name: true } },
        consortiumLinks: { include: { consortium: { select: { name: true } } }, where: { disabledAt: null } },
      },
      orderBy: { name: 'asc' },
      skip: ((page as number) - 1) * (pageSize as number),
      take: pageSize as number,
    }),
    prisma.establishment.count({ where }),
  ]);

  return { data, total, page, pageSize, totalPages: Math.ceil(total / (pageSize as number)) };
};

const getById: RpcHandler = async (params) => {
  const { id } = params as { id: string };
  const est = await prisma.establishment.findUnique({
    where: { id },
    include: {
      businessKind: true,
      deliveryZone: true,
      consortiumLinks: { include: { consortium: true }, where: { disabledAt: null } },
      userGroupLinks: { include: { userGroup: true }, where: { disabledAt: null } },
      zoneLinks: { include: { deliveryZone: true }, where: { disabledAt: null } },
      paymentMethods: { include: { paymentMethod: true } },
    },
  });
  if (!est) throw RpcError.notFound('Establishment not found');
  return est;
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;
  return prisma.establishment.create({
    data: {
      name: data.name,
      address: data.address,
      latitude: data.latitude,
      longitude: data.longitude,
      email: data.email,
      phone: data.phone,
      deliveryZoneId: data.deliveryZoneId,
      businessKindId: data.businessKindId,
      billingConfig: data.billingConfig,
      comment: data.comment,
      createdBy: ctx.userName!,
    },
  });
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;
  return prisma.establishment.update({
    where: { id },
    data: { ...data, updatedBy: ctx.userName, updatedAt: new Date() },
  });
};

const disable: RpcHandler = async (params, ctx) => {
  const { id } = params as { id: string };
  await prisma.establishment.update({
    where: { id },
    data: { disabledAt: new Date(), disabledBy: ctx.userName },
  });
  return { success: true };
};

export const establishmentMethods: Record<string, RpcHandler> = {
  search,
  getById,
  create,
  update,
  disable,
};
