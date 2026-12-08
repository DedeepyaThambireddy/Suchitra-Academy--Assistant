import fs from 'fs';
import pdfParse from 'pdf-parse';

function classifyAudience(policyTitle, department, content) {
  const titleLower = `${policyTitle}`.toLowerCase();
  const combined = `${policyTitle} ${department} ${content}`.toLowerCase();

  // Always accessible to parents, staff, and admin
  const parentAccessibleKeywords = [
    'anti-bullying',
    'anti bullying',
    'bullying',
    'cyberbullying',
    'student code of conduct',
    'student absenteeism',
    'food and hygiene',
    'transport',
    'child safety',
    'pocso',
    'posco',
    'parent',
    'sparsh',
    'library',
    'uniform',
    'grooming'
  ];

  if (parentAccessibleKeywords.some(k => titleLower.includes(k) || combined.includes(k))) {
    return ['admin', 'staff', 'parent'];
  }

  const internalOnlyKeywords = [
    'employee benefit',
    'employee referral',
    'exit policy',
    'open door policy',
    'training policy',
    'compensatory off',
    'intern/contract staff',
    'maternity policy',
    'moonlighting',
    'employee leave policy',
    'recruitment policy',
    'internal job posting',
    'purchase policy',
    'event expenditure',
    'requisition from stores',
    'code of conduct for all staff',
    'staff acceptable ict'
  ];

  if (internalOnlyKeywords.some(k => titleLower.includes(k))) {
    return ['admin', 'staff'];
  }

  return ['admin', 'staff', 'parent'];
}

/**
 * Reconstructs layout-aware lines and multi-column Markdown tables from PDF glyph coordinates (x, y).
 * Groups glyphs into horizontal rows (y-tolerance = 4.2pt), detects wide horizontal column gaps (> 26pt)
 * or explicit '|' separators, and formats multi-row tabular blocks as clean Markdown pipe tables so
 * row-column relationships (OPEX/CAPEX purchase schedules, Recruitment TAT tables, Process Steps)
 * remain intact during chunking and retrieval.
 */
function reconstructLayoutAwarePage(items) {
  if (!items || !items.length) return '';

  const glyphs = items
    .map(item => {
      const str = (item.str || '').replace(/\s+/g, ' ');
      if (!str.trim()) return null;
      const x = item.transform ? item.transform[4] : 0;
      const y = item.transform ? item.transform[5] : 0;
      const width = item.width || str.length * 4.5;
      return { str: str.trim(), x, y, width, endX: x + width };
    })
    .filter(Boolean);

  if (!glyphs.length) return '';

  // Sort top-to-bottom (descending Y), then left-to-right (ascending X)
  glyphs.sort((a, b) => {
    if (Math.abs(b.y - a.y) > 4.2) return b.y - a.y;
    return a.x - b.x;
  });

  // Group glyphs into horizontal visual rows
  const rows = [];
  for (const g of glyphs) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(lastRow.y - g.y) <= 4.2) {
      lastRow.items.push(g);
    } else {
      rows.push({ y: g.y, items: [g] });
    }
  }

  // Segment each row into columns using horizontal X-gaps (> 26pt) or '|' delimiters
  const structuredRows = rows.map(row => {
    row.items.sort((a, b) => a.x - b.x);
    const cells = [];
    let currentCell = '';
    let prevEndX = null;

    for (const item of row.items) {
      if (item.str === '|') {
        if (currentCell.trim()) cells.push(currentCell.trim());
        currentCell = '';
        prevEndX = item.endX;
        continue;
      }

      if (prevEndX === null) {
        currentCell = item.str;
      } else {
        const gap = item.x - prevEndX;
        if (gap > 26) {
          cells.push(currentCell.trim());
          currentCell = item.str;
        } else if (gap > 2.2) {
          currentCell += ' ' + item.str;
        } else {
          currentCell += item.str;
        }
      }
      prevEndX = item.endX;
    }

    if (currentCell.trim()) {
      cells.push(currentCell.trim());
    }

    return {
      y: row.y,
      cells,
      isTableCandidate: cells.length >= 2
    };
  });

  // Emit clean Markdown pipe tables for contiguous multi-column blocks
  const outputBlocks = [];
  let i = 0;

  while (i < structuredRows.length) {
    let j = i;
    while (j < structuredRows.length && structuredRows[j].isTableCandidate) {
      j++;
    }

    if (j - i >= 2) {
      const tableSlice = structuredRows.slice(i, j);
      const maxCols = Math.max(...tableSlice.map(r => r.cells.length));

      const normalizedRows = tableSlice.map(r => {
        const padded = [...r.cells];
        while (padded.length < maxCols) padded.push('');
        return padded;
      });

      const header = `| ${normalizedRows[0].join(' | ')} |`;
      const separator = `| ${normalizedRows[0].map(() => '---').join(' | ')} |`;
      const body = normalizedRows
        .slice(1)
        .map(cols => `| ${cols.join(' | ')} |`)
        .join('\n');

      outputBlocks.push(`${header}\n${separator}\n${body}`);
      i = j;
    } else {
      outputBlocks.push(structuredRows[i].cells.join(' '));
      i++;
    }
  }

  return outputBlocks.join('\n').trim();
}

/**
 * Table-boundary-preserving chunker: keeps Markdown tables intact or repeats table headers
 * when splitting oversized tables across chunks.
 */
function smartChunkPageText(pageText, maxChars = 1250, overlapChars = 200) {
  if (pageText.length <= maxChars) return [pageText];

  const lines = pageText.split('\n');
  const blocks = [];
  let currentBlock = [];
  let inTable = false;

  for (const line of lines) {
    const isTableLine = line.trim().startsWith('|') && line.trim().endsWith('|');
    if (isTableLine && !inTable) {
      if (currentBlock.length) {
        blocks.push({ text: currentBlock.join('\n'), isTable: false });
        currentBlock = [];
      }
      inTable = true;
      currentBlock.push(line);
    } else if (!isTableLine && inTable) {
      blocks.push({ text: currentBlock.join('\n'), isTable: true });
      currentBlock = [line];
      inTable = false;
    } else {
      currentBlock.push(line);
    }
  }
  if (currentBlock.length) {
    blocks.push({ text: currentBlock.join('\n'), isTable: inTable });
  }

  const chunks = [];
  let buffer = '';

  for (const block of blocks) {
    if ((buffer + '\n' + block.text).trim().length <= maxChars) {
      buffer = buffer ? `${buffer}\n${block.text}` : block.text;
    } else {
      if (buffer.trim()) {
        chunks.push(buffer.trim());
      }
      if (block.text.length <= maxChars) {
        const tail = !block.isTable && buffer.length > overlapChars
          ? buffer.slice(-overlapChars)
          : '';
        buffer = tail ? `${tail}\n${block.text}` : block.text;
      } else if (block.isTable) {
        const tLines = block.text.split('\n');
        const tableHeader = tLines.slice(0, 2).join('\n');
        let tChunk = tableHeader;
        for (let r = 2; r < tLines.length; r++) {
          if ((tChunk + '\n' + tLines[r]).length > maxChars && tChunk !== tableHeader) {
            chunks.push(tChunk.trim());
            tChunk = `${tableHeader}\n${tLines[r]}`;
          } else {
            tChunk += `\n${tLines[r]}`;
          }
        }
        buffer = tChunk;
      } else {
        let start = 0;
        while (start < block.text.length) {
          const end = Math.min(start + maxChars, block.text.length);
          chunks.push(block.text.slice(start, end).trim());
          if (end === block.text.length) break;
          start += maxChars - overlapChars;
        }
        buffer = '';
      }
    }
  }

  if (buffer.trim()) {
    chunks.push(buffer.trim());
  }

  return chunks;
}

export async function parseAndChunkPdf(pdfPath) {
  if (!fs.existsSync(pdfPath)) {
    throw new Error(`PDF file not found at ${pdfPath}. Please place 'Suchitra Academy Policies (REVISED).pdf' at backend/data/policies.pdf`);
  }

  const dataBuffer = fs.readFileSync(pdfPath);
  const pages = [];

  const options = {
    pagerender: async function (pageData) {
      const textContent = await pageData.getTextContent();
      const layoutAwareText = reconstructLayoutAwarePage(textContent.items);
      pages.push({
        pageNumber: pageData.pageNumber,
        text: layoutAwareText
      });
      return layoutAwareText;
    }
  };

  await pdfParse(dataBuffer, options);

  let currentPolicy = {
    policyTitle: 'Foreword & School Values',
    policyNumber: 'Intro',
    department: 'Administration'
  };

  const chunks = [];
  let chunkCounter = 1;

  for (const page of pages) {
    if (!page.text || page.text.length < 30) continue;

    const lines = page.text.split('\n').map(l => l.trim()).filter(Boolean);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^Department Name:/i.test(line)) {
        currentPolicy.department = line.replace(/^Department Name:/i, '').trim();
        const prevLine = i > 0 ? lines[i - 1] : '';
        if (prevLine && prevLine.length > 4 && prevLine.length < 90 && !/^\d+$/.test(prevLine)) {
          currentPolicy.policyTitle = prevLine;
        } else if (page.pageNumber === 5) {
          currentPolicy.policyTitle = 'Student Code of Conduct';
        }
      }
      if (/^Policy Number:/i.test(line)) {
        currentPolicy.policyNumber = line.replace(/^Policy Number:/i, '').trim();
        const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
        if (
          nextLine &&
          nextLine.length > 4 &&
          nextLine.length < 90 &&
          !/^(School Policy|Objective|Scope|Purpose|Department)/i.test(nextLine)
        ) {
          currentPolicy.policyTitle = nextLine;
        }
      }
    }

    const audience = classifyAudience(currentPolicy.policyTitle, currentPolicy.department, page.text);
    const pageChunks = smartChunkPageText(page.text, 1250, 200);

    for (const slice of pageChunks) {
      const sectionHeading = extractSectionHeading(slice);
      chunks.push({
        chunkId: `chunk_${chunkCounter++}`,
        policyTitle: currentPolicy.policyTitle,
        policyNumber: currentPolicy.policyNumber,
        department: currentPolicy.department,
        audience,
        sectionHeading,
        pageStart: page.pageNumber,
        pageEnd: page.pageNumber,
        content: slice
      });
    }
  }

  return chunks;
}

function extractSectionHeading(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 6)) {
    if (line.endsWith(':') && line.length < 75 && !line.startsWith('|')) {
      return line.replace(/:$/, '');
    }
  }
  return 'Policy Details';
}
