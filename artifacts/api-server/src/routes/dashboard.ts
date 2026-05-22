import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { ordersTable, orderItemsTable, paymentsTable } from "@workspace/db";
import { eq, and, gte, sql, desc } from "drizzle-orm";
import {
  GetDashboardSummaryParams,
  GetSalesChartParams,
  GetTopProductsParams,
  GetRecentOrdersParams,
  GetPaymentBreakdownParams,
  GetDashboardSummaryResponse,
  GetSalesChartResponse,
  GetTopProductsResponse,
  GetRecentOrdersResponse,
  GetPaymentBreakdownResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get(
  "/businesses/:businessId/dashboard/summary",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetDashboardSummaryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const { businessId } = params.data;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);

    const allOrders = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.businessId, businessId));

    const todayOrders = allOrders.filter((o) => new Date(o.createdAt) >= todayStart);
    const weekOrders = allOrders.filter((o) => new Date(o.createdAt) >= weekStart);

    const todayRevenue = todayOrders
      .filter((o) => o.paymentStatus === "paid")
      .reduce((sum, o) => sum + Number(o.total), 0);
    const weekRevenue = weekOrders
      .filter((o) => o.paymentStatus === "paid")
      .reduce((sum, o) => sum + Number(o.total), 0);

    const paidTodayOrders = todayOrders.filter((o) => o.paymentStatus === "paid");
    const avgOrderValue = paidTodayOrders.length > 0 ? todayRevenue / paidTodayOrders.length : 0;

    const pendingOrders = allOrders.filter((o) => o.status === "pending").length;
    const activeOrders = allOrders.filter((o) =>
      ["confirmed", "preparing", "ready"].includes(o.status)
    ).length;

    const prevWeekStart = new Date();
    prevWeekStart.setDate(prevWeekStart.getDate() - 14);
    const prevWeekEnd = new Date();
    prevWeekEnd.setDate(prevWeekEnd.getDate() - 7);
    const prevWeekOrders = allOrders.filter(
      (o) => new Date(o.createdAt) >= prevWeekStart && new Date(o.createdAt) < prevWeekEnd
    );
    const prevWeekRevenue = prevWeekOrders
      .filter((o) => o.paymentStatus === "paid")
      .reduce((sum, o) => sum + Number(o.total), 0);
    const revenueGrowth =
      prevWeekRevenue > 0 ? ((weekRevenue - prevWeekRevenue) / prevWeekRevenue) * 100 : 0;

    res.json(
      GetDashboardSummaryResponse.parse({
        todayRevenue,
        todayOrders: todayOrders.length,
        avgOrderValue,
        pendingOrders,
        activeOrders,
        weekRevenue,
        weekOrders: weekOrders.length,
        revenueGrowth,
      })
    );
  }
);

router.get(
  "/businesses/:businessId/dashboard/sales-chart",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetSalesChartParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const { businessId } = params.data;
    const days = typeof req.query.days === "string" ? parseInt(req.query.days) : 7;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const orders = await db
      .select()
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.businessId, businessId),
          gte(ordersTable.createdAt, startDate),
          eq(ordersTable.paymentStatus, "paid")
        )
      );

    const grouped: Record<string, { revenue: number; orders: number }> = {};
    for (let i = 0; i < days; i++) {
      const d = new Date();
      d.setDate(d.getDate() - (days - 1 - i));
      const key = d.toISOString().split("T")[0];
      grouped[key] = { revenue: 0, orders: 0 };
    }

    for (const order of orders) {
      const key = new Date(order.createdAt).toISOString().split("T")[0];
      if (grouped[key]) {
        grouped[key].revenue += Number(order.total);
        grouped[key].orders += 1;
      }
    }

    const data = Object.entries(grouped).map(([date, { revenue, orders }]) => ({
      date,
      revenue,
      orders,
    }));

    res.json(GetSalesChartResponse.parse(data));
  }
);

router.get(
  "/businesses/:businessId/dashboard/top-products",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetTopProductsParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const { businessId } = params.data;
    const limit = typeof req.query.limit === "string" ? parseInt(req.query.limit) : 5;

    const orders = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.businessId, businessId));

    const orderIds = orders.map((o) => o.id);
    if (orderIds.length === 0) {
      res.json(GetTopProductsResponse.parse([]));
      return;
    }

    const allItems = await db
      .select()
      .from(orderItemsTable)
      .where(
        sql`${orderItemsTable.orderId} = ANY(${sql.raw(`ARRAY[${orderIds.join(",")}]::integer[]`)})`
      );

    const productMap: Record<
      string,
      { productId: number | null; productName: string; totalSold: number; totalRevenue: number }
    > = {};

    for (const item of allItems) {
      const key = item.productName;
      if (!productMap[key]) {
        productMap[key] = {
          productId: item.productId,
          productName: item.productName,
          totalSold: 0,
          totalRevenue: 0,
        };
      }
      productMap[key].totalSold += item.quantity;
      productMap[key].totalRevenue += Number(item.subtotal);
    }

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, limit)
      .map((p) => ({ ...p, imageUrl: null }));

    res.json(GetTopProductsResponse.parse(topProducts));
  }
);

router.get(
  "/businesses/:businessId/dashboard/recent-orders",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetRecentOrdersParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const { businessId } = params.data;
    const limit = typeof req.query.limit === "string" ? parseInt(req.query.limit) : 10;

    const orders = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.businessId, businessId))
      .orderBy(desc(ordersTable.createdAt))
      .limit(limit);

    const ordersWithItems = await Promise.all(
      orders.map(async (order) => {
        const items = await db
          .select()
          .from(orderItemsTable)
          .where(eq(orderItemsTable.orderId, order.id));
        return { ...order, items };
      })
    );

    res.json(GetRecentOrdersResponse.parse(ordersWithItems));
  }
);

router.get(
  "/businesses/:businessId/dashboard/payment-breakdown",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetPaymentBreakdownParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const { businessId } = params.data;

    const orders = await db
      .select()
      .from(ordersTable)
      .where(and(eq(ordersTable.businessId, businessId), eq(ordersTable.paymentStatus, "paid")));

    const paymentMap: Record<string, { method: string; amount: number; count: number }> = {};
    for (const order of orders) {
      const method = order.paymentMethod ?? "unknown";
      if (!paymentMap[method]) {
        paymentMap[method] = { method, amount: 0, count: 0 };
      }
      paymentMap[method].amount += Number(order.total);
      paymentMap[method].count += 1;
    }

    res.json(GetPaymentBreakdownResponse.parse(Object.values(paymentMap)));
  }
);

export default router;
