import readline from 'readline';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { answerPolicyQuestion } from '../services/ragService.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/suchitra_policies';

async function startCli() {
  await mongoose.connect(MONGO_URI);
  console.log('\n=== Suchitra Academy Assistant CLI ===');
  console.log('Type your question below (or type "exit" to quit):\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const promptUser = () => {
    rl.question('Question > ', async (input) => {
      if (input.trim().toLowerCase() === 'exit') {
        rl.close();
        await mongoose.disconnect();
        return;
      }

      try {
        const res = await answerPolicyQuestion(input);
        console.log('\nAnswer:\n' + res.answer);
        if (res.citations && res.citations.length > 0) {
          console.log('\nTop Retrieved Citations:');
          res.citations.forEach(c => {
            console.log(`  - ${c.policyTitle} (${c.policyNumber}) | ${c.sectionHeading} | ${c.pageRange} [score: ${c.score}]`);
          });
        }
        console.log('\n-----------------------------------------\n');
      } catch (err) {
        console.error('Error:', err.message);
      }
      promptUser();
    });
  };

  promptUser();
}

startCli();
