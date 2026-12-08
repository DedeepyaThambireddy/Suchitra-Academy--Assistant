import mongoose from 'mongoose';
import dotenv from 'dotenv';
import PolicyChunk from '../models/PolicyChunk.js';
import { parseAndChunkPdf } from '../services/pdfParser.js';
import { getEmbeddingsBatch } from '../services/ragService.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/suchitra_policies';
const PDF_PATH = process.env.PDF_PATH || './data/policies.pdf';

async function runIngestion() {
  console.log(`Connecting to MongoDB at ${MONGO_URI}...`);
  await mongoose.connect(MONGO_URI);

  console.log(`Parsing PDF with layout-aware table extraction from ${PDF_PATH}...`);
  const chunks = await parseAndChunkPdf(PDF_PATH);
  const tableChunksCount = chunks.filter(c => c.content.includes('| --- |')).length;
  console.log(`Extracted ${chunks.length} policy chunks (${tableChunksCount} containing structured Markdown tables).`);

  await PolicyChunk.deleteMany({});
  console.log('Cleared existing policy chunks.');

  const batchSize = 40;
  let denseVectorsGenerated = 0;

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    console.log(`Generating dense embeddings + lexical index for chunks ${i + 1} to ${Math.min(i + batchSize, chunks.length)}...`);
    const textsToEmbed = batch.map(
      b => `Policy: ${b.policyTitle} (${b.policyNumber}) | Section: ${b.sectionHeading}\n${b.content}`
    );
    const embeddings = await getEmbeddingsBatch(textsToEmbed);
    const docs = batch.map((item, idx) => {
      const vec = embeddings[idx] || [];
      if (vec.length > 0) denseVectorsGenerated++;
      return {
        ...item,
        embedding: vec
      };
    });
    await PolicyChunk.insertMany(docs);
  }

  console.log(`Ingestion complete! Indexed ${chunks.length} chunks (${denseVectorsGenerated} with dense vector embeddings).`);
  await mongoose.disconnect();
}

runIngestion().catch(err => {
  console.error('Ingestion failed:', err);
  process.exit(1);
});
