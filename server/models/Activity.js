import mongoose from 'mongoose';
const activitySchema = new mongoose.Schema({
  workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, maxlength: 80 },
  entityType: { type: String, enum: ['task','project','member','workspace'], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId },
  message: { type: String, required: true, maxlength: 240 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });
export default mongoose.model('Activity', activitySchema);
