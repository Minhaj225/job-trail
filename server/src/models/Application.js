import mongoose from 'mongoose';
import { STATUSES, JOB_TYPES } from '../utils/constants.js';

// Managed by the server only: one entry per status the application has had.
const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    changedAt: { type: Date, required: true },
  },
  { _id: false },
);

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    role: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    status: { type: String, enum: STATUSES, default: 'Applied' },
    jobType: { type: String, enum: JOB_TYPES, default: 'Full-time' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobLink: { type: String, trim: true, default: '' },
    appliedDate: { type: Date },
    notes: { type: String, maxlength: 1000, default: '' },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

applicationSchema.index({ user: 1, updatedAt: -1 });
applicationSchema.index({ user: 1, status: 1 });

export default mongoose.model('Application', applicationSchema);
