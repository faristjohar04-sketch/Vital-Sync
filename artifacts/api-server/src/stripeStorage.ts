import { sql } from 'drizzle-orm';
import { db } from '@workspace/db';
import { profileTable } from '@workspace/db';

export class StripeStorage {
  async getProductsWithPrices(active = true) {
    const result = await db.execute(
      sql`
        WITH paginated_products AS (
          SELECT id, name, description, metadata, active
          FROM stripe.products
          WHERE active = ${active}
          ORDER BY id
          LIMIT 20
        )
        SELECT
          p.id as product_id,
          p.name as product_name,
          p.description as product_description,
          p.active as product_active,
          p.metadata as product_metadata,
          pr.id as price_id,
          pr.unit_amount,
          pr.currency,
          pr.recurring,
          pr.active as price_active
        FROM paginated_products p
        LEFT JOIN stripe.prices pr ON pr.product = p.id AND pr.active = true
        ORDER BY p.id, pr.unit_amount
      `
    );
    return result.rows;
  }

  async getActiveSubscriptionForCustomer(customerId: string) {
    const result = await db.execute(
      sql`SELECT * FROM stripe.subscriptions WHERE customer = ${customerId} AND status = 'active' LIMIT 1`
    );
    return result.rows[0] || null;
  }

  async getProfile() {
    const profiles = await db.select().from(profileTable).limit(1);
    return profiles[0] || null;
  }

  async updateProfileStripeInfo(info: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
  }) {
    const profiles = await db.select().from(profileTable).limit(1);
    if (!profiles[0]) return null;
    const [updated] = await db
      .update(profileTable)
      .set(info)
      .returning();
    return updated;
  }
}

export const stripeStorage = new StripeStorage();
