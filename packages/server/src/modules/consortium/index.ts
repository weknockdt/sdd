import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { search, page = 1, pageSize = 100 } = params as any;
  const where: any = { disabledAt: null };
  if (search) where.name = { contains: search, mode: 'insensitive' };

  const [data, total] = await Promise.all([
    prisma.consortium.findMany({
      where,
      include: {
        businessKind: { select: { name: true } },
        establishmentLinks: { where: { disabledAt: null }, include: { establishment: { select: { name: true } } } },
      },
      orderBy: { name: 'asc' },
      skip: ((page as number) - 1) * (pageSize as number),
      take: pageSize as number,
    }),
    prisma.consortium.count({ where }),
  ]);
  return { data, total, page, pageSize, totalPages: Math.ceil(total / (pageSize as number)) };
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;
  return prisma.consortium.create({
    data: { name: data.name, email: data.email, phone: data.phone, contact: data.contact, businessKindId: data.businessKindId, comment: data.comment, createdBy: ctx.userName! },
  });
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;
  return prisma.consortium.update({ where: { id }, data: { ...data, updatedBy: ctx.userName } });
};

const disable: RpcHandler = async (params, ctx) => {
  const { id } = params as { id: string };
  await prisma.consortium.update({ where: { id }, data: { disabledAt: new Date(), disabledBy: ctx.userName } });
  return { success: true };
};

const addEstablishment: RpcHandler = async (params, ctx) => {
  const { consortiumId, establishmentId } = params as any;
  return prisma.establishmentInConsortium.create({
    data: { consortiumId, establishmentId, createdBy: ctx.userName! },
  });
};

const removeEstablishment: RpcHandler = async (params, ctx) => {
  const { consortiumId, establishmentId } = params as any;
  const link = await prisma.establishmentInConsortium.findFirst({ where: { consortiumId, establishmentId, disabledAt: null } });
  if (!link) throw RpcError.notFound('Link not found');
  await prisma.establishmentInConsortium.update({ where: { id: link.id }, data: { disabledAt: new Date(), disabledBy: ctx.userName } });
  return { success: true };
};

export const consortiumMethods: Record<string, RpcHandler> = {
  search, create, update, disable, addEstablishment, removeEstablishment,
};
