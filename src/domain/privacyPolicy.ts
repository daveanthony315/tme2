export interface PrivacySection {
  title: string;
  body: string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const PrivacyPolicyDocument = {
  EFFECTIVE_DATE: 'November 24, 2026',

  sections(contactEmail: string): PrivacySection[] {
    return [
      {
        title: '1. Local On-Device Storage & Zero Cloud Collection',
        body: "The Mindless Estimator operates offline-first with optional cloud sync. Local app data is stored on your device inside your browser's private storage, and cloud sync runs only when you sign in.",
      },
      {
        title: '2. Customer Information',
        body: 'Customer records you enter—including names, company names, phone numbers, email addresses, street addresses, and job notes—remain strictly on your device. Customer details are used only to prefill estimates and proposals or appear inside printable/PDF documents when you choose to generate one.',
      },
      {
        title: '3. Estimates, Proposals & Business Details',
        body: 'Room dimensions, service scopes, Price Book rates, material takeoffs, taxes, discounts, proposal terms, and your company header details are saved locally on your device. When you tap Print / Save PDF, your browser renders the document locally through the system print dialog; we never receive or store a copy.',
      },
      {
        title: '4. Data Retention',
        body: 'Your saved estimates, proposals, customer records, Price Book items, and preferences remain stored locally on your device until you edit them, delete them inside the app, reset settings, or clear your browser storage.',
      },
      {
        title: '5. Device Backups & Manual Exports',
        body: 'To protect client contact details and pricing proposals, automatic cloud syncing is disabled. Data leaves your device only when you manually export a Price Book or Settings JSON backup or export/print a PDF through your browser.',
      },
      {
        title: '6. Data Deletion & User Control',
        body: 'You have full control over your data at all times: delete individual estimates, proposals, customers, or Price Book items directly in the app; reset customization settings in Settings; or remove all app data permanently by clearing browser site storage.',
      },
      {
        title: '7. Contact & Policy Updates',
        body: `If you have questions about this Privacy Policy or how The Mindless Estimator handles data on your device, contact ${contactEmail}. Any future policy updates will be reflected inside this screen and at the matching published web URL listed in Settings.`,
      },
    ];
  },

  buildPlainText(companyName: string, contactEmail: string): string {
    const lines = [
      `PRIVACY POLICY — THE MINDLESS ESTIMATOR (${companyName})`,
      `Effective Date: ${this.EFFECTIVE_DATE}`,
      '',
    ];
    for (const sec of this.sections(contactEmail)) {
      lines.push(sec.title, sec.body, '');
    }
    return lines.join('\n');
  },

  buildStandaloneHtml(companyName: string, contactEmail: string): string {
    const safeCompany = esc(companyName);
    const safeEmail = esc(contactEmail);
    const bodyHtml = this.sections(contactEmail)
      .map((sec) => `<section><h2>${esc(sec.title)}</h2><p>${esc(sec.body)}</p></section>`)
      .join('\n');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Privacy Policy — The Mindless Estimator</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #16202F; background: #F4F7FB; margin: 0; padding: 24px; line-height: 1.6; }
    main { max-width: 780px; margin: 0 auto; background: #FFFFFF; border: 1px solid #D5E0EE; border-radius: 14px; padding: 28px; box-shadow: 0 4px 16px rgba(16,24,39,0.06); }
    h1 { margin: 0 0 6px; font-size: 26px; color: #004299; }
    .meta { color: #4D6278; font-size: 14px; margin-bottom: 22px; border-bottom: 2px solid #E2E8F0; padding-bottom: 14px; }
    section { margin-bottom: 18px; }
    h2 { font-size: 17px; color: #0F172A; margin: 0 0 6px; }
    p { margin: 0; color: #334155; font-size: 15px; }
    footer { margin-top: 24px; padding-top: 14px; border-top: 1px solid #E2E8F0; font-size: 13px; color: #52657B; }
  </style>
</head>
<body>
  <main>
    <h1>Privacy Policy — The Mindless Estimator</h1>
    <div class="meta">Publisher: ${safeCompany} · Effective Date: ${this.EFFECTIVE_DATE} · Contact: <a href="mailto:${safeEmail}">${safeEmail}</a></div>
    ${bodyHtml}
    <footer>Published for The Mindless Estimator. This web policy mirrors the in-app Privacy Policy screen.</footer>
  </main>
</body>
</html>`;
  },
};

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}
