import { Router } from 'express';
import { authRequired, requirePermission } from '../../../middleware/auth.js';
import * as employeeController from '../controllers/employeeController.js';
import * as attendanceController from '../controllers/attendanceController.js';
import * as dashboardController from '../controllers/dashboardController.js';
import * as leaveController from '../controllers/leaveController.js';
import * as taskController from '../controllers/taskController.js';
import * as inventoryController from '../controllers/inventoryController.js';

const router = Router();

router.post('/employees', authRequired, requirePermission('employees.create'), employeeController.createEmployee);
router.post('/login', employeeController.login);
router.get('/employees', authRequired, requirePermission('employees.read'), employeeController.listEmployees);

router.post('/attendance/check-in', authRequired, attendanceController.checkIn);
router.post('/attendance/check-out', authRequired, attendanceController.checkOut);
router.get('/attendance/history', authRequired, attendanceController.attendanceHistory);
router.get('/attendance/export', authRequired, attendanceController.exportAttendanceCsv);

router.get('/dashboard', authRequired, dashboardController.getDashboard);
router.get(
  '/admin/workforce-summary',
  authRequired,
  requirePermission('workforce.read'),
  dashboardController.getAdminWorkforceSummary
);

router.post('/leave', authRequired, leaveController.submitLeave);
router.get('/leave/mine', authRequired, leaveController.listMyLeaveRequests);
router.get('/leave/all', authRequired, requirePermission('leave.manage'), leaveController.listAllLeaveRequests);
router.patch('/leave/:id/status', authRequired, requirePermission('leave.manage'), leaveController.updateLeaveStatus);

router.post('/tasks', authRequired, requirePermission('tasks.assign'), taskController.createTask);
router.get('/tasks/me', authRequired, taskController.listMyTasks);
router.get('/tasks/report', authRequired, requirePermission('tasks.assign'), taskController.getTaskReport);
router.get('/tasks', authRequired, requirePermission('tasks.assign'), taskController.listTasksAdmin);
router.patch('/tasks/:id', authRequired, taskController.updateTaskStatus);

router.get(
  '/inventory/borrower-options',
  authRequired,
  requirePermission('inventory.manage'),
  inventoryController.listBorrowerOptions
);
router.get(
  '/inventory/products',
  authRequired,
  requirePermission('inventory.manage'),
  inventoryController.listProducts
);
router.post(
  '/inventory/products',
  authRequired,
  requirePermission('inventory.manage'),
  inventoryController.createProduct
);
router.get('/inventory', authRequired, requirePermission('inventory.manage'), inventoryController.listInventory);
router.post('/inventory', authRequired, requirePermission('inventory.manage'), inventoryController.createInventory);
router.patch(
  '/inventory/:id',
  authRequired,
  requirePermission('inventory.manage'),
  inventoryController.updateInventoryReturns
);

export default router;
