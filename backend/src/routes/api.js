import express from 'express';
import multer from 'multer';
import fs from 'fs';
import nodemailer from 'nodemailer';
import PolicyChunk from '../models/PolicyChunk.js';
import QueryLog from '../models/QueryLog.js';
import User from '../models/User.js';
import { parseAndChunkPdf } from '../services/pdfParser.js';
import { getEmbeddingsBatch, answerPolicyQuestion } from '../services/ragService.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

router.get('/history', requireAuth, async (req, res) => {
  try {
    const userLogs = await QueryLog.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ history: userLogs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/ask', requireAuth, async (req, res) => {
  const startTime = Date.now();
  try {
    const { question, sessionId } = req.body;
    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({
        error: 'Please enter a valid question.',
        answer: 'Please contact the team for any other queries.',
        answeredFromPolicy: false,
        citations: []
      });
    }

    const currentSessionLogs = sessionId
      ? await QueryLog.find({ userId: req.user.id, sessionId })
          .sort({ createdAt: 1 })
          .limit(6)
          .lean()
      : [];

    const result = await answerPolicyQuestion(question.trim(), {
      userRole: req.user.role,
      conversationHistory: currentSessionLogs
    });

    const latencyMs = Date.now() - startTime;

    const savedLog = await QueryLog.create({
      userId: req.user.id,
      userName: req.user.name,
      userEmail: req.user.email,
      userRole: req.user.role,
      sessionId: sessionId || `session_${Date.now()}`,
      question: question.trim(),
      answer: result.answer,
      answeredFromPolicy: result.answeredFromPolicy,
      citations: result.citations,
      latencyMs
    });

    res.json({
      _id: savedLog._id,
      ...result,
      latencyMs
    });
  } catch (err) {
    console.error('Error in /api/ask:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/feedback', requireAuth, async (req, res) => {
  try {
    const { logId, vote } = req.body;
    if (!logId || !['up', 'down'].includes(vote)) {
      return res.status(400).json({ error: 'Invalid feedback payload.' });
    }
    await QueryLog.findOneAndUpdate(
      { _id: logId, userId: req.user.id },
      { helpfulVote: vote }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/history', requireAuth, async (req, res) => {
  try {
    await QueryLog.deleteMany({ userId: req.user.id });
    res.json({ message: 'Your saved history has been cleared.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/escalate', requireAuth, async (req, res) => {
  try {
    const { logId, question, botAnswer, userFeedback } = req.body;
    const recipient = process.env.ESCALATION_EMAIL || 'academy@suchitra.in';
    const subject = `[Suchitra Academy Assistant] Query from ${req.user.name} (${req.user.role.toUpperCase()})`;
    const noteText = userFeedback?.trim() || 'User requested follow-up clarification from the academy team.';

    if (logId) {
      await QueryLog.findByIdAndUpdate(logId, {
        escalated: true,
        escalationSubject: subject,
        escalationNote: noteText,
        escalatedAt: new Date()
      });
    } else {
      await QueryLog.create({
        userId: req.user.id,
        userName: req.user.name,
        userEmail: req.user.email,
        userRole: req.user.role,
        question: question || 'Direct Escalation',
        answer: botAnswer || 'N/A',
        answeredFromPolicy: false,
        escalated: true,
        escalationSubject: subject,
        escalationNote: noteText,
        escalatedAt: new Date()
      });
    }

    const bodyText = [
      `Hello Suchitra Academy Support Team,`,
      ``,
      `A ${req.user.role} user sent an escalation email via Suchitra Academy Assistant:`,
      ``,
      `Sender Name : ${req.user.name}`,
      `Sender Email: ${req.user.email}`,
      `Sender Role : ${req.user.role.toUpperCase()}`,
      ``,
      `Question Asked:`,
      `${question}`,
      ``,
      `Assistant Response:`,
      `${botAnswer}`,
      ``,
      `User Message / Reason:`,
      `${noteText}`
    ].join('\n');

    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: false,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });

      await transporter.sendMail({
        from: `"Suchitra Academy Assistant" <${process.env.SMTP_USER}>`,
        to: recipient,
        replyTo: req.user.email,
        subject,
        text: bodyText
      });

      return res.json({
        sentViaSmtp: true,
        recipient,
        message: `Email delivered to ${recipient} and logged in Admin Inbox.`
      });
    }

    const mailtoUrl = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
    return res.json({
      sentViaSmtp: false,
      recipient,
      mailtoUrl,
      message: `Saved to Admin Mail Inbox & opening mail client to send to ${recipient}.`
    });
  } catch (err) {
    console.error('Escalation error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/admin/analytics', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const totalQueries = await QueryLog.countDocuments();
    const answeredCount = await QueryLog.countDocuments({ answeredFromPolicy: true });
    const unansweredCount = totalQueries - answeredCount;
    const escalatedCount = await QueryLog.countDocuments({ escalated: true });
    const totalUsers = await User.countDocuments();

    const avgLatencyAgg = await QueryLog.aggregate([
      { $group: { _id: null, avgMs: { $avg: '$latencyMs' } } }
    ]);
    const avgLatencyMs = avgLatencyAgg[0]?.avgMs ? Math.round(avgLatencyAgg[0].avgMs) : 0;

    const byRole = await QueryLog.aggregate([
      { $group: { _id: '$userRole', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const topPolicies = await QueryLog.aggregate([
      { $unwind: '$citations' },
      { $group: { _id: '$citations.policyTitle', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 }
    ]);

    const escalationMails = await QueryLog.find({ escalated: true })
      .sort({ escalatedAt: -1, updatedAt: -1 })
      .limit(50)
      .lean();

    const recentLogs = await QueryLog.find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.json({
      summary: {
        totalQueries,
        answeredCount,
        unansweredCount,
        escalatedCount,
        totalUsers,
        avgLatencyMs,
        answerRate: totalQueries > 0 ? Math.round((answeredCount / totalQueries) * 100) : 0
      },
      byRole,
      topPolicies,
      escalationMails,
      recentLogs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/ingest', requireAuth, requireRole('admin'), upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file && !fs.existsSync(process.env.PDF_PATH || './data/policies.pdf')) {
      return res.status(400).json({ error: 'Please select a valid PDF file to upload.' });
    }

    const targetPath = req.file ? req.file.path : (process.env.PDF_PATH || './data/policies.pdf');
    const chunks = await parseAndChunkPdf(targetPath);

    if (!chunks.length) {
      return res.status(400).json({ error: 'Could not extract readable text from the uploaded PDF.' });
    }

    if (req.file) {
      fs.copyFileSync(req.file.path, './data/policies.pdf');
      fs.unlinkSync(req.file.path);
    }

    await PolicyChunk.deleteMany({});

    const batchSize = 40;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const embeddings = await getEmbeddingsBatch(
        batch.map(b => `Policy: ${b.policyTitle} (${b.policyNumber}) | Section: ${b.sectionHeading}\n${b.content}`)
      );
      const docs = batch.map((item, idx) => ({
        ...item,
        embedding: embeddings[idx] || []
      }));
      await PolicyChunk.insertMany(docs);
    }

    res.json({
      message: 'Policy PDF updated and re-indexed with dense embeddings & table layout!',
      fileName: req.file ? req.file.originalname : 'policies.pdf'
    });
  } catch (err) {
    console.error('Ingestion error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
