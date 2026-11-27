import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?91[\s-]?)?([6-9]\d{9}|\d{10})\b/g;
const ROLL_RE = /\b(\d{2}[A-Z]{2,5}\d{2,5}|\d{5,8})\b/i;

function cleanPhone(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

/**
 * Reconstruct visual lines per page from pdf.js text items.
 */
async function extractLinesFromPdf(buffer) {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdf = await loadingTask.promise;
  const pageLines = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const rows = [];
    for (const item of content.items) {
      const str = (item.str || '').trim();
      if (!str) continue;
      const x = item.transform?.[4] ?? 0;
      const y = item.transform?.[5] ?? 0;

      let row = rows.find((r) => Math.abs(r.y - y) <= 3.5);
      if (!row) {
        row = { y, items: [] };
        rows.push(row);
      }
      row.items.push({ x, str });
    }

    rows.sort((a, b) => b.y - a.y);
    const lines = rows.map((r) => {
      r.items.sort((a, b) => a.x - b.x);
      // Preserve column gaps when x-distance is large
      let line = '';
      let prevX = null;
      for (const it of r.items) {
        if (prevX !== null) {
          const gap = it.x - prevX;
          line += gap > 18 ? ' | ' : ' ';
        }
        line += it.str;
        prevX = it.x + it.str.length * 4;
      }
      return line.trim();
    });

    pageLines.push({ pageNum, lines });
  }

  return { numPages: pdf.numPages, pageLines };
}

/**
 * Parse labeled key-value blocks (e.g. "Name: ... \n Roll No: ...").
 */
function parseLabeledBlocks(allLines, defaults) {
  const records = [];
  let current = null;

  const pushCurrent = () => {
    if (current && (current.name || current.studentId || current.email)) {
      records.push({
        name: current.name || '',
        studentId: current.studentId || '',
        email: current.email || '',
        mobile: current.mobile || '',
        hostel: current.hostel || defaults.hostelName || '',
        room: current.room || '',
        parentName: current.parentName || '',
        parentPhone: current.parentPhone || '',
        parentEmail: current.parentEmail || '',
        academicYear: current.academicYear || defaults.academicYear || '',
      });
    }
    current = null;
  };

  const labelPatterns = [
    { key: 'name', re: /^(?:full\s*name|student\s*name|name)\s*[:\-]\s*(.+)$/i },
    { key: 'studentId', re: /^(?:student\s*id|roll\s*(?:no|number)?|enrollment\s*(?:no|id)?)\s*[:\-]\s*(.+)$/i },
    { key: 'email', re: /^(?:college\s*email|student\s*email|email)\s*[:\-]\s*(.+)$/i },
    { key: 'mobile', re: /^(?:mobile(?:\s*no|\s*number)?|student\s*phone|phone)\s*[:\-]\s*(.+)$/i },
    { key: 'hostel', re: /^(?:hostel(?:\s*name)?)\s*[:\-]\s*(.+)$/i },
    { key: 'room', re: /^(?:room(?:\s*no|\s*number)?)\s*[:\-]\s*(.+)$/i },
    { key: 'parentName', re: /^(?:parent\s*\/?\s*guardian\s*name|parent\s*name|guardian\s*name|guardian)\s*[:\-]\s*(.+)$/i },
    { key: 'parentPhone', re: /^(?:guardian\s*contact(?:\s*number)?|parent\s*phone|parent\s*mobile|guardian\s*phone)\s*[:\-]\s*(.+)$/i },
    { key: 'parentEmail', re: /^(?:guardian\s*email|parent\s*email)\s*[:\-]\s*(.+)$/i },
    { key: 'academicYear', re: /^(?:academic\s*year|batch|session)\s*[:\-]\s*(.+)$/i },
  ];

  for (const line of allLines) {
    let matched = false;
    for (const { key, re } of labelPatterns) {
      const m = line.match(re);
      if (m) {
        if (key === 'name' && current && (current.name || current.studentId || current.email)) {
          pushCurrent();
        }
        if (!current) current = {};
        let val = m[1].trim();
        if (key === 'mobile' || key === 'parentPhone') val = cleanPhone(val);
        if (key === 'studentId') val = val.toUpperCase();
        if (key === 'email' || key === 'parentEmail') val = val.toLowerCase();
        current[key] = val;
        matched = true;
        break;
      }
    }
    if (!matched && /^[-=_]{3,}$/.test(line)) {
      pushCurrent();
    }
  }
  pushCurrent();
  return records;
}

/**
 * Parse tabular / delimited rows (CSV, TSV, pipe-separated, or spaced columns).
 */
function parseTabularLines(allLines, defaults) {
  const records = [];
  const headerKeywords = /^(?:s\.?\s*no|sr\.?\s*no|student\s*id|roll|name|full\s*name)/i;

  for (const line of allLines) {
    if (!line || headerKeywords.test(line)) continue;

    // Split by pipe, tab, or comma if present
    let cols = [];
    if (line.includes('|')) {
      cols = line.split('|').map((c) => c.trim()).filter(Boolean);
    } else if (line.includes('\t')) {
      cols = line.split('\t').map((c) => c.trim()).filter(Boolean);
    } else if (line.includes(',')) {
      cols = line.split(',').map((c) => c.trim()).filter(Boolean);
    }

    const emailMatch = line.match(EMAIL_RE);
    const rollMatch = line.match(ROLL_RE);
    if (!emailMatch && !rollMatch) continue;

    if (cols.length >= 4) {
      // Strip leading serial number if present (e.g. "1" or "1.")
      if (/^\d+\.?$/.test(cols[0]) && cols.length >= 5) {
        cols = cols.slice(1);
      }

      const emails = cols.filter((c) => EMAIL_RE.test(c)).map((c) => c.match(EMAIL_RE)[0].toLowerCase());
      const phones = [];
      for (const c of cols) {
        const cleaned = cleanPhone(c);
        if (/^\d{10}$/.test(cleaned)) phones.push(cleaned);
      }

      const rollCol = cols.find((c) => ROLL_RE.test(c) && !EMAIL_RE.test(c) && !/^\d{10}$/.test(cleanPhone(c)));
      const studentId = rollCol ? rollCol.match(ROLL_RE)[1].toUpperCase() : '';
      const email = emails[0] || '';
      const parentEmail = emails[1] || '';
      const mobile = phones[0] || '';
      const parentPhone = phones[1] || '';

      // Remaining non-email, non-phone, non-roll columns: Name, Room, Parent Name
      const usedSet = new Set([rollCol, emails[0], emails[1]].filter(Boolean));
      const textCols = cols.filter((c) => {
        if (usedSet.has(c)) return false;
        const cleaned = cleanPhone(c);
        if (/^\d{10}$/.test(cleaned)) return false;
        return true;
      });

      const roomIdx = textCols.findIndex((c) => /^[A-Z]{1,2}-?\d{2,4}$/i.test(c) || /^room\s*/i.test(c));
      const room = roomIdx !== -1 ? textCols.splice(roomIdx, 1)[0].replace(/^room\s*[:\-]?\s*/i, '') : '';
      const name = textCols[0] || '';
      const parentName = textCols[1] || '';

      if (name || studentId || email) {
        records.push({
          name,
          studentId,
          email,
          mobile,
          hostel: defaults.hostelName || '',
          room,
          parentName,
          parentPhone,
          parentEmail,
          academicYear: defaults.academicYear || '',
        });
      }
    } else if (emailMatch || rollMatch) {
      // Unstructured single-line fallback
      const email = emailMatch ? emailMatch[0].toLowerCase() : '';
      const studentId = rollMatch ? rollMatch[1].toUpperCase() : '';
      const phoneMatches = [...line.matchAll(PHONE_RE)].map((m) => cleanPhone(m[0]));
      const roomMatch = line.match(/\b([A-Z]{1,2}-\d{2,4})\b/i);
      let remaining = line
        .replace(EMAIL_RE, '')
        .replace(PHONE_RE, '')
        .replace(ROLL_RE, '')
        .replace(/\b[A-Z]{1,2}-\d{2,4}\b/gi, '')
        .replace(/[|,]+/g, ' ')
        .trim();

      records.push({
        name: remaining.split(/\s{2,}/)[0]?.trim() || '',
        studentId,
        email,
        mobile: phoneMatches[0] || '',
        hostel: defaults.hostelName || '',
        room: roomMatch ? roomMatch[1].toUpperCase() : '',
        parentName: remaining.split(/\s{2,}/)[1]?.trim() || '',
        parentPhone: phoneMatches[1] || '',
        parentEmail: '',
        academicYear: defaults.academicYear || '',
      });
    }
  }

  return records;
}

/**
 * Parse a PDF buffer across all pages into candidate student records.
 */
export async function parseStudentRosterPdf(buffer, defaults = {}) {
  const { numPages, pageLines } = await extractLinesFromPdf(buffer);
  const allLines = pageLines.flatMap((p) => p.lines).filter(Boolean);

  if (allLines.length === 0) {
    const err = new Error(
      'No selectable text found in this PDF. It appears to be a scanned or image-only document. Please upload a text-based PDF roster.'
    );
    err.statusCode = 422;
    throw err;
  }

  // Try labeled blocks first if labels are present; otherwise tabular parser
  const hasLabels = allLines.some((l) =>
    /^(?:full\s*name|student\s*name|roll\s*(?:no|number)?|student\s*id)\s*[:\-]/i.test(l)
  );

  let records = hasLabels
    ? parseLabeledBlocks(allLines, defaults)
    : parseTabularLines(allLines, defaults);

  if (records.length === 0 && hasLabels) {
    records = parseTabularLines(allLines, defaults);
  }

  if (records.length === 0) {
    const err = new Error(
      'Could not detect any student records in the uploaded PDF. Ensure each row or block includes Student Name, Roll Number/Student ID, and College Email.'
    );
    err.statusCode = 422;
    throw err;
  }

  return {
    numPages,
    records: records.map((r, idx) => ({
      rowNumber: idx + 1,
      ...r,
    })),
  };
}
