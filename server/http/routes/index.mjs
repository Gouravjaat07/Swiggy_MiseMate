import { Router } from 'express';
import { authRouter } from '../../modules/auth/auth.routes.mjs';
import { usersRouter } from '../../modules/users/users.routes.mjs';
import { catalogRouter, adminCatalogRouter } from '../../modules/catalog/catalog.routes.mjs';
import { budgetRouter } from '../../modules/budget/budget.routes.mjs';
import { plansRouter } from '../../modules/plans/plan.routes.mjs';
import { nutritionRouter } from '../../modules/nutrition/nutrition.routes.mjs';
import { dashboardRouter } from '../../modules/dashboard/dashboard.routes.mjs';
import { paymentsRouter } from '../../modules/payments/payment.routes.mjs';
import { ordersRouter } from '../../modules/orders/order.routes.mjs';
import { deliveryRouter } from '../../modules/delivery/delivery.routes.mjs';
import { autoOrderRouter } from '../../modules/autoOrder/autoOrder.routes.mjs';
import { rewardsRouter } from '../../modules/rewards/rewards.routes.mjs';
import { notificationsRouter } from '../../modules/notifications/notification.routes.mjs';
import { supportRouter } from '../../modules/support/support.routes.mjs';
import { cartRouter } from '../../modules/cart/cart.routes.mjs';
import { adminRouter } from '../../modules/admin/admin.routes.mjs';

export const v1Router = Router();

v1Router.use('/auth', authRouter);
v1Router.use('/users', usersRouter);
v1Router.use('/', catalogRouter); // carries its own /campuses, /restaurants, /menu-items paths
v1Router.use('/admin', adminCatalogRouter);
v1Router.use('/budget', budgetRouter);
v1Router.use('/meal-plans', plansRouter);
v1Router.use('/nutrition', nutritionRouter);
v1Router.use('/dashboard', dashboardRouter);
v1Router.use('/payments', paymentsRouter);
v1Router.use('/orders', ordersRouter);
v1Router.use('/', deliveryRouter); // carries its own /campus-slots, /batches paths
v1Router.use('/auto-order', autoOrderRouter);
v1Router.use('/', rewardsRouter); // carries its own /streaks, /rewards paths
v1Router.use('/notifications', notificationsRouter);
v1Router.use('/support-tickets', supportRouter);
v1Router.use('/cart', cartRouter);
v1Router.use('/admin', adminRouter);
