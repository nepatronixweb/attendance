import mongoose from 'mongoose';
import Employee from '../models/Employee.js';
import LeaveRequest from '../models/LeaveRequest.js';
import { sendLeaveRequestEmail } from '../services/emailService.js';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const ADMIN_STATUSES = ['approved', 'accepted', 'rejected'];

export async function submitLeave(req, res) {
  try {
    const { date, reason } = req.body;
    if (!date || !reason) {
      return res.status(400).json({ message: 'date and reason required' });
    }
    const dateKey = String(date).slice(0, 10);
    if (!DATE_KEY.test(dateKey)) {
      return res.status(400).json({ message: 'Invalid date' });
    }

    const emp = await Employee.findById(req.user.id).select('name role');
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const pendingSameDay = await LeaveRequest.findOne({
      employeeId: req.user.id,
      dateKey,
      status: 'pending',
    });
    if (pendingSameDay) {
      return res.status(409).json({ message: 'You already have a pending leave request for this date' });
    }

    const doc = await LeaveRequest.create({
      employeeId: req.user.id,
      dateKey,
      reason: String(reason).trim(),
      status: 'pending',
    });

    const emailResult = await sendLeaveRequestEmail({
      employeeName: emp.name,
      date: dateKey,
      reason: String(reason).trim(),
    });

    const populated = await LeaveRequest.findById(doc._id).populate('employeeId', 'name email');

    res.status(201).json({
      message: 'Leave request submitted',
      leave: populated,
      email: emailResult,
    });
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function listMyLeaveRequests(req, res) {
  try {
    const list = await LeaveRequest.find({ employeeId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function listAllLeaveRequests(req, res) {
  try {
    const list = await LeaveRequest.find()
      .populate('employeeId', 'name email role')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function updateLeaveStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }
    if (!ADMIN_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'status must be approved, accepted, or rejected' });
    }

    const doc = await LeaveRequest.findById(id);
    if (!doc) return res.status(404).json({ message: 'Leave request not found' });
    if (doc.status !== 'pending') {
      return res.status(400).json({ message: 'This request was already reviewed' });
    }

    doc.status = status;
    doc.reviewedBy = req.user.id;
    doc.reviewedAt = new Date();
    await doc.save();

    const populated = await LeaveRequest.findById(doc._id)
      .populate('employeeId', 'name email role')
      .populate('reviewedBy', 'name')
      .lean();

    res.json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}
