import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { establishmentId, reportCode = 0, fromDate, toDate } = params as any;

  const where: any = { disabledAt: null };

  if (establishmentId) where.establishmentId = establishmentId;

  // Report codes match legacy CInvoiceController logic
  switch (reportCode) {
    case 0: // Unpaid invoices
      where.OR = [{ paidAt: null }, { balance: { not: 0 } }];
      break;
    case 1: // Balance < 0 (establishment owes platform)
      where.balance = { lt: 0 };
      break;
    case 2: // Balance >= 0 or zero invoices (credit/receivable)
      where.OR = [{ balance: { gte: 0 } }, { amount: 0 }];
      break;
  }

  if (fromDate && toDate) {
    where.createdAt = { gte: new Date(fromDate), lte: new Date(toDate) };
  }

  const invoices = await prisma.invoice.findMany({
    where,
    include: { establishment: { select: { id: true, name: true } } },
    orderBy: { number: 'asc' },
  });

  return invoices;
};

const getById: RpcHandler = async (params) => {
  const { id } = params as { id: string };
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      establishment: true,
      orders: { where: { disabledAt: null }, take: 100 },
      paymentLinks: {
        where: { disabledAt: null },
        include: { payment: { include: { methodBreakdown: { where: { disabledAt: null } } } } },
      },
    },
  });
  if (!invoice) throw RpcError.notFound('Invoice not found');
  return invoice;
};

const create: RpcHandler = async (params, ctx) => {
  const { establishmentId, fromDate, toDate, businessKindCode } = params as any;

  // Get next invoice number for this establishment
  const lastInvoice = await prisma.invoice.findFirst({
    where: { establishmentId },
    orderBy: { number: 'desc' },
  });
  const nextNumber = (lastInvoice?.number || 0) + 1;

  // Aggregate order data for the period
  const orders = await prisma.deliveryOrder.findMany({
    where: {
      establishmentId,
      statusCode: 500, // Reviewed
      invoiceId: null,
      disabledAt: null,
      createdAt: { gte: new Date(fromDate), lte: new Date(toDate) },
      ...(businessKindCode ? { businessKindCode } : {}),
    },
    include: { payments: { where: { disabledAt: null } }, tips: { where: { disabledAt: null } } },
  });

  let totalAmount = 0;
  let totalFee = 0;
  let totalFeeOdin = 0;
  let totalTip = 0;

  for (const order of orders) {
    const finances = order.finances as any;
    totalAmount += finances?.business?.amount || 0;
    totalFee += finances?.business?.fee || 0;
    totalFeeOdin += finances?.business?.feeKK || 0;
    totalTip += order.tips.reduce((sum, t) => sum + t.amount, 0);
  }

  const balance = totalAmount;

  const invoice = await prisma.invoice.create({
    data: {
      number: nextNumber,
      establishmentId,
      amount: totalAmount,
      fee: totalFee,
      feeOdin: totalFeeOdin,
      tip: totalTip,
      balance,
      fromDate: new Date(fromDate),
      toDate: new Date(toDate),
      businessKindCode,
      createdBy: ctx.userName!,
    },
  });

  // Link orders to invoice and update status to Invoiced (600)
  await prisma.deliveryOrder.updateMany({
    where: { id: { in: orders.map(o => o.id) } },
    data: { invoiceId: invoice.id, statusCode: 600, statusDescription: 'Invoiced', updatedBy: ctx.userName },
  });

  return invoice;
};

const markAsPaid: RpcHandler = async (params, ctx) => {
  const { invoiceId } = params as { invoiceId: string };

  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw RpcError.notFound('Invoice not found');

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { paidAt: new Date(), paidBy: ctx.userName, balance: 0 },
  });

  return { success: true };
};

const remove: RpcHandler = async (params, ctx) => {
  const { invoiceId } = params as { invoiceId: string };

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { disabledAt: new Date(), disabledBy: ctx.userName },
  });

  return { success: true };
};

export const invoiceMethods: Record<string, RpcHandler> = {
  search,
  getById,
  create,
  markAsPaid,
  delete: remove,
};
