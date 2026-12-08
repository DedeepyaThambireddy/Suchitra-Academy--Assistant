import mongoose from 'mongoose';

const policyChunkSchema = new mongoose.Schema({
  chunkId: { type: String, required: true, unique: true },
  policyTitle: { type: String, default: 'General School Guidelines' },
  policyNumber: { type: String, default: 'N/A' },
  department: { type: String, default: 'General' },
  audience: { type: [String], default: ['admin', 'staff', 'parent'] },
  sectionHeading: { type: String, default: 'Overview' },
  pageStart: { type: Number, required: true },
  pageEnd: { type: Number, required: true },
  content: { type: String, required: true },
  embedding: { type: [Number], default: [] }
}, { timestamps: true });

export default mongoose.model('PolicyChunk', policyChunkSchema);
