import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';
import { OrderStatus, BusinessKindCode, getCanceledStatus } from '@finanzas/shared';
import { calculateOrderFees } from './fee-calculator';

const search: RpcHandler = async (params, ctx) => {
  const {
    page = 1, pageSize = 50,
    searchBy, searchValue,
    businessKindCode, statusCode,
    date, establishmentId,
  } = params as any;

  const where: any = { disabledAt: null };

  if (businessKindCode) where.businessKindCode = businessKindCode;
  if (statusCode) where.statusCode = statusCode;
  if (establishmentId) where.establishmentId = establishmentId;
  if (date) {
    const d = new Date(date);
    const nextDay = new Date(d);
    nextDay.setDate(nextDay.getDate() + 1);
    where.createdAt = { gte: d, lt: nextDay };
  }

  if (searchBy && searchValue) {
    const val = searchValue as string;
    switch (searchBy) {
      case 'address': where.destinationAddress = { contains: val, mode: 'insensitive' }; break;
      case 'driver': where.driver = { person: { OR: [
        { firstName: { contains: val, mode: 'insensitive' } },
        { lastName: { contains: val, mode: 'insensitive' } },
      ] } }; break;
      case 'comment': where.comment = { contains: val, mode: 'insensitive' }; break;
      case 'establishment': where.establishment = { name: { contains: val, mode: 'insensitive' } }; break;
      case 'phone': where.destinationPhone = { contains: val }; break;
      case 'ticket': where.ticket = { contains: val }; break;
      case 'customer': where.customerName = { contains: val, mode: 'insensitive' }; break;
      case 'id': where.id = val; break;
    }
  }

  // Restaurant users only see their establishment's orders
  if (ctx.role === 'restaurant') {
    const user = await prisma.sysUser.findUnique({
      where: { id: ctx.userId },
      include: { group: { include: { establishmentLinks: true } } },
    });
    const estIds = user?.group.establishmentLinks.map(l => l.establishmentId) ?? [];
    where.establishmentId = { in: estIds };
  }

  const [orders, total] = await Promise.all([
    prisma.deliveryOrder.findMany({
      where,
      include: {
        establishment: { select: { id: true, name: true } },
        driver: { include: { person: { select: { firstName: true, lastName: true } } } },
        businessKind: { select: { name: true, code: true } },
        payments: { where: { disabledAt: null } },
        tips: { where: { disabledAt: null } },
      },
      orderBy: { createdAt: 'desc' },
      skip: ((page as number) - 1) * (pageSize as number),
      take: pageSize as number,
    }),
    prisma.deliveryOrder.count({ where }),
  ]);

  return {
    data: orders,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / (pageSize as number)),
  };
};

const getById: RpcHandler = async (params) => {
  const { id } = params as { id: string };
  const order = await prisma.deliveryOrder.findUnique({
    where: { id },
    include: {
      establishment: true,
      driver: { include: { person: true } },
      businessKind: true,
      payments: { where: { disabledAt: null } },
      tips: { where: { disabledAt: null } },
      statusHistory: { orderBy: { createdAt: 'desc' } },
      auditLog: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });

  if (!order) throw RpcError.notFound('Order not found');
  return order;
};

const create: RpcHandler = async (params, ctx) => {
  const data = params as any;

  const order = await prisma.deliveryOrder.create({
    data: {
      businessKindCode: data.businessKindCode,
      statusCode: OrderStatus.PROCESSING,
      statusDescription: 'Processing',
      establishmentId: data.establishmentId,
      deliveryZoneId: data.deliveryZoneId,
      destinationAddress: data.destinationAddress,
      destinationPhone: data.destinationPhone,
      customerName: data.customerName,
      ticket: data.ticket,
      comment: data.comment,
      orderMiles: data.orderMiles,
      qtyMeals: data.qtyMeals,
      cateringPersons: data.cateringPersons,
      finances: data.finances,
      tag: '#Created_from_Finanzas_V2#',
      createdBy: ctx.userName!,
    },
  });

  await prisma.orderStatusHistory.create({
    data: {
      orderId: order.id,
      statusCode: OrderStatus.PROCESSING,
      description: 'Order created',
      tag: '#Created#',
      createdBy: ctx.userName!,
    },
  });

  return order;
};

const update: RpcHandler = async (params, ctx) => {
  const { id, ...data } = params as any;

  const existing = await prisma.deliveryOrder.findUnique({ where: { id } });
  if (!existing) throw RpcError.notFound('Order not found');

  if (existing.statusCode === OrderStatus.INVOICED) {
    throw RpcError.validation('Cannot modify an invoiced order');
  }

  const updated = await prisma.deliveryOrder.update({
    where: { id },
    data: { ...data, updatedBy: ctx.userName, updatedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      entityType: 'DeliveryOrder',
      entityId: id,
      action: 'UPDATE',
      description: `Order updated by ${ctx.userName}`,
      oldData: existing.finances as any,
      newData: data,
      userId: ctx.userId!,
    },
  });

  return updated;
};

const assignDriver: RpcHandler = async (params, ctx) => {
  const { orderId, driverId } = params as { orderId: string; driverId: string };

  const order = await prisma.deliveryOrder.findUnique({ where: { id: orderId } });
  if (!order) throw RpcError.notFound('Order not found');
  if (order.statusCode === OrderStatus.INVOICED) {
    throw RpcError.validation('Cannot modify an invoiced order');
  }

  const updated = await prisma.deliveryOrder.update({
    where: { id: orderId },
    data: { driverId, updatedBy: ctx.userName },
  });

  await prisma.auditLog.create({
    data: {
      entityType: 'DeliveryOrder',
      entityId: orderId,
      action: 'ASSIGN_DRIVER',
      description: `Driver assigned: ${driverId}`,
      userId: ctx.userId!,
    },
  });

  return updated;
};

const review: RpcHandler = async (params, ctx) => {
  const { orderId } = params as { orderId: string };

  const order = await prisma.deliveryOrder.findUnique({
    where: { id: orderId },
    include: { payments: { where: { disabledAt: null } }, establishment: true },
  });

  if (!order) throw RpcError.notFound('Order not found');
  if (order.statusCode !== OrderStatus.PROCESSING) {
    throw RpcError.validation('Order must be in Processing status to review');
  }
  if (!order.driverId) throw RpcError.validation('Driver must be assigned before review');
  if (order.payments.length === 0) throw RpcError.validation('At least one payment is required');
  if (!order.ticket) throw RpcError.validation('Ticket number is required');

  // Calculate fees
  const fees = await calculateOrderFees(order);

  const updated = await prisma.deliveryOrder.update({
    where: { id: orderId },
    data: {
      statusCode: OrderStatus.REVIEWED,
      statusDescription: 'Reviewed',
      finances: fees as any,
      tag: (order.tag || '') + '#Reviewed#',
      updatedBy: ctx.userName,
    },
  });

  await prisma.orderStatusHistory.create({
    data: {
      orderId,
      statusCode: OrderStatus.REVIEWED,
      description: 'Order reviewed',
      tag: '#Reviewed#',
      createdBy: ctx.userName!,
    },
  });

  return updated;
};

const cancel: RpcHandler = async (params, ctx) => {
  const { orderId, reason } = params as { orderId: string; reason?: string };

  const order = await prisma.deliveryOrder.findUnique({ where: { id: orderId } });
  if (!order) throw RpcError.notFound('Order not found');
  if (order.statusCode === OrderStatus.INVOICED) {
    throw RpcError.validation('Cannot cancel an invoiced order');
  }

  const canceledStatus = getCanceledStatus(order.businessKindCode as BusinessKindCode);

  const updated = await prisma.deliveryOrder.update({
    where: { id: orderId },
    data: {
      statusCode: canceledStatus,
      statusDescription: 'Canceled',
      canceledBy: ctx.userName,
      canceledAt: new Date(),
      comment: reason ? `${order.comment || ''} | Canceled: ${reason}` : order.comment,
    },
  });

  await prisma.orderStatusHistory.create({
    data: {
      orderId,
      statusCode: canceledStatus,
      description: reason || 'Order canceled',
      tag: '#Canceled#',
      createdBy: ctx.userName!,
    },
  });

  return updated;
};

const addPayment: RpcHandler = async (params, ctx) => {
  const { orderId, method, amount, detail } = params as any;

  const order = await prisma.deliveryOrder.findUnique({ where: { id: orderId } });
  if (!order) throw RpcError.notFound('Order not found');
  if (order.statusCode === OrderStatus.INVOICED) {
    throw RpcError.validation('Cannot modify payments on an invoiced order');
  }

  return prisma.orderPayment.create({
    data: { orderId, method, amount, detail, createdBy: ctx.userName! },
  });
};

const addTip: RpcHandler = async (params, ctx) => {
  const { orderId, method, amount, detail } = params as any;

  const order = await prisma.deliveryOrder.findUnique({ where: { id: orderId } });
  if (!order) throw RpcError.notFound('Order not found');

  return prisma.orderTip.create({
    data: { orderId, method, amount, detail, createdBy: ctx.userName! },
  });
};

export const orderMethods: Record<string, RpcHandler> = {
  search,
  getById,
  create,
  update,
  assignDriver,
  review,
  cancel,
  addPayment,
  addTip,
};
