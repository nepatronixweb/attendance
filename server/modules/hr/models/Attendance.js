import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    dateKey: { type: String, required: true },
    checkInTime: { type: Date },
    checkOutTime: { type: Date },
    ipAddress: { type: String },
    location: {
      lat: { type: Number },
      lng: { type: Number },
    },
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Half-day'],
      default: 'Absent',
    },
    lateCheckIn: { type: Boolean, default: false },
  },
  { timestamps: true }
);

attendanceSchema.index({ employeeId: 1, dateKey: 1 }, { unique: true });

export default mongoose.model('Attendance', attendanceSchema);
