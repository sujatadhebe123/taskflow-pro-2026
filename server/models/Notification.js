import mongoose from 'mongoose';
const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace' },
  type: { type: String, enum: ['task-assigned','task-updated','comment','member-added','system'], default: 'system' },
  message: { type: String, required: true, maxlength: 240 },
  readAt: { type: Date, default: null },
  link: { type: String, default: '/' }
}, { timestamps: true });
notificationSchema.index({ recipient: 1, createdAt: -1 });
export default mongoose.model('Notification', notificationSchema);
