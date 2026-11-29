import React from 'react';
import { ArrowLeft, Copy, Download, ExternalLink, Home, Lock } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrSecondaryButton,
  ThdrSubCard,
} from '../components/CommonComponents';
import { PrivacyPolicyDocument, isValidHttpUrl } from '../domain/privacyPolicy';
import { downloadTextFile } from '../domain/codec';
import { ColorHexCodec } from '../types/models';

export const PrivacyPolicyScreen: React.FC = () => {
  const { settings, palette, goBack, setRoute, showSnackbar } = useEstimator();

  const companyName = settings.companyName.trim() || 'The Home Improvement / House DR';
  const contactEmail = settings.companyEmail.trim() || 'thehousedrcny@gmail.com';
  const sections = PrivacyPolicyDocument.sections(contactEmail);
  const hasValidUrl = isValidHttpUrl(settings.privacyPolicyUrl);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(
        PrivacyPolicyDocument.buildPlainText(companyName, contactEmail)
      );
      showSnackbar('Privacy Policy copied to clipboard');
    } catch {
      showSnackbar('Could not copy policy text');
    }
  };

  const handleExportHtml = () => {
    downloadTextFile(
      'thdr-privacy-policy.html',
      PrivacyPolicyDocument.buildStandaloneHtml(companyName, contactEmail),
      'text/html'
    );
    showSnackbar('Downloaded HTML Privacy Policy');
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 py-4 sm:px-5 pb-24 md:pb-8">
      <ThdrCard>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer"
            style={{ borderColor: palette.outline, color: palette.textPrimary }}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.18),
              borderColor: ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.45),
              color: palette.brandHighlight,
            }}
          >
            <Lock className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-extrabold">Privacy Policy</h1>
            <div className="text-xs font-bold" style={{ color: palette.brandHighlight }}>
              Effective {PrivacyPolicyDocument.EFFECTIVE_DATE} · On-Device First
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRoute('home')}
            aria-label="Go to Home"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer"
            style={{ borderColor: palette.outline, color: palette.brandHighlight }}
          >
            <Home className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 text-xs sm:text-sm" style={{ color: palette.textMuted }}>
          How The Mindless Estimator stores, protects, backs up, and lets you delete customer records,
          estimates, proposals, and local business settings.
        </p>
      </ThdrCard>

      <ThdrCard>
        <div className="flex flex-col gap-3">
          {sections.map((sec) => (
            <ThdrSubCard key={sec.title}>
              <h2 className="text-sm font-extrabold">{sec.title}</h2>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed" style={{ color: palette.textMuted }}>
                {sec.body}
              </p>
            </ThdrSubCard>
          ))}
        </div>
      </ThdrCard>

      <ThdrCard>
        <h2 className="text-base font-extrabold">Public Web Policy &amp; Export</h2>
        <p className="mt-1 text-xs sm:text-sm" style={{ color: palette.textMuted }}>
          {hasValidUrl
            ? `Published URL: ${settings.privacyPolicyUrl.trim()}`
            : 'No public URL configured yet. Add your hosted HTTPS Privacy Policy URL in Settings to link your published policy.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {hasValidUrl && (
            <a
              href={settings.privacyPolicyUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white"
              style={{ backgroundColor: palette.primary }}
            >
              <ExternalLink className="h-4 w-4" />
              <span>Open Public Privacy Policy URL</span>
            </a>
          )}
          <ThdrSecondaryButton onClick={handleExportHtml}>
            <Download className="h-4 w-4" />
            <span>Export HTML Policy</span>
          </ThdrSecondaryButton>
          <ThdrSecondaryButton onClick={handleCopyText}>
            <Copy className="h-4 w-4" />
            <span>Copy Policy Text</span>
          </ThdrSecondaryButton>
        </div>
      </ThdrCard>
    </div>
  );
};
