import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';

const search: RpcHandler = async (params) => {
  const { fromDate, toDate, establishmentName, reportCode = 0 } = params as any;

  const where: any = { disabledAt: null };

  if (fromDate && toDate) {
    where.createdAt = { gte: new Date(fromDate), lte: new Date(toDate) };
  }

  const payments = await prisma.payment.findMany({
    where,
    include: {
      invoiceLinks: {
        where: { disabledAt: null },
        include: {
          invoice: {
            include: { establishment: { select: { id: true, name: true } } },
          },
        },
      },
      methodBreakdown: { where: { disabledAt: null } },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Filter by establishment name if provided
  if (establishmentName) {
    return payments.filter(p =>
      p.invoiceLinks.some(l =>
        l.invoice.establishment.name.toLowerCase().includes(establishmentName.toLowerCase())
      )
    );
  }

  return payments;
};

const create: RpcHandler = async (params, ctx) => {
  const { amount, invoiceAllocations, methods } = params as {
    amount: number;
    invoiceAllocations: { invoiceId: string; amount: number }[];
    methods: { method: string; detail?: string; amount: number }[];
  };

  if (!invoiceAllocations?.length) throw RpcError.validation('At least one invoice allocation is required');
  if (!methods?.length) throw RpcError.validation('At least one payment method is required');

  // Validate totals match
  const allocTotal = invoiceAllocations.reduce((sum, a) => sum + a.amount, 0);
  const methodTotal = methods.reduce((sum, m) => sum + m.amount, 0);

  if (Math.abs(allocTotal - amount) > 0.01) {
    throw RpcError.validation('Invoice allocations must sum to payment amount');
  }
  if (Math.abs(methodTotal - amount) > 0.01) {
    throw RpcError.validation('Payment methods must sum to payment amount');
  }

  const payment = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: { amount, createdBy: ctx.userName! },
    });

    // Create invoice links
    for (const alloc of invoiceAllocations) {
      await tx.paymentInvoice.create({
        data: {
          paymentId: p.id,
          invoiceId: alloc.invoiceId,
          amount: alloc.amount,
          createdBy: ctx.userName!,
        },
      });

      // Update invoice balance
      const invoice = await tx.invoice.findUnique({ where: { id: alloc.invoiceId } });
      if (invoice) {
        const newBalance = invoice.balance - alloc.amount;
        await tx.invoice.update({
          where: { id: alloc.invoiceId },
          data: {
            balance: newBalance,
            ...(Math.abs(newBalance) < 0.01 ? { paidAt: new Date(), paidBy: ctx.userName } : {}),
          },
        });
      }
    }

    // Create method breakdown
    for (const m of methods) {
      await tx.paymentInvoiceMethod.create({
        data: {
          paymentId: p.id,
          method: m.method,
          detail: m.detail,
          amount: m.amount,
          createdBy: ctx.userName!,
        },
      });
    }

    return p;
  });

  return payment;
};

const remove: RpcHandler = async (params, ctx) => {
  const { paymentId } = params as { paymentId: string };

  await prisma.$transaction(async (tx) => {
    // Reverse invoice balance updates
    const links = await tx.paymentInvoice.findMany({
      where: { paymentId, disabledAt: null },
    });

    for (const link of links) {
      const invoice = await tx.invoice.findUnique({ where: { id: link.invoiceId } });
      if (invoice) {
        await tx.invoice.update({
          where: { id: link.invoiceId },
          data: {
            balance: invoice.balance + link.amount,
            paidAt: null,
            paidBy: null,
          },
        });
      }

      await tx.paymentInvoice.update({
        where: { id: link.id },
        data: { disabledAt: new Date(), disabledBy: ctx.userName },
      });
    }

    // Disable payment methods
    await tx.paymentInvoiceMethod.updateMany({
      where: { paymentId, disabledAt: null },
      data: { disabledAt: new Date(), disabledBy: ctx.userName },
    });

    // Disable payment
    await tx.payment.update({
      where: { id: paymentId },
      data: { disabledAt: new Date(), disabledBy: ctx.userName },
    });
  });

  return { success: true };
};

export const paymentMethods: Record<string, RpcHandler> = {
  search,
  create,
  delete: remove,
};
