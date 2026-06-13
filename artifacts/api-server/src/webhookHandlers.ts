import { getUncachableStripeClient } from './stripeClient';
import { db, profileTable } from '@workspace/db';
import { eq } from 'drizzle-orm';
import { logger } from './lib/logger';

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'Received type: ' + typeof payload
      );
    }

    const stripe = await getUncachableStripeClient();
    let event;

    if (WEBHOOK_SECRET) {
      event = stripe.webhooks.constructEvent(payload, signature, WEBHOOK_SECRET);
    } else {
      // In dev without webhook secret, parse raw JSON
      event = JSON.parse(payload.toString());
      logger.warn('STRIPE_WEBHOOK_SECRET not set — skipping signature verification (dev only)');
    }

    logger.info({ type: event.type }, 'Stripe webhook received');

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;
        const customerId = session.customer as string;
        const subscriptionId = session.subscription as string;
        if (customerId && subscriptionId) {
          await db.update(profileTable)
            .set({ stripeSubscriptionId: subscriptionId })
            .where(eq(profileTable.stripeCustomerId, customerId));
          logger.info({ customerId, subscriptionId }, 'Pro subscription activated');
        }
        break;
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object as any;
        const customerId = sub.customer as string;
        if (sub.status === 'active') {
          await db.update(profileTable)
            .set({ stripeSubscriptionId: sub.id })
            .where(eq(profileTable.stripeCustomerId, customerId));
          logger.info({ customerId, subId: sub.id }, 'Subscription updated to active');
        } else if (['canceled', 'unpaid', 'past_due'].includes(sub.status)) {
          await db.update(profileTable)
            .set({ stripeSubscriptionId: null })
            .where(eq(profileTable.stripeCustomerId, customerId));
          logger.info({ customerId, status: sub.status }, 'Subscription deactivated');
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as any;
        const customerId = sub.customer as string;
        await db.update(profileTable)
          .set({ stripeSubscriptionId: null })
          .where(eq(profileTable.stripeCustomerId, customerId));
        logger.info({ customerId }, 'Subscription canceled — Pro removed');
        break;
      }

      default:
        logger.debug({ type: event.type }, 'Unhandled Stripe event');
    }
  }
}
