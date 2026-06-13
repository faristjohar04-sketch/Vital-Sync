import { Router, type IRouter } from 'express';
import { stripeStorage } from '../stripeStorage';
import { getUncachableStripeClient } from '../stripeClient';
import { getOrCreateProfile } from './profile';

const router: IRouter = Router();

router.get('/stripe/products', async (_req, res) => {
  try {
    const rows = await stripeStorage.getProductsWithPrices();

    const productsMap = new Map<string, any>();
    for (const row of rows) {
      const r = row as any;
      if (!productsMap.has(r.product_id)) {
        productsMap.set(r.product_id, {
          id: r.product_id,
          name: r.product_name,
          description: r.product_description,
          active: r.product_active,
          prices: [],
        });
      }
      if (r.price_id) {
        productsMap.get(r.product_id).prices.push({
          id: r.price_id,
          unitAmount: r.unit_amount,
          currency: r.currency,
          recurring: r.recurring,
        });
      }
    }

    res.json({ products: Array.from(productsMap.values()) });
  } catch (err: any) {
    console.error('GET /stripe/products error:', err.message);
    res.status(500).json({ error: 'Failed to load products' });
  }
});

router.get('/stripe/subscription', async (_req, res) => {
  try {
    const profile = await getOrCreateProfile();
    if (!profile?.stripeCustomerId) {
      return res.json({ subscription: null, isPro: false });
    }

    const subscription = await stripeStorage.getActiveSubscriptionForCustomer(profile.stripeCustomerId);
    res.json({
      subscription: subscription || null,
      isPro: !!subscription,
    });
  } catch (err: any) {
    console.error('GET /stripe/subscription error:', err.message);
    res.status(500).json({ error: 'Failed to load subscription' });
  }
});

router.post('/stripe/checkout', async (req, res) => {
  try {
    const { priceId } = req.body;
    if (!priceId) return res.status(400).json({ error: 'priceId required' });

    const stripe = await getUncachableStripeClient();
    const profile = await getOrCreateProfile();

    let customerId = profile?.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: profile?.email || undefined,
        metadata: { profileId: String(profile?.id) },
      });
      await stripeStorage.updateProfileStripeInfo({ stripeCustomerId: customer.id });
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
    const profile = await getOrCreateProfile();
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
