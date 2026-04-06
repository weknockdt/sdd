import { prisma } from '../../database/client';
import { RpcHandler } from '../../rpc/engine';

const deliveryReport: RpcHandler = async (params) => {
  const { fromDate, toDate, establishmentId, businessKindCode } = params as any;

  const where: any = { disabledAt: null };
  if (fromDate && toDate) {
    where.createdAt = { gte: new Date(fromDate), lte: new Date(toDate) };
  }
  if (establishmentId) where.establishmentId = establishmentId;
  if (businessKindCode) where.businessKindCode = businessKindCode;

  const orders = await prisma.deliveryOrder.findMany({
    where,
    include: {
      establishment: { select: { name: true } },
      driver: { include: { person: { select: { firstName: true, lastName: true } } } },
      deliveryZone: { select: { name: true } },
      payments: { where: { disabledAt: null } },
      tips: { where: { disabledAt: null } },
    },
    orderBy: { createdAt: 'asc' },
  });

  return {
    reportType: 'delivery',
    period: { fromDate, toDate },
    totalOrders: orders.length,
    rows: orders.map(o => ({
      establishment: o.establishment.name,
      driverName: o.driver ? `${o.driver.person.firstName} ${o.driver.person.lastName}` : '',
      deliveryZone: o.deliveryZone?.name || '',
      customerName: o.customerName || '',
      address: o.destinationAddress || '',
      phone: o.destinationPhone || '',
      status: o.statusDescription || '',
      businessKind: o.businessKindCode,
      ticket: o.ticket || '',
      amount: (o.finances as any)?.business?.amount || 0,
      fee: (o.finances as any)?.business?.fee || 0,
      feeDriver: (o.finances as any)?.driver?.feeDriver || 0,
      feeKK: (o.finances as any)?.business?.feeKK || 0,
      tip: o.tips.reduce((s, t) => s + t.amount, 0),
      miles: o.orderMiles || 0,
      createdAt: o.createdAt,
    })),
  };
};

const financialSummary: RpcHandler = async (params) => {
  const { fromDate, toDate, establishmentId } = params as any;

  const dateFilter = {
    gte: new Date(fromDate),
    lte: new Date(toDate),
  };

  const [invoices, payments, adjustments] = await Promise.all([
    prisma.invoice.findMany({
      where: { createdAt: dateFilter, disabledAt: null, ...(establishmentId ? { establishmentId } : {}) },
      include: { establishment: { select: { name: true } } },
    }),
    prisma.payment.findMany({
      where: { createdAt: dateFilter, disabledAt: null },
      include: { invoiceLinks: { include: { invoice: { select: { establishmentId: true } } } } },
    }),
    prisma.adjustment.findMany({
      where: { applyAt: dateFilter, disabledAt: null, ...(establishmentId ? { establishmentId } : {}) },
    }),
  ]);

  return {
    reportType: 'financial_summary',
    period: { fromDate, toDate },
    invoices: {
      count: invoices.length,
      totalAmount: invoices.reduce((s, i) => s + i.amount, 0),
      totalFee: invoices.reduce((s, i) => s + i.fee, 0),
      totalFeeOdin: invoices.reduce((s, i) => s + i.feeOdin, 0),
      totalBalance: invoices.reduce((s, i) => s + i.balance, 0),
      paidCount: invoices.filter(i => i.paidAt).length,
    },
    payments: {
      count: payments.length,
      totalAmount: payments.reduce((s, p) => s + p.amount, 0),
    },
    adjustments: {
      count: adjustments.length,
      totalAdditional: adjustments.filter(a => a.type === 0).reduce((s, a) => s + a.amount, 0),
      totalDiscount: adjustments.filter(a => a.type === 1).reduce((s, a) => s + a.amount, 0),
    },
  };
};

export const reportMethods: Record<string, RpcHandler> = {
  deliveryReport,
  financialSummary,
};
