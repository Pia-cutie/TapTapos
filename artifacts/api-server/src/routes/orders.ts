import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { ordersTable, orderItemsTable, businessesTable, tablesTable, paymentsTable, productsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import {
  ListOrdersParams,
  CreateOrderParams,
  CreateOrderBody,
  GetOrderParams,
  UpdateOrderParams,
  UpdateOrderBody,
  CreatePaymentParams,
  CreatePaymentBody,
  ListOrdersResponse,
  GetOrderResponse,
  UpdateOrderResponse,
} from "@workspace/api-zod";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

async function verifyBusinessOwner(businessId: number, ownerId: string): Promise<boolean> {
  const [business] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, businessId));
  return !!business && business.ownerId === ownerId;
}

router.get("/businesses/:businessId/orders", requireAuth, async (req, res): Promise<void> => {
  const params = ListOrdersParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const status = typeof req.query.status === "string" ? req.query.status : undefined;

  const orders = await db
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.businessId, params.data.businessId),
        status ? eq(ordersTable.status, status) : undefined
      )
    )
    .orderBy(desc(ordersTable.createdAt));

  const ordersWithItems = await Promise.all(
    orders.map(async (order) => {
      const items = await db
        .select()
        .from(orderItemsTable)
        .where(eq(orderItemsTable.orderId, order.id));
      return { ...order, items };
    })
  );

  res.json(ListOrdersResponse.parse(ordersWithItems));
});

router.post("/businesses/:businessId/orders", requireAuth, async (req, res): Promise<void> => {
  const params = CreateOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { items, ...orderData } = parsed.data;

  let tableName: string | undefined;
  if (orderData.tableId) {
    const [table] = await db
      .select()
      .from(tablesTable)
      .where(eq(tablesTable.id, orderData.tableId));
    tableName = table?.name;
  }

  const productIds = items.map((item) => item.productId).filter((id): id is number => id != null);
  const products = productIds.length > 0
    ? await db.select().from(productsTable).where(
        and(eq(productsTable.businessId, params.data.businessId))
      )
    : [];
  const productMap = new Map(products.map((p) => [p.id, p]));

  const enrichedItems = items.map((item) => {
    const product = item.productId ? productMap.get(item.productId) : null;
    const unitPrice = product ? Number(product.price) : 0;
    return {
      productId: item.productId,
      productName: product?.name ?? "Unknown",
      quantity: item.quantity,
      unitPrice,
      subtotal: unitPrice * item.quantity,
      notes: item.notes,
    };
  });

  const subtotal = enrichedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const tax = subtotal * 0.12;
  const total = subtotal + tax;

  const [order] = await db
    .insert(ordersTable)
    .values({
      ...orderData,
      businessId: params.data.businessId,
      tableName,
      subtotal: String(subtotal),
      tax: String(tax),
      discount: "0",
      total: String(total),
    })
    .returning();

  const orderItems = await db
    .insert(orderItemsTable)
    .values(
      enrichedItems.map((item) => ({
        orderId: order.id,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: String(item.unitPrice),
        subtotal: String(item.subtotal),
        notes: item.notes,
      }))
    )
    .returning();

  if (orderData.tableId) {
    await db
      .update(tablesTable)
      .set({ status: "occupied" })
      .where(eq(tablesTable.id, orderData.tableId));
  }

  res.status(201).json(GetOrderResponse.parse({ ...order, items: orderItems }));
});

router.get(
  "/businesses/:businessId/orders/:orderId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetOrderParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.id, params.data.orderId),
          eq(ordersTable.businessId, params.data.businessId)
        )
      );
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    const items = await db
      .select()
      .from(orderItemsTable)
      .where(eq(orderItemsTable.orderId, order.id));
    res.json(GetOrderResponse.parse({ ...order, items }));
  }
);

router.patch(
  "/businesses/:businessId/orders/:orderId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateOrderParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = UpdateOrderBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(ordersTable)
      .set(parsed.data)
      .where(
        and(
          eq(ordersTable.id, params.data.orderId),
          eq(ordersTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    const items = await db
      .select()
      .from(orderItemsTable)
      .where(eq(orderItemsTable.orderId, updated.id));
    res.json(UpdateOrderResponse.parse({ ...updated, items }));
  }
);

router.post(
  "/businesses/:businessId/orders/:orderId/payments",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = CreatePaymentParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = CreatePaymentBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.id, params.data.orderId),
          eq(ordersTable.businessId, params.data.businessId)
        )
      );
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const amountTendered = parsed.data.amountTendered ?? parsed.data.amount;
    const change = amountTendered - parsed.data.amount;

    const [payment] = await db
      .insert(paymentsTable)
      .values({
        orderId: params.data.orderId,
        amount: String(parsed.data.amount),
        method: parsed.data.method,
        status: "completed",
        referenceNumber: parsed.data.referenceNumber,
        change: String(Math.max(0, change)),
      })
      .returning();

    await db
      .update(ordersTable)
      .set({
        paymentStatus: "paid",
        paymentMethod: parsed.data.method,
        status: "completed",
      })
      .where(eq(ordersTable.id, params.data.orderId));

    if (order.tableId) {
      await db
        .update(tablesTable)
        .set({ status: "available" })
        .where(eq(tablesTable.id, order.tableId));
    }

    res.status(201).json(payment);
  }
);

export default router;
