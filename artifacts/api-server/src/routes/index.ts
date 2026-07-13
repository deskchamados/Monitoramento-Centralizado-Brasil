import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import devicesRouter from "./devices";
import alertsRouter from "./alerts";
import eventsRouter from "./events";
import agentRouter from "./agent";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(dashboardRouter);
router.use(devicesRouter);
router.use(alertsRouter);
router.use(eventsRouter);
router.use(agentRouter);

export default router;
