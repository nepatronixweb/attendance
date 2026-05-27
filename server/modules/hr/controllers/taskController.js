import mongoose from 'mongoose';
import DailyTask from '../models/DailyTask.js';
import Employee from '../models/Employee.js';
import { localDateKey } from '../services/dateUtils.js';
import { isWorkforceRole } from '../constants/roles.js';
import { hasPermission } from '../constants/permissions.js';

const TASK_STATUSES = ['accepted', 'ongoing', 'completed'];

function validTimeDue(v) {
  if (v == null || v === '') return true;
  const s = String(v).trim();
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test(s);
}

function normalizeTimeDue(v) {
  if (v == null || v === '') return '';
  const s = String(v).trim();
  if (!validTimeDue(s)) return null;
  const [h, m] = s.split(':').map(Number);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function applyStatusTransition(task, nextStatus) {
  if (nextStatus === 'ongoing') {
    if (!task.startedAt) task.startedAt = new Date();
    task.completedAt = null;
  } else if (nextStatus === 'completed') {
    task.completedAt = new Date();
  } else if (nextStatus === 'accepted') {
    task.startedAt = null;
    task.completedAt = null;
  }
  task.status = nextStatus;
}

export async function createTask(req, res) {
  try {
    const { employeeId, dateKey, title, notes, timeDue } = req.body;
    if (!employeeId || !title || !String(title).trim()) {
      return res.status(400).json({ message: 'employeeId and title are required' });
    }
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: 'Invalid employeeId' });
    }
    const emp = await Employee.findById(employeeId);
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const key = dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : localDateKey();

    const td = normalizeTimeDue(timeDue);
    if (td === null) {
      return res.status(400).json({ message: 'timeDue must be HH:mm or empty' });
    }

    const task = await DailyTask.create({
      employeeId,
      dateKey: key,
      title: String(title).trim(),
      notes: notes != null ? String(notes).trim() : '',
      timeDue: td,
      assignedBy: req.user.id,
      status: 'accepted',
      startedAt: null,
      completedAt: null,
    });

    const populated = await DailyTask.findById(task._id)
      .populate('employeeId', 'name email role')
      .populate('assignedBy', 'name');
    res.status(201).json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function listMyTasks(req, res) {
  try {
    const dateKey =
      req.query.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(req.query.dateKey)
        ? req.query.dateKey
        : localDateKey();

    const tasks = await DailyTask.find({ employeeId: req.user.id, dateKey })
      .populate('assignedBy', 'name')
      .sort({ timeDue: 1, createdAt: 1 });

    res.json(tasks);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function listTasksAdmin(req, res) {
  try {
    const dateKey =
      req.query.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(req.query.dateKey)
        ? req.query.dateKey
        : localDateKey();

    const filter = { dateKey };
    if (req.query.employeeId && mongoose.Types.ObjectId.isValid(req.query.employeeId)) {
      filter.employeeId = req.query.employeeId;
    }

    let tasks = await DailyTask.find(filter)
      .populate('employeeId', 'name email role')
      .populate('assignedBy', 'name')
      .sort({ timeDue: 1, createdAt: 1 });

    const employeesOnly = req.query.employeesOnly === '1' || req.query.employeesOnly === 'true';
    if (employeesOnly) {
      tasks = tasks.filter((t) => t.employeeId && isWorkforceRole(t.employeeId.role));
    }

    res.json(tasks);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

/** Admin report: all tasks in a calendar month, optional employee filter. */
export async function getTaskReport(req, res) {
  try {
    const month = req.query.month;
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ message: 'Query month is required (YYYY-MM)' });
    }
    const escaped = month.replace(/-/g, '\\-');
    const filter = { dateKey: new RegExp(`^${escaped}-`) };
    if (req.query.employeeId && mongoose.Types.ObjectId.isValid(req.query.employeeId)) {
      filter.employeeId = req.query.employeeId;
    }

    const tasks = await DailyTask.find(filter)
      .populate('employeeId', 'name email role')
      .populate('assignedBy', 'name email')
      .sort({ dateKey: 1, timeDue: 1, createdAt: 1 })
      .lean();

    let accepted = 0;
    let ongoing = 0;
    let completed = 0;
    const byEmp = new Map();

    for (const t of tasks) {
      if (t.status === 'accepted') accepted += 1;
      else if (t.status === 'ongoing') ongoing += 1;
      else if (t.status === 'completed') completed += 1;

      const eid = t.employeeId?._id?.toString() || 'unknown';
      if (!byEmp.has(eid)) {
        byEmp.set(eid, {
          employeeId: t.employeeId?._id,
          name: t.employeeId?.name || '—',
          email: t.employeeId?.email || '',
          accepted: 0,
          ongoing: 0,
          completed: 0,
          total: 0,
        });
      }
      const row = byEmp.get(eid);
      row.total += 1;
      if (t.status === 'accepted') row.accepted += 1;
      else if (t.status === 'ongoing') row.ongoing += 1;
      else if (t.status === 'completed') row.completed += 1;
    }

    res.json({
      summary: {
        accepted,
        ongoing,
        completed,
        total: tasks.length,
      },
      byEmployee: [...byEmp.values()],
      tasks,
    });
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function updateTaskStatus(req, res) {
  try {
    const { status, timeDue } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const task = await DailyTask.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const canManage = hasPermission(req.user.role, req.user.permissions, 'tasks.assign');
    const isOwner = task.employeeId.toString() === req.user.id;

    if (!canManage && !isOwner) {
      return res.status(403).json({ message: 'Not allowed to update this task' });
    }

    if (timeDue !== undefined) {
      if (!canManage) {
        return res.status(403).json({ message: 'Only assigners can change task time' });
      }
      const td = normalizeTimeDue(timeDue);
      if (td === null) {
        return res.status(400).json({ message: 'timeDue must be HH:mm or empty' });
      }
      task.timeDue = td;
    }

    if (status !== undefined && status !== null) {
      const s = String(status);
      if (!TASK_STATUSES.includes(s)) {
        return res.status(400).json({ message: 'status must be accepted, ongoing, or completed' });
      }
      applyStatusTransition(task, s);
    }

    await task.save();

    const populated = await DailyTask.findById(task._id)
      .populate('employeeId', 'name email role')
      .populate('assignedBy', 'name');
    res.json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}
