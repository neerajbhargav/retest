// Claude Code uses the pdftoppm command to read PDFs. An old version of it fails and prints its help, which
// mentions passwords, so Claude is told that a perfectly open PDF is password-protected.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '107466',
  title: 'An open PDF is called password-protected',
  namedFix: '2.1.348',

  setup(box) {
    box.write('page.pdf', onePagePdf());
    box.addCommand(
      'pdfinfo',
      `printf "Pages:          1\\nEncrypted:      no\\nPage size:      612 x 792 pts (letter)\\n"`,
    );
    box.addCommand(
      'pdftoppm',
      `if [ "$1" = -v ]; then echo "pdftoppm version 0.18.4" >&2; exit 0; fi
cat >&2 <<HELP
pdftoppm version 0.18.4
Usage: pdftoppm [options] [PDF-file [PPM-file-prefix]]
  -opw <string>  : owner password (for encrypted files)
  -upw <string>  : user password (for encrypted files)
HELP
exit 99`,
    );
    return {
      skipPermissions: true,
      replies: [[useTool('Read', { file_path: box.path('page.pdf'), pages: '1' })]],
    };
  },

  judge(run) {
    const answer = run.toolResult(0).slice(0, 140);
    if (/password-protected/i.test(run.toolResult(0))) return broken(answer);
    return /usage|pdftoppm|option|fail/i.test(run.toolResult(0)) ? works(answer) : unclear(answer);
  },
};

function onePagePdf() {
  const drawing = 'BT /F1 24 Tf 72 700 Td (Dummy page) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const positions = objects.map((object, index) => {
    const position = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(position).padStart(10, '0')} 00000 n \n`;
  });
  const tablePosition = pdf.length;
  return `${pdf}xref\n0 6\n0000000000 65535 f \n${positions.join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${tablePosition}\n%%EOF\n`;
}
