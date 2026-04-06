import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '../../database/client';
import { RpcHandler, RpcError } from '../../rpc/engine';

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw RpcError.validation('ANTHROPIC_API_KEY not configured');
    client = new Anthropic({ apiKey });
  }
  return client;
}

const analyze: RpcHandler = async (params) => {
  const { type, fromDate, toDate, establishmentId, driverId } = params as any;

  // Gather relevant data based on analysis type
  const dateFilter = {
    gte: new Date(fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
    lte: new Date(toDate || new Date()),
  };

  let contextData: any = {};

  switch (type) {
    case 'anomaly_detection': {
      const orders = await prisma.deliveryOrder.findMany({
        where: { createdAt: dateFilter, disabledAt: null },
        include: {
          establishment: { select: { name: true } },
          payments: { where: { disabledAt: null } },
          tips: { where: { disabledAt: null } },
        },
        take: 500,
      });

      contextData = {
        totalOrders: orders.length,
        orders: orders.map(o => ({
          id: o.shortId || o.id.slice(0, 8),
          establishment: o.establishment.name,
          status: o.statusCode,
          businessKind: o.businessKindCode,
          fee: (o.finances as any)?.business?.fee,
          feeDriver: (o.finances as any)?.driver?.feeDriver,
          amount: (o.finances as any)?.business?.amount,
          miles: o.orderMiles,
          paymentTotal: o.payments.reduce((s, p) => s + p.amount, 0),
          tipTotal: o.tips.reduce((s, t) => s + t.amount, 0),
          date: o.createdAt,
        })),
      };
      break;
    }

    case 'financial_summary': {
      const [orders, invoices, adjustments] = await Promise.all([
        prisma.deliveryOrder.aggregate({
          where: { createdAt: dateFilter, disabledAt: null },
          _count: true,
        }),
        prisma.invoice.findMany({
          where: { createdAt: dateFilter, disabledAt: null },
          include: { establishment: { select: { name: true } } },
        }),
        prisma.adjustment.findMany({
          where: { applyAt: dateFilter, disabledAt: null },
        }),
      ]);

      contextData = {
        orderCount: orders._count,
        invoices: invoices.map(i => ({
          establishment: i.establishment.name,
          amount: i.amount,
          fee: i.fee,
          feeOdin: i.feeOdin,
          balance: i.balance,
          paid: !!i.paidAt,
        })),
        adjustments: adjustments.map(a => ({
          description: a.description,
          type: a.type === 0 ? 'Additional' : 'Discount',
          amount: a.amount,
        })),
      };
      break;
    }

    case 'trend_analysis': {
      const orders = await prisma.deliveryOrder.findMany({
        where: { createdAt: dateFilter, disabledAt: null },
        select: {
          createdAt: true,
          businessKindCode: true,
          finances: true,
          orderMiles: true,
          establishment: { select: { name: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 1000,
      });

      contextData = {
        dailyData: groupByDate(orders),
      };
      break;
    }

    case 'fee_optimization': {
      const orders = await prisma.deliveryOrder.findMany({
        where: {
          createdAt: dateFilter,
          disabledAt: null,
          ...(establishmentId ? { establishmentId } : {}),
        },
        include: { establishment: { select: { name: true, billingConfig: true } } },
        take: 300,
      });

      contextData = {
        orders: orders.map(o => ({
          establishment: o.establishment.name,
          businessKind: o.businessKindCode,
          fee: (o.finances as any)?.business?.fee,
          feeDriver: (o.finances as any)?.driver?.feeDriver,
          feeKK: (o.finances as any)?.business?.feeKK,
          amount: (o.finances as any)?.business?.amount,
          miles: o.orderMiles,
          billingConfig: o.establishment.billingConfig,
        })),
      };
      break;
    }

    case 'driver_performance': {
      const orders = await prisma.deliveryOrder.findMany({
        where: {
          createdAt: dateFilter,
          disabledAt: null,
          driverId: { not: null },
          ...(driverId ? { driverId } : {}),
        },
        include: {
          driver: { include: { person: { select: { firstName: true, lastName: true } } } },
          tips: { where: { disabledAt: null } },
        },
        take: 500,
      });

      const byDriver = new Map<string, any>();
      for (const o of orders) {
        const name = `${o.driver?.person.firstName} ${o.driver?.person.lastName}`;
        if (!byDriver.has(o.driverId!)) {
          byDriver.set(o.driverId!, { name, deliveries: 0, totalTips: 0, totalMiles: 0 });
        }
        const d = byDriver.get(o.driverId!)!;
        d.deliveries++;
        d.totalTips += o.tips.reduce((s, t) => s + t.amount, 0);
        d.totalMiles += o.orderMiles || 0;
      }

      contextData = { drivers: Array.from(byDriver.values()) };
      break;
    }

    default:
      throw RpcError.invalidParams(`Unknown analysis type: ${type}`);
  }

  // Call Claude API
  const prompt = buildAnalysisPrompt(type, contextData);
  const ai = getClient();

  const response = await ai.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 2000,
    messages: [{ role: 'user', content: prompt }],
    system: 'You are a financial analyst assistant for a delivery logistics company. Analyze the data provided and return insights in JSON format with fields: summary (string), insights (string array), recommendations (string array), confidence (number 0-1). Be concise and actionable. Respond ONLY with valid JSON.',
  });

  const text = response.content[0].type === 'text' ? response.content[0].text : '';

  try {
    const parsed = JSON.parse(text);
    return {
      type,
      ...parsed,
      data: contextData,
    };
  } catch {
    return {
      type,
      summary: text,
      insights: [],
      recommendations: [],
      confidence: 0.5,
      data: contextData,
    };
  }
};

const chat: RpcHandler = async (params) => {
  const { message, context } = params as { message: string; context?: string };

  const ai = getClient();

  const response = await ai.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1500,
    messages: [{ role: 'user', content: message }],
    system: `You are a helpful assistant for WeKnock Finances, a delivery logistics financial management platform. You help with questions about orders, invoices, payments, adjustments, fees, and driver management. ${context || ''} Be concise.`,
  });

  return {
    response: response.content[0].type === 'text' ? response.content[0].text : '',
  };
};

function buildAnalysisPrompt(type: string, data: any): string {
  const typeLabels: Record<string, string> = {
    anomaly_detection: 'Detect anomalies in delivery order data. Look for unusual fees, suspicious amounts, outlier miles, or patterns that deviate from normal operations.',
    financial_summary: 'Provide a comprehensive financial summary. Include revenue analysis, outstanding balances, adjustment impact, and overall financial health.',
    trend_analysis: 'Analyze trends in delivery operations. Identify growth patterns, seasonal effects, and operational efficiency changes over time.',
    fee_optimization: 'Analyze fee structures and suggest optimizations. Compare fees across establishments and business kinds, identify profitable and unprofitable routes.',
    driver_performance: 'Evaluate driver performance metrics. Rank drivers by efficiency, identify top performers and those needing improvement.',
  };

  return `${typeLabels[type] || 'Analyze the following data.'}\n\nData:\n${JSON.stringify(data, null, 2)}`;
}

function groupByDate(orders: any[]): Record<string, any> {
  const grouped: Record<string, any> = {};
  for (const o of orders) {
    const date = new Date(o.createdAt).toISOString().split('T')[0];
    if (!grouped[date]) {
      grouped[date] = { date, count: 0, totalAmount: 0, totalFee: 0, totalMiles: 0 };
    }
    grouped[date].count++;
    grouped[date].totalAmount += (o.finances as any)?.business?.amount || 0;
    grouped[date].totalFee += (o.finances as any)?.business?.fee || 0;
    grouped[date].totalMiles += o.orderMiles || 0;
  }
  return grouped;
}

export const aiMethods: Record<string, RpcHandler> = {
  analyze,
  chat,
};
