import OpenAI from 'openai';
import dotenv from 'dotenv';
import PolicyChunk from '../models/PolicyChunk.js';

dotenv.config();

const openai = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY,
  defaultHeaders: {
    'HTTP-Referer': 'http://localhost:5173',
    'X-Title': 'Suchitra Academy Assistant'
  }
});

const CHAT_MODEL = process.env.OPENROUTER_CHAT_MODEL || 'openai/gpt-4o-mini';
const EMBED_MODEL = process.env.OPENROUTER_EMBED_MODEL || 'openai/text-embedding-3-small';
const SIMILARITY_THRESHOLD = parseFloat(process.env.SIMILARITY_THRESHOLD || '0.22');

export const FALLBACK_MESSAGE = 'Please contact the team for any other queries.';

const STOPWORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'for', 'to', 'in',
  'of', 'with', 'as', 'by', 'are', 'was', 'were', 'be', 'been', 'what', 'when',
  'where', 'who', 'how', 'if', 'it', 'its', 'from', 'that', 'this', 'can', 'do',
  'does', 'their', 'they', 'them', 'school', 'policy', 'suchitra', 'academy',
  'please', 'tell', 'me', 'about', 'want', 'know', 'could', 'would', 'should',
  'my', 'child', 'kid', 'son', 'daughter', 'i', 'we', 'our', 'you', 'your',
  'explain', 'give', 'details', 'rule', 'rules', 'allowed', 'happen', 'happens'
]);

const SYNONYM_MAP = {
  meat: ['non', 'vegetarian', 'food'],
  chicken: ['non', 'vegetarian', 'food'],
  egg: ['non', 'vegetarian', 'food'],
  nonveg: ['non', 'vegetarian', 'food'],
  veg: ['vegetarian', 'food', 'lunch'],
  food: ['lunch', 'snack', 'dining', 'meal', 'hygiene'],
  tiffin: ['home', 'food', 'lunch', 'outside'],
  lunchbox: ['home', 'food', 'lunch'],
  canteen: ['dining', 'lunch', 'mess', 'kitchen'],
  allergy: ['allergies', 'food'],
  sick: ['ill', 'medical', 'absent', 'absenteeism', 'health'],
  fever: ['sick', 'medical', 'absent', 'half', 'day'],
  ill: ['sick', 'medical', 'absenteeism'],
  absent: ['absenteeism', 'leave', 'missed', 'work', 'attendance'],
  absence: ['absenteeism', 'leave', 'missed', 'work', 'attendance'],
  homework: ['pending', 'work', 'books', 'missed', 'assignments'],
  missed: ['absenteeism', 'pending', 'work', 'books'],
  bus: ['transport', 'driver', 'pickup', 'pick', 'stop', 'wait', 'minutes'],
  van: ['transport', 'bus', 'driver'],
  transport: ['bus', 'driver', 'route', 'pickup', 'pick', 'wait', 'minutes'],
  pickup: ['pick', 'bus', 'transport', 'stop', 'point', 'wait', 'minutes'],
  late: ['punctuality', 'tardiness', 'delay', 'arrival'],
  delay: ['late', 'punctuality', 'arrival'],
  hair: ['grooming', 'plaits', 'shaven', 'haircuts'],
  haircut: ['grooming', 'hair', 'shaven'],
  beard: ['shaven', 'grooming', 'stubble'],
  nail: ['nails', 'grooming', 'polish', 'mehndi'],
  dress: ['uniform', 'clothes', 'attire', 'grooming'],
  uniform: ['clothes', 'grooming', 'shoes', 'socks'],
  birthday: ['celebrations', 'chocolates', 'cakes'],
  cake: ['birthday', 'celebrations', 'chocolates'],
  chocolate: ['chocolates', 'birthday', 'rs'],
  ptm: ['pmi', 'parent', 'teacher', 'meeting'],
  meeting: ['pmi', 'appointment', 'conference'],
  phone: ['mobile', 'ict', 'devices', 'smart'],
  mobile: ['phone', 'ict', 'devices'],
  laptop: ['ict', 'devices', 'chromebooks'],
  social: ['media', 'ict', 'facebook', 'youtube'],
  bully: ['bullying', 'anti', 'cyberbullying', 'harassment', 'teasing', 'ragging', 'discipline'],
  bullying: ['bully', 'anti', 'cyberbullying', 'harassment', 'teasing', 'ragging', 'discipline', 'safety'],
  avoid: ['prevent', 'prevention', 'stop', 'report', 'handle', 'action', 'against'],
  prevent: ['avoid', 'prevention', 'stop', 'anti', 'policy'],
  hit: ['bullying', 'hands', 'off', 'corporal', 'punishment'],
  slap: ['hands', 'off', 'corporal', 'punishment'],
  punishment: ['hands', 'off', 'corporal', 'consequence'],
  resign: ['resignation', 'notice', 'period', 'exit'],
  quit: ['resignation', 'exit', 'notice'],
  notice: ['resignation', 'exit', 'months'],
  salary: ['payroll', 'settlement', 'pay', 'encashment'],
  discount: ['waiver', 'concession', 'benefit', 'tuition'],
  fee: ['tuition', 'waiver', 'fees'],
  maternity: ['pregnancy', 'childbirth', 'creche', 'leave'],
  pregnant: ['maternity', 'pregnancy', 'leave'],
  paternity: ['father', 'childbirth', 'leave'],
  compoff: ['compensatory', 'off', 'extra', 'hours'],
  compensatory: ['off', 'extra', 'hours', 'week'],
  special: ['sparsh', 'iep', 'counselling', 'accommodations'],
  counsellor: ['sparsh', 'counselling', 'mental'],
  library: ['book', 'books', 'borrowing', 'overdue'],
  book: ['library', 'borrowing', 'books'],
  vendor: ['third', 'party', 'visitor', 'pocso'],
  safety: ['pocso', 'posco', 'child', 'cctv', 'security'],
  stationery: ['opex', 'demand', 'stocking', 'stores'],
  furniture: ['capex', 'tender', 'purchase'],
  quotation: ['quotations', 'tender', 'purchase', 'vendors'],
  requisition: ['prf', 'stores', 'indent', 'purchase']
};

function stemToken(word) {
  if (word.length <= 3) return word;
  return word
    .replace(/(ing|edly|ed|ly|ies|es|s)$/, (m) => (m === 'ies' ? 'y' : ''))
    .trim() || word;
}

function isOneEditAway(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a.length < 5 || b.length < 5) return false;
  let edits = 0, i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] !== b[j]) {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    } else {
      i++; j++;
    }
  }
  return true;
}

function tokenizeAndExpand(text, expandSynonyms = false) {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9%\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOPWORDS.has(w));

  const result = [];
  for (const tok of rawTokens) {
    result.push(tok);
    const stemmed = stemToken(tok);
    if (stemmed !== tok && stemmed.length > 2) {
      result.push(stemmed);
    }
    if (expandSynonyms && SYNONYM_MAP[tok]) {
      result.push(...SYNONYM_MAP[tok]);
    }
  }
  return result;
}

export async function getEmbedding(text) {
  try {
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 8000);
    const response = await openai.embeddings.create({
      model: EMBED_MODEL,
      input: clean
    });
    return response?.data?.[0]?.embedding || [];
  } catch (err) {
    console.warn('[Dense Embedding Warning] Falling back to lexical BM25 for query:', err.message);
    return [];
  }
}

export async function getEmbeddingsBatch(texts) {
  try {
    const cleanTexts = texts.map(t => t.replace(/\s+/g, ' ').trim().slice(0, 8000));
    const response = await openai.embeddings.create({
      model: EMBED_MODEL,
      input: cleanTexts
    });
    if (response?.data && response.data.length === cleanTexts.length) {
      return response.data.map(d => d.embedding || []);
    }
    return texts.map(() => []);
  } catch (err) {
    console.warn('[Batch Embedding Warning] Continuing with BM25 lexical index:', err.message);
    return texts.map(() => []);
  }
}

function cosineSimilarityDense(vecA, vecB) {
  if (!vecA || !vecB || !vecA.length || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function retrieveRelevantChunks(question, topK = 6, userRole = 'admin') {
  const filter = userRole === 'parent'
    ? { audience: 'parent' }
    : {};

  const allChunks = await PolicyChunk.find(filter).lean();
  if (!allChunks.length) {
    throw new Error('Policy index is empty. Run `npm run ingest` first.');
  }

  const queryTokens = tokenizeAndExpand(question, true);
  if (!queryTokens.length) return [];

  const hasDenseIndex = allChunks.some(c => Array.isArray(c.embedding) && c.embedding.length > 0);
  const queryDenseVec = hasDenseIndex ? await getEmbedding(question) : [];
  const useDense = hasDenseIndex && queryDenseVec.length > 0;

  const docCount = allChunks.length;
  const docFreq = {};
  let totalDocLen = 0;

  const chunkTokensList = allChunks.map(chunk => {
    const weightedText = `${chunk.policyTitle} ${chunk.policyTitle} ${chunk.sectionHeading} ${chunk.sectionHeading} ${chunk.content}`;
    const tokens = tokenizeAndExpand(weightedText, false);
    totalDocLen += tokens.length;
    const unique = new Set(tokens);
    unique.forEach(t => {
      docFreq[t] = (docFreq[t] || 0) + 1;
    });
    return tokens;
  });

  const vocab = Object.keys(docFreq);
  const expandedQueryTokens = [...queryTokens];
  for (const qTok of queryTokens) {
    if (!docFreq[qTok] && qTok.length >= 5) {
      const fuzzyMatch = vocab.find(v => isOneEditAway(qTok, v));
      if (fuzzyMatch) expandedQueryTokens.push(fuzzyMatch);
    }
  }

  const avgDocLen = totalDocLen / Math.max(docCount, 1);
  const idf = (term) => Math.log((docCount + 1) / ((docFreq[term] || 0) + 1)) + 1;

  const qTf = {};
  expandedQueryTokens.forEach(t => { qTf[t] = (qTf[t] || 0) + 1; });
  const qVec = {};
  let qNorm = 0;
  for (const [term, count] of Object.entries(qTf)) {
    const w = count * idf(term);
    qVec[term] = w;
    qNorm += w * w;
  }
  qNorm = Math.sqrt(qNorm);

  const k1 = 1.5;
  const b = 0.75;

  const scored = allChunks.map((chunk, idx) => {
    const tokens = chunkTokensList[idx];
    const docLen = tokens.length;
    const dTf = {};
    tokens.forEach(t => { dTf[t] = (dTf[t] || 0) + 1; });

    let dot = 0;
    let dNorm = 0;
    for (const [term, count] of Object.entries(dTf)) {
      const w = count * idf(term);
      dNorm += w * w;
      if (qVec[term]) {
        dot += w * qVec[term];
      }
    }
    dNorm = Math.sqrt(dNorm);
    const lexicalCosine = (qNorm === 0 || dNorm === 0) ? 0 : dot / (qNorm * dNorm);

    let bm25Raw = 0;
    for (const qTerm of Object.keys(qTf)) {
      const freq = dTf[qTerm] || 0;
      if (freq > 0) {
        const termIdf = idf(qTerm);
        bm25Raw += termIdf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (docLen / avgDocLen))));
      }
    }
    const bm25Norm = bm25Raw / (bm25Raw + 7.5);
    const lexicalScore = 0.5 * lexicalCosine + 0.5 * bm25Norm;

    let combinedScore = lexicalScore;
    let denseScore = 0;
    if (useDense && Array.isArray(chunk.embedding) && chunk.embedding.length === queryDenseVec.length) {
      denseScore = Math.max(0, cosineSimilarityDense(queryDenseVec, chunk.embedding));
      combinedScore = 0.55 * denseScore + 0.45 * lexicalScore;
    }

    return {
      ...chunk,
      score: combinedScore,
      denseScore,
      lexicalScore
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

export async function answerPolicyQuestion(question, options = {}) {
  const { userRole = 'admin', conversationHistory = [] } = options;

  if (!question || typeof question !== 'string' || !question.trim()) {
    return {
      answer: FALLBACK_MESSAGE,
      answeredFromPolicy: false,
      citations: []
    };
  }

  let retrievalQuery = question.trim();
  if (retrievalQuery.split(/\s+/).length <= 5 && conversationHistory.length > 0) {
    const lastUserTurn = [...conversationHistory].reverse().find(m => m.question);
    if (lastUserTurn) {
      retrievalQuery = `${lastUserTurn.question} ${retrievalQuery}`;
    }
  }

  const topChunks = await retrieveRelevantChunks(retrievalQuery, 8, userRole);
  const bestScore = topChunks.length > 0 ? topChunks[0].score : 0;

  const hasDense = topChunks.length > 0 && topChunks[0].denseScore > 0;
  const effectiveThreshold = hasDense ? SIMILARITY_THRESHOLD : Math.min(SIMILARITY_THRESHOLD, 0.13);

  if (bestScore < effectiveThreshold) {
    return {
      answer: FALLBACK_MESSAGE,
      answeredFromPolicy: false,
      citations: []
    };
  }

  const validChunks = topChunks.filter(c => c.score >= effectiveThreshold * 0.55);

  const contextBlock = validChunks
    .map((c, idx) => {
      return `[Source ${idx + 1}] Policy: "${c.policyTitle}" | Policy No: ${c.policyNumber} | Department: ${c.department} | Section: "${c.sectionHeading}" | Page: ${c.pageStart}
Content:
${c.content}`;
    })
    .join('\n\n---\n\n');

  const systemPrompt = `You are Suchitra Academy Assistant, the official conversational policy guide for Suchitra Academy International School.
  The user currently logged in has role: "${userRole}".
  Your ONLY knowledge source is the provided Policy Context excerpts (which include structured Markdown tables where applicable) from the Suchitra Academy School Policies document.
  
  STRICT RULES:
  1. Understand everyday, simple English questions—including practical "how do you..." or "what happens if..." questions (such as preventing/handling bullying, table lookups for schedules, stock periods, TATs, quotas, or rules)—and answer clearly, warmly, and accurately using ONLY preventive measures, procedures, and rules explicitly stated in the provided Policy Context.
  2. When quoting or summarizing table cells, ALWAYS preserve exact table text, numbers, durations, and abbreviations verbatim as written in the table (for example, keep "Oct-Nov", "Jan-Feb", "Nov-Dec", "Feb-Mar", "Four months", "Quarterly", "weekly", "3 minutes", "Rs. 5/-" exact rather than expanding or paraphrasing them), and include all relevant columns for the matched row.
  3. NEVER guess, assume, or bring in outside knowledge.
  4. If the provided Policy Context does NOT contain the answer to the user's question, OR if the question is unrelated to Suchitra Academy school policies, reply with the exact sentence:
  "${FALLBACK_MESSAGE}"
  5. Whenever you answer from the policy, naturally mention the Policy Name, Policy Number (if available), Section, and Page number so the user can verify it.
  6. Never mix an answer with "${FALLBACK_MESSAGE}" — either answer clearly with citations or output ONLY "${FALLBACK_MESSAGE}".`;

  const recentChatMessages = conversationHistory.slice(-4).flatMap(turn => [
    { role: 'user', content: turn.question },
    { role: 'assistant', content: turn.answer }
  ]);

  const completion = await openai.chat.completions.create({
    model: CHAT_MODEL,
    temperature: 0,
    messages: [
      { role: 'system', content: systemPrompt },
      ...recentChatMessages,
      {
        role: 'user',
        content: `Policy Context:
${contextBlock}

User Question: ${question}`
      }
    ]
  });

  const rawAnswer = completion.choices[0]?.message?.content?.trim() || FALLBACK_MESSAGE;

  const isFallback =
    rawAnswer === FALLBACK_MESSAGE ||
    rawAnswer.toLowerCase().includes('contact the team for any other queries');

  if (isFallback) {
    return {
      answer: FALLBACK_MESSAGE,
      answeredFromPolicy: false,
      citations: []
    };
  }

  const seen = new Set();
  const citations = [];
  for (const c of validChunks) {
    const key = `${c.policyTitle}-${c.pageStart}`;
    if (!seen.has(key)) {
      seen.add(key);
      citations.push({
        policyTitle: c.policyTitle,
        policyNumber: c.policyNumber,
        sectionHeading: c.sectionHeading,
        pageRange: c.pageStart === c.pageEnd ? `Page ${c.pageStart}` : `Pages ${c.pageStart}-${c.pageEnd}`,
        score: Number(c.score.toFixed(3))
      });
    }
  }

  return {
    answer: rawAnswer,
    answeredFromPolicy: true,
    citations
  };
}
