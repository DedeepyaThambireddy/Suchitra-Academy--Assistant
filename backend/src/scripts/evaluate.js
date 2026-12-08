import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { answerPolicyQuestion } from '../services/ragService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/suchitra_policies';

async function runEvaluation() {
  await mongoose.connect(MONGO_URI);
  const datasetPath = path.join(__dirname, 'evalDataset.json');
  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf-8'));

  console.log('================================================================');
  console.log('   SUCHITRA ACADEMY ASSISTANT - AUTOMATED EVALUATION REPORT     ');
  console.log('================================================================\n');

  let passedCount = 0;

  for (const item of dataset) {
    const start = Date.now();
    const result = await answerPolicyQuestion(item.question);
    const duration = Date.now() - start;

    let passed = false;
    let reason = '';

    if (!item.isAnswerable) {
      const abstained =
        !result.answeredFromPolicy &&
        result.answer.toLowerCase().includes('contact the team');
      passed = abstained;
      reason = passed
        ? 'Correctly abstained with fallback message.'
        : `Hallucinated or failed to abstain: "${result.answer}"`;
    } else {
      const lowerAns = result.answer.toLowerCase();
      const matchedKeywords = item.expectedKeywords.filter(kw =>
        lowerAns.includes(kw.toLowerCase())
      );
      const keywordRatio = matchedKeywords.length / item.expectedKeywords.length;
      const hasCitations = result.citations && result.citations.length > 0;

      passed = result.answeredFromPolicy && keywordRatio >= 0.6 && hasCitations;
      reason = passed
        ? `Matched ${matchedKeywords.length}/${item.expectedKeywords.length} key facts + cited ${result.citations[0]?.policyTitle}`
        : `Missed key facts (${matchedKeywords.length}/${item.expectedKeywords.length}) or missing citation.`;
    }

    if (passed) passedCount++;

    console.log(`[Q${item.id}] (${item.difficulty}) -> ${passed ? 'PASS' : 'FAIL'} (${duration}ms)`);
    console.log(`  Question : ${item.question}`);
    console.log(`  Expected : ${item.expectedAnswer}`);
    console.log(`  Actual   : ${result.answer.replace(/\n/g, ' ')}`);
    console.log(`  Notes    : ${reason}\n`);
  }

  console.log('================================================================');
  console.log(`FINAL SCORE: ${passedCount} / ${dataset.length} (${((passedCount / dataset.length) * 100).toFixed(1)}%)`);
  console.log('================================================================');

  await mongoose.disconnect();
}

runEvaluation().catch(err => {
  console.error('Evaluation failed:', err);
  process.exit(1);
});
