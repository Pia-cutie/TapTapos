import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { customersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListCustomersParams,
  CreateCustomerParams,
  CreateCustomerBody,
  ListCustomersResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/businesses/:businessId/customers", requireAuth, async (req, res): Promise<void> => {
  const params = ListCustomersParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const customers = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.businessId, params.data.businessId));
  res.json(ListCustomersResponse.parse(customers));
});

router.post("/businesses/:businessId/customers", requireAuth, async (req, res): Promise<void> => {
  const params = CreateCustomerParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateCustomerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [customer] = await db
    .insert(customersTable)
    .values({ ...parsed.data, businessId: params.data.businessId })
    .returning();
  res.status(201).json(customer);
});

export default router;
