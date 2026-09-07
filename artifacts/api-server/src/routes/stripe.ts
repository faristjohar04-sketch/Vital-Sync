import { Router, type IRouter } from 'express';
import { getUncachableStripeClient } from '../stripeClient';
import { getOrCreateProfile } from './profile';
import { db } from '@workspace/db';
import { profileTable } from '@workspace/db';
import { eq } from 'drizzle-orm';
import { type AuthedRequest } from '../middlewares/requireAuth';

const router: IRouter = Router();

// Public — product catalog does not require auth (excluded via PUBLIC_PATHS in requireAuth)
router.get('/stripe/products', async (_req, res) => {
  try {
    const stripe = await getUncachableStripeClient();
    const products = await stripe.products.list({ active: true, limit: 20 });

    const result = await Promise.all(
      products.data.map(async (product) => {
        const prices = await stripe.prices.list({ product: product.id, active: true });
        return {
          id: product.id,
          name: product.name,
          description: product.description,
          prices: prices.data.map((p) => ({
            id: p.id,
            unitAmount: p.unit_amount,
            currency: p.currency,
            recurring: p.recurring,
          })),
        };
      })
    );

    res.json({ products: result });
  } catch (err: any) {
    console.error('GET /stripe/products error:', err.message);
    res.status(500).json({ error: 'Failed to load products' });
  }
});

router.get('/stripe/subscription', async (req, res) => {
  try {
    const { userId } = req as AuthedRequest;
    const profile = await getOrCreateProfile(userId);
    if (!profile?.stripeCustomerId) {
      return res.json({ subscription: null, isPro: false });
    }

    const stripe = await getUncachableStripeClient();
    const subscriptions = await stripe.subscriptions.list({
      customer: profile.stripeCustomerId,
      status: 'active',
      limit: 1,
    });

    const subscription = subscriptions.data[0] || null;
    res.json({
      subscription: subscription ? { id: subscription.id, status: subscription.status } : null,
      isPro: !!subscription,
    });
  } catch (err: any) {
    console.error('GET /stripe/subscription error:', err.message);
    res.status(500).json({ error: 'Failed to load subscription' });
  }
});

router.post('/stripe/checkout', async (req, res) => {
  try {
    const { userId } = req as AuthedRequest;
    const { priceId } = req.body;
    if (!priceId) return res.status(400).json({ error: 'priceId required' });

    const stripe = await getUncachableStripeClient();
    const profile = await getOrCreateProfile(userId);

    let customerId = profile?.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: profile?.email || undefined,
        metadata: { clerkId: userId, profileId: String(profile?.id) },
      });
      await db.update(profileTable)
        .set({ stripeCustomerId: customer.id })
        .where(eq(profileTable.id, profile.id));
      customerId = customer.id;
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'subscription',
      success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/coach`,
    });

    res.json({ url: session.url });
  } catch (err: any) {
    console.error('POST /stripe/checkout error:', err.message);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

router.post('/stripe/portal', async (req, res) => {
  try {
    const { userId } = req as AuthedRequest;
    const profile = await getOrCreateProfile(userId);
    if (!profile?.stripeCustomerId) {
      return res.status(400).json({ error: 'No billing account found' });
    }

    const stripe = await getUncachableStripeClient();
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: profile.stripeCustomerId,
      return_url: `${baseUrl}/profile`,
    });

    res.json({ url: portalSession.url });
  } catch (err: any) {
    console.error('POST /stripe/portal error:', err.message);
    res.status(500).json({ error: 'Failed to create portal session' });
  }
});

export default router;
