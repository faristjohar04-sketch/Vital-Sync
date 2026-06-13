/**
 * Run with: pnpm --filter @workspace/api-server exec tsx src/seed-products.ts
 * (Must run from api-server context to access Stripe credentials)
 */
import { getUncachableStripeClient } from '../../../artifacts/api-server/src/stripeClient.js';

async function createProducts() {
  try {
    const stripe = await getUncachableStripeClient();
    console.log('Creating Vital Sync Pro products in Stripe...');

    const existing = await stripe.products.search({
      query: "name:'Vital Sync Pro' AND active:'true'"
    });

    if (existing.data.length > 0) {
      console.log('Vital Sync Pro already exists. Skipping creation.');
      const prices = await stripe.prices.list({ product: existing.data[0].id, active: true });
      console.log('Existing prices:');
      for (const p of prices.data) {
        console.log(`  ${p.recurring?.interval}: $${(p.unit_amount! / 100).toFixed(2)} — ${p.id}`);
      }
      return;
    }

    const product = await stripe.products.create({
      name: 'Vital Sync Pro',
      description: 'Unlock AI coaching, advanced insights, personalized plans, and transformation reports.',
      metadata: { tier: 'pro' },
    });
    console.log(`Created product: ${product.name} (${product.id})`);

    const monthlyPrice = await stripe.prices.create({
      product: product.id,
      unit_amount: 999,
      currency: 'usd',
      recurring: { interval: 'month' },
    });
    console.log(`Created monthly price: $9.99/month (${monthlyPrice.id})`);

    const annualPrice = await stripe.prices.create({
      product: product.id,
      unit_amount: 6999,
      currency: 'usd',
      recurring: { interval: 'year' },
    });
    console.log(`Created annual price: $69.99/year (${annualPrice.id})`);

    console.log('\n✓ Products created successfully!');
    console.log('  Monthly:', monthlyPrice.id);
    console.log('  Annual: ', annualPrice.id);

  } catch (err: any) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

createProducts();
