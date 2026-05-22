import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import businessesRouter from "./businesses";
import categoriesRouter from "./categories";
import productsRouter from "./products";
import tablesRouter from "./tables";
import ordersRouter from "./orders";
import staffRouter from "./staff";
import customersRouter from "./customers";
import dashboardRouter from "./dashboard";
import publicRouter from "./public";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(businessesRouter);
router.use(categoriesRouter);
router.use(productsRouter);
router.use(tablesRouter);
router.use(ordersRouter);
router.use(staffRouter);
router.use(customersRouter);
router.use(dashboardRouter);
router.use(publicRouter);

export default router;
