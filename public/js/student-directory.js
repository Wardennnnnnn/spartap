'use strict';

const studentDirectory = (() => {
  const normalizeUid = value => String(value || '').replace(/[:\s-]/g, '').toUpperCase();
  let savedStudents, index;

  function lookup(students) {
    if (savedStudents === students) return index;
    savedStudents = students;
    index = {id: new Map(), nfc: new Map(), qr: new Map()};
    for (const student of students) {
      if (!student.active) continue;
      index.id.set(student.id, student);
      if (student.nfcUid) index.nfc.set(normalizeUid(student.nfcUid), student);
      if (student.qrToken) index.qr.set(student.qrToken, student);
    }
    return index;
  }

  function resolve(students, scan) {
    const directory = lookup(students);
    if (scan.method === 'nfc') return directory.nfc.get(normalizeUid(scan.credential));
    if (scan.method === 'qr') return directory.qr.get(String(scan.credential || '').replace(/^safetap:/, ''));
    return directory.id.get(scan.studentId);
  }

  const collator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'});
  function surname(student) {
    if (student.surname || student.lastName) return student.surname || student.lastName;
    const name = String(student.name || '').trim();
    if (name.includes(',')) return name.split(',')[0].trim();
    const words = name.split(/\s+/);
    if (/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(words.at(-1))) words.pop();
    let start = words.length - 1;
    while (start > 0 && /^(de|del|dela|la|las|los|san|santa|van|von)$/i.test(words[start - 1])) start--;
    return words.slice(start).join(' ');
  }
  function givenName(student) {
    const name = String(student.name || '').trim();
    if (name.includes(',')) return name.split(',').slice(1).join(',').trim();
    const family = surname(student);
    const clean = name.replace(/\s+(jr\.?|sr\.?|ii|iii|iv)$/i, '');
    return clean.slice(0, Math.max(0, clean.length - family.length)).trim();
  }
  function sort(students, blocks = []) {
    const blockMap = new Map(blocks.map(block => [block.id, block]));
    const key = student => {
      const block = blockMap.get(student.blockId);
      return block ? [String(block.code), block.program || '', block.term || ''] : [String(student.blockLabel || student.blockId || ''), '', ''];
    };
    return [...students].sort((a, b) => {
      const ak = key(a), bk = key(b);
      return collator.compare(ak[0], bk[0]) || collator.compare(ak[1], bk[1]) || collator.compare(ak[2], bk[2]) ||
        collator.compare(surname(a), surname(b)) || collator.compare(givenName(a), givenName(b)) || collator.compare(a.studentNumber || '', b.studentNumber || '');
    });
  }

  function search(students, query, blocks = []) {
    const text = query.trim().toLowerCase();
    return sort(students, blocks).filter(student => student.active &&
      `${student.studentNumber} ${student.name}`.toLowerCase().includes(text)).slice(0, 12);
  }

  return {normalizeUid, resolve, search, sort, surname};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = studentDirectory;
else globalThis.SafeTapDirectory = studentDirectory;
