import mongoose from 'mongoose';
const workspaceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  membershipRevision: { type: Number, default: 0, select: false },
  members: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, role: { type: String, enum: ['admin','manager','member'], default: 'member' }, joinedAt: { type: Date, default: Date.now } }]
}, { timestamps: true });
workspaceSchema.index({ 'members.user': 1 });
export default mongoose.model('Workspace', workspaceSchema);
