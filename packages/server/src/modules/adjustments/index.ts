import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { reportCode = 0, fromDate, toDate, searchValue, showDisabled = false } = params as any;

  const where: any = {};

  if (!showDisabled) where.disabledAt = null;

  if (fromDate && toDate) {
    where.applyAt = { gte: new Date(fromDate), lte: new Date(toDate) };
  }

  switch (reportCode) {
    case 0: // Driver adjustments
      where.userId = { not: null };
      if (searchValue) {
        where.user = {
          person: {
            OR: [
              { firstName: { contains: searchValue, mode: 'insensitive' } },
              { lastName: { contains: searchValue, mode: 'insensitive' } },
            ],
          },
        };
      }
      break;
    case 1: // Establishment adjustments
      where.userId = null;
      if (searchValue) {
        where.establishment = { name: { contains: searchValue, mode: 'insensitive' } };
      }
      break;
    case 2: // By description
      if (searchValue) where.description = { contains: searchValue, mode: 'insensitive' };
      break;
    case 3: // By invoice
      if (searchValue) where.invoiceId = searchValue;
      break;
  }

  return prisma.adjustment.findMany({
    where,
    include: {
      user: { include: { person: { select: { firstName: true, lastName: true } } } },
      establishment: { select: { id: true, name: true } },
      businessKind: { select: { name: true, code: true } },
      concept: { select: { description: true } },
    },
    orderBy: { applyAt: 'desc' },
    take: 200,
  });
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;

  if (!data.description) throw RpcError.validation('Description is required');
  if (data.amount === undefined) throw RpcError.validation('Amount is required');

  return prisma.adjustment.create({
    data: {
      adjustmentConceptId: data.adjustmentConceptId,
      description: data.description,
      detail: data.detail,
      type: data.type ?? 0,
      amount: data.amount,
      applyAt: new Date(data.applyAt || new Date()),
      userId: data.userId,
      establishmentId: data.establishmentId,
      businessKindCode: data.businessKindCode,
      comment: data.comment,
      tag: data.tag,
      createdBy: ctx.userName!,
    },
  });
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;

  const existing = await prisma.adjustment.findUnique({ where: { id } });
  if (!existing) throw RpcError.notFound('Adjustment not found');
  if (existing.invoiceId) throw RpcError.validation('Cannot modify an invoiced adjustment');
  if (existing.payrollId) throw RpcError.validation('Cannot modify a paid adjustment');
  if (existing.disabledAt) throw RpcError.validation('Cannot modify a canceled adjustment');

  return prisma.adjustment.update({
    where: { id },
    data: { ...data, updatedBy: ctx.userName, updatedAt: new Date() },
  });
};

const remove: RpcHandler = async (params, ctx) => {
  const { id } = params as { id: string };

  const existing = await prisma.adjustment.findUnique({ where: { id } });
  if (!existing) throw RpcError.notFound('Adjustment not found');
  if (existing.invoiceId) throw RpcError.validation('Cannot cancel an invoiced adjustment');
  if (existing.payrollId) throw RpcError.validation('Cannot cancel a paid adjustment');

  await prisma.adjustment.update({
    where: { id },
    data: { disabledAt: new Date(), disabledBy: ctx.userName },
  });

  return { success: true };
};

const searchConcepts: RpcHandler = async (params) => {
  const { search, activeOnly = true } = params as any;

  const where: any = {};
  if (activeOnly) where.active = true;
  if (search) where.description = { contains: search, mode: 'insensitive' };
  where.disabledAt = null;

  return prisma.adjustmentConcept.findMany({ where, orderBy: { description: 'asc' }, take: 100 });
};

export const adjustmentMethods: Record<string, RpcHandler> = {
  search,
  create,
  update,
  delete: remove,
  searchConcepts,
};
