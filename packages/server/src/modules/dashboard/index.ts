import { prisma } from '../../database/client';
import { RpcHandler } from '../../rpc/engine';

const admin: RpcHandler = async (params) => {
  const {
    fromDate, toDate,
    showAllBusinessKind = true,
    showAllConsortium = true,
    showAllEstablishment = true,
    consolidateConsortium = true,
    orderBy = 'deliveries',
    businessKindCode,
    consortiumId,
    establishmentId,
  } = params as any;

  const from = new Date(fromDate || new Date().toISOString().split('T')[0]);
  const to = new Date(toDate || from);
  to.setDate(to.getDate() + 1);

  const where: any = {
    disabledAt: null,
    createdAt: { gte: from, lt: to },
  };

  if (businessKindCode) where.businessKindCode = businessKindCode;
  if (establishmentId) where.establishmentId = establishmentId;

  // Aggregate metrics
  const [orders, tips, payments] = await Promise.all([
    prisma.deliveryOrder.findMany({
      where,
      include: {
        establishment: { select: { name: true } },
        tips: { where: { disabledAt: null } },
        payments: { where: { disabledAt: null } },
      },
    }),
    prisma.orderTip.aggregate({
      where: { order: where, disabledAt: null },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.orderPayment.aggregate({
      where: { order: where, disabledAt: null },
      _sum: { amount: true },
    }),
  ]);

  const totalDeliveries = orders.length;
  const ordersWithTip = orders.filter(o => o.tips.length > 0).length;
  const totalTip = tips._sum.amount || 0;
  const averageTip = ordersWithTip > 0 ? totalTip / ordersWithTip : 0;
  const percentOrdersWithTip = totalDeliveries > 0 ? (ordersWithTip / totalDeliveries) * 100 : 0;

  let totalFeeEstablishment = 0;
  let totalFeeDriver = 0;
  let totalFeeKK = 0;
  let totalMiles = 0;
  let totalAmount = 0;

  for (const order of orders) {
    const f = order.finances as any;
    if (f?.business) {
      totalFeeEstablishment += f.business.fee || 0;
      totalFeeKK += f.business.feeKK || 0;
      totalAmount += f.business.amount || 0;
    }
    if (f?.driver) {
      totalFeeDriver += f.driver.feeDriver || 0;
    }
    totalMiles += order.orderMiles || 0;
  }

  const averageFee = totalDeliveries > 0 ? totalFeeEstablishment / totalDeliveries : 0;
  const profitKK = totalFeeKK;

  // Group by establishment for detail view
  const byEstablishment = new Map<string, any>();
  for (const order of orders) {
    const name = order.establishment.name;
    if (!byEstablishment.has(name)) {
      byEstablishment.set(name, {
        establishment: name,
        deliveries: 0,
        amount: 0,
        fee: 0,
        feeDriver: 0,
        feeKK: 0,
        tip: 0,
        miles: 0,
      });
    }
    const entry = byEstablishment.get(name)!;
    entry.deliveries++;
    const f = order.finances as any;
    entry.amount += f?.business?.amount || 0;
    entry.fee += f?.business?.fee || 0;
    entry.feeDriver += f?.driver?.feeDriver || 0;
    entry.feeKK += f?.business?.feeKK || 0;
    entry.tip += order.tips.reduce((s: number, t: any) => s + t.amount, 0);
    entry.miles += order.orderMiles || 0;
  }

  return {
    summary: {
      totalDeliveries,
      ordersWithTip,
      percentOrdersWithTip: Math.round(percentOrdersWithTip * 100) / 100,
      totalTip: Math.round(totalTip * 100) / 100,
      averageTip: Math.round(averageTip * 100) / 100,
      totalFeeEstablishment: Math.round(totalFeeEstablishment * 100) / 100,
      averageFee: Math.round(averageFee * 100) / 100,
      totalFeeDriver: Math.round(totalFeeDriver * 100) / 100,
      totalFeeKK: Math.round(totalFeeKK * 100) / 100,
      profitKK: Math.round(profitKK * 100) / 100,
      totalMiles: Math.round(totalMiles * 100) / 100,
      totalAmount: Math.round(totalAmount * 100) / 100,
    },
    byEstablishment: Array.from(byEstablishment.values()),
    period: { from: from.toISOString(), to: to.toISOString() },
  };
};

const restaurant: RpcHandler = async (params, ctx) => {
  // Restaurant-specific dashboard - filtered to their establishments
  const modifiedParams = { ...params } as any;

  // Get user's linked establishments
  const user = await prisma.sysUser.findUnique({
    where: { id: ctx.userId },
    include: { group: { include: { establishmentLinks: true } } },
  });

  if (user?.group.establishmentLinks.length) {
    modifiedParams.establishmentIds = user.group.establishmentLinks.map(l => l.establishmentId);
  }

  return admin(modifiedParams, ctx);
};

export const dashboardMethods: Record<string, RpcHandler> = {
  admin,
  restaurant,
};
