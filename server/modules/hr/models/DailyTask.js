import mongoose from 'mongoose';

function validTimeDue(v) {
  if (v == null || v === '') return true;
  const s = String(v).trim();
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test(s);
}

const dailyTaskSchema = new mongoose.Schema(
  {
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    dateKey: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    notes: { type: String, trim: true, default: '' },
    /** Scheduled time on dateKey (24h local string HH:mm). */
    timeDue: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['accepted', 'ongoing', 'completed'],
      default: 'accepted',
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  },
  { timestamps: true }
);

dailyTaskSchema.path('timeDue').validate(function (v) {
  return validTimeDue(v);
}, 'timeDue must be empty or HH:mm (24h)');

dailyTaskSchema.index({ employeeId: 1, dateKey: 1 });
dailyTaskSchema.index({ dateKey: 1 });

export default mongoose.model('DailyTask', dailyTaskSchema);
