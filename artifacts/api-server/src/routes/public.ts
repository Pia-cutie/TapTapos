import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { productsTable, categoriesTable, ordersTable, orderItemsTable, tablesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  GetPublicMenuParams,
  PlaceOrderParams,
  PlaceOrderBody,
  TrackOrderStatusParams,
  GetPublicMenuResponse,
  GetOrderResponse,
  TrackOrderStatusResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/public/:businessId/menu", async (req, res): Promise<void> => {
  const params = GetPublicMenuParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { businessId } = params.data;

  const categories = await db
    .select()
    .from(categoriesTable)
    .where(and(eq(categoriesTable.businessId, businessId), eq(categoriesTable.isActive, true)));

  const products = await db
    .select()
    .from(productsTable)
    .where(and(eq(productsTable.businessId, businessId), eq(productsTable.isAvailable, true)));

  res.json(GetPublicMenuResponse.parse({ categories, products }));
});

router.post("/public/:businessId/orders", async (req, res): Promise<void> => {
  const params = PlaceOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = PlaceOrderBody.safeParse(req.body);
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

  const products = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.businessId, params.data.businessId));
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
      businessId: params.data.businessId,
      tableId: orderData.tableId,
      tableName,
      customerName: orderData.customerName,
      orderType: orderData.orderType ?? "dine_in",
      notes: orderData.notes,
      subtotal: String(subtotal),
      tax: String(tax),
      discount: "0",
      total: String(total),
      status: "pending",
      paymentStatus: "unpaid",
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

  res.status(201).json(GetOrderResponse.parse({ ...order, items: orderItems }));
});

router.get("/public/:businessId/orders/:orderId/track", async (req, res): Promise<void> => {
  const params = TrackOrderStatusParams.safeParse(req.params);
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
  res.json(
    TrackOrderStatusResponse.parse({
      orderId: order.id,
      status: order.status,
      paymentStatus: order.paymentStatus,
      updatedAt: order.updatedAt,
    })
  );
});

export default router;
