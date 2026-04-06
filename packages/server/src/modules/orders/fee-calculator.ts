import { prisma } from '../../database/client';
import { BusinessKindCode, OrderFinances } from '@finanzas/shared';

/**
 * Fee calculation engine - port of legacy Java fee logic from CNOrdersAdminDesktopController.
 *
 * Business Kind fee rules:
 * - 100 (On-Demand) / 200 (Exclusive): Base fee + extra miles
 * - 300 (Catering): Person-based or Brake-based (amount ranges)
 * - 400 (On-Route): Base fee + extra miles + out-of-town surcharge
 */
export async function calculateOrderFees(order: any): Promise<OrderFinances> {
  const establishment = await prisma.establishment.findUnique({
    where: { id: order.establishmentId },
  });

  const billingConfig = (establishment?.billingConfig as any) || {};
  const businessKindCode = order.businessKindCode as BusinessKindCode;
  const existingFinances = (order.finances as any) || {};

  let feeOrder = 0;
  let feeOrderDriver = 0;
  let feeDriverBase = 0;
  let compensation = 0;
  let feeOutTown = 0;
  let feeDriverOutTown = 0;
  let feeKK = 0;

  const extraMilesEst = order.extraMilesEstablishment || 0;
  const extraMilesDriver = order.extraMilesDriver || 0;
  const extraMilesEstPrice = billingConfig.extraMilesEstablishmentPrice || 0;
  const extraMilesDriverPrice = billingConfig.extraMilesDriverPrice || 0;

  switch (businessKindCode) {
    case BusinessKindCode.ON_DEMAND:
    case BusinessKindCode.EXCLUSIVE: {
      const config = businessKindCode === BusinessKindCode.ON_DEMAND
        ? billingConfig.onDemand
        : billingConfig.exclusive;

      if (config) {
        feeOrder = config.fee || 0;
        feeOrderDriver = config.feeDriver || 0;

        // Check payment method for online/reposition rates
        const payments = order.payments || [];
        const hasOnlinePayment = payments.some((p: any) => p.method === 'online');
        const hasRepositionPayment = payments.some((p: any) => p.method === 'reposition');

        if (hasOnlinePayment && config.feeOnline) feeOrder = config.feeOnline;
        if (hasRepositionPayment && config.feeReposition) feeOrder = config.feeReposition;
      }

      // Add extra miles
      feeOrder += extraMilesEst * extraMilesEstPrice;
      feeOrderDriver += extraMilesDriver * extraMilesDriverPrice;
      break;
    }

    case BusinessKindCode.CATERING: {
      const cateringConfig = billingConfig.catering;
      if (!cateringConfig) break;

      if (cateringConfig.person?.active) {
        // Person-based catering
        const configQty = cateringConfig.person.configuredQty || 1;
        const orderQty = order.cateringPersons || configQty;
        const diff = Math.max(0, orderQty - configQty);

        feeOrder = (cateringConfig.person.feeCateringPerson || 0) +
          diff * (cateringConfig.person.personAdditional || 0);
        feeOrderDriver = (cateringConfig.person.feeDriverCateringPerson || 0) +
          diff * (cateringConfig.person.feeDriverAdditional || 0);

      } else if (cateringConfig.brake?.active) {
        // Brake-based (amount ranges)
        const amount = existingFinances.business?.amount || 0;
        const brakes = cateringConfig.brake.brakes || [];
        let matched = false;

        for (const brake of brakes) {
          if (amount >= brake.minAmount && amount <= brake.maxAmount) {
            feeOrder = brake.feeBrake;
            feeOrderDriver = brake.feeDriverBrake;
            feeDriverBase = cateringConfig.brake.feeDriverMinimum || 0;
            matched = true;
            break;
          }
        }

        if (!matched) {
          // Out of range - percentage based
          const outOfRangePercent = cateringConfig.brake.feeOutOfRange || 0;
          const driverOutOfRangePercent = cateringConfig.brake.feeDriverOutOfRange || 0;
          feeOrder = amount * (outOfRangePercent / 100);
          feeOrderDriver = amount * (driverOutOfRangePercent / 100);
          feeDriverBase = amount * ((cateringConfig.brake.feeDriverMinimumOutOfRange || 0) / 100);
        }
      }
      break;
    }

    case BusinessKindCode.ON_ROUTE: {
      const routeConfig = billingConfig.onRoute;
      if (routeConfig) {
        feeOrder = routeConfig.fee || 0;
        feeOrderDriver = routeConfig.feeDriver || 0;
      }

      // Extra miles always apply for on-route
      feeOrder += extraMilesEst * extraMilesEstPrice;
      feeOrderDriver += extraMilesDriver * extraMilesDriverPrice;

      // Out-of-town surcharge
      const distanceOutTown = billingConfig.distanceOutTown || 0;
      const orderMiles = order.orderMiles || 0;

      if (distanceOutTown > 0 && orderMiles > distanceOutTown) {
        const factor = Math.ceil((orderMiles - distanceOutTown) / distanceOutTown);
        feeOutTown = factor * (billingConfig.feeOutTown || 0);
        feeDriverOutTown = factor * (billingConfig.feeDriverOutTown || 0);
        feeOrder += feeOutTown;
        feeOrderDriver += feeDriverOutTown;
      }
      break;
    }
  }

  // Compensation calculation (for catering and on-route with fixed pricing)
  const isFixed = existingFinances.orderFixed ?? false;
  if (isFixed && (businessKindCode === BusinessKindCode.CATERING || businessKindCode === BusinessKindCode.ON_ROUTE)) {
    const minimumEarning = billingConfig.driver?.minimumEarning || 0;
    const totalTips = (order.tips || []).reduce((sum: number, t: any) => sum + (t.amount || 0), 0);
    const feeTemp = feeDriverBase + totalTips;

    if (feeTemp < minimumEarning) {
      compensation = minimumEarning - feeTemp;
    }

    feeOrderDriver = feeDriverBase + compensation + (extraMilesDriver * extraMilesDriverPrice);
  }

  // FeeKK calculation (platform commission)
  feeKK = feeOrder - feeOrderDriver;

  return {
    business: {
      amount: existingFinances.business?.amount || 0,
      fee: feeOrder,
      feeOutTown,
      feeKK,
      onDemand: billingConfig.onDemand,
      exclusive: billingConfig.exclusive,
      catering: billingConfig.catering,
      onRoute: billingConfig.onRoute,
    },
    driver: {
      feeDriver: feeOrderDriver,
      compensation,
      minimumEarning: billingConfig.driver?.minimumEarning || 0,
      feeDriverBase,
      feeDriverOutTown,
    },
  };
}
