import mongoose from 'mongoose';

const queryLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, default: 'User' },
  userEmail: { type: String, default: 'unknown' },
  userRole: { type: String, enum: ['parent', 'staff', 'admin'], default: 'parent' },
  sessionId: { type: String, default: 'default' },
  question: { type: String, required: true },
  answer: { type: String, required: true },
  answeredFromPolicy: { type: Boolean, required: true },
  helpfulVote: { type: String, enum: ['up', 'down', null], default: null },
  escalated: { type: Boolean, default: false },
  escalationSubject: { type: String, default: '' },
  escalationNote: { type: String, default: '' },
  escalatedAt: { type: Date, default: null },
  citations: [{
    policyTitle: String,
    policyNumber: String,
    sectionHeading: String,
    pageRange: String,
    score: Number
  }],
  latencyMs: { type: Number }
}, { timestamps: true });

export default mongoose.model('QueryLog', queryLogSchema);
