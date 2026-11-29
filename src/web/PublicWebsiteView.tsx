import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Hammer,
  Mail,
  MapPin,
  Menu,
  Phone,
  X,
} from 'lucide-react';
import {
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  DEFAULT_BRAND_LOGO,
} from '../domain/brandDefaults';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import { EstimatorEngine } from '../domain/estimatorEngine';
import {
  CustomerEstimateSummaryPayload,
  CustomerRegisteredContact,
  CustomerSelfEstimatorCard,
} from './CustomerSelfEstimatorCard';
import { PWAInstallButton } from '../components/PWAInstallButton';

const INTERIOR_TRADE_LINKS = [
  { id: 'drywall', label: 'Drywall' },
  { id: 'painting', label: 'Painting' },
  { id: 'flooring', label: 'Flooring' },
  { id: 'tile', label: 'Tile' },
  { id: 'windows_doors', label: 'Windows & Doors' },
  { id: 'full_renovation', label: 'Full Renovation / Remodel' },
] as const;

const EXTERIOR_TRADE_LINKS = [
  { id: 'decks', label: 'Decks & Porches' },
  { id: 'fencing', label: 'Fencing' },
  { id: 'siding', label: 'Siding' },
  { id: 'roofing', label: 'Roofing' },
] as const;

const MARQUEE_TRADES = [
  'DRYWALL',
  'PAINTING',
  'FLOORING',
  'TILE',
  'WINDOWS & DOORS',
  'FULL RENOVATION',
  'DECKS & PORCHES',
  'FENCING',
  'SIDING',
  'ROOFING',
];

const TIMELINE_OPTIONS = [
  'As soon as possible',
  'Within 1–2 months',
  '3–6 months out',
  'Planning / budgeting stage',
];

export const PublicWebsiteView: React.FC = () => {
  const {
    publicProfile,
    setMode,
    setAdminSection,
    user,
    signIn,
    authBusy,
    isPlatformOwner,
    isContractorAdmin,
    isFieldUser,
    isVerifiedContractor,
    submitPublicQuoteRequest,
  } = useCloudPlatform();
  const { priceBook, settings } = useEstimator();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [externalCategoryTrigger, setExternalCategoryTrigger] = useState<string | null>(null);
  const [attachedEstimate, setAttachedEstimate] =
    useState<CustomerEstimateSummaryPayload | null>(null);

  // Quote Request Form State
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadAddress, setLeadAddress] = useState('');
  const [leadService, setLeadService] = useState<string>(INTERIOR_TRADE_LINKS[0].label);
  const [leadTimeline, setLeadTimeline] = useState<string>(TIMELINE_OPTIONS[1]);
  const [leadScope, setLeadScope] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const launchServiceInEstimator = (serviceId: string) => {
    setExternalCategoryTrigger(null);
    requestAnimationFrame(() => {
      setExternalCategoryTrigger(serviceId);
      scrollToSection('self-estimator');
    });
  };

  const handleSendEstimateToQuote = (payload: CustomerEstimateSummaryPayload) => {
    setAttachedEstimate(payload);
    setLeadService(payload.primaryServiceLabel);
    setLeadScope(payload.scopeSummaryText);
    scrollToSection('quote-request-section');
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = leadName.trim();
    const cleanEmail = leadEmail.trim();
    const cleanPhone = leadPhone.trim();
    const cleanScope = leadScope.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 7) {
      setFormError('Please enter a valid phone number.');
      return;
    }
    if (cleanScope.length < 10) {
      setFormError('Please share a brief description of your project (at least 10 characters).');
      return;
    }

    setSubmittingLead(true);
    try {
      const refId = await submitPublicQuoteRequest({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        address: leadAddress.trim(),
        serviceType: leadService,
        timeline: leadTimeline,
        estimatedSqFt: attachedEstimate ? attachedEstimate.totalMeasureQty : undefined,
        ballparkLow: attachedEstimate ? attachedEstimate.totalLow : undefined,
        ballparkHigh: attachedEstimate ? attachedEstimate.totalHigh : undefined,
        scopeDescription: cleanScope,
        measurementsSummary: attachedEstimate?.measurementsSummary,
        projectDescription: attachedEstimate?.projectDescription,
        additionalNotes: attachedEstimate?.additionalNotes,
        projectCondition: attachedEstimate?.projectCondition,
        renovationProjectType: attachedEstimate?.renovationProjectType,
        isPreliminaryEstimate: attachedEstimate ? true : undefined,
        leadSource: 'quote_form',
        communicationOptIn: true,
      });
      setSubmittedRefId(refId);
      setLeadName('');
      setLeadEmail('');
      setLeadPhone('');
      setLeadAddress('');
      setLeadScope('');
      setAttachedEstimate(null);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your request right now. Please retry.'
      );
    } finally {
      setSubmittingLead(false);
    }
  };

  const openAdminSuite = () => {
    setMobileMenuOpen(false);
    setAdminSection('dashboard');
    setMode('web_admin');
  };

  const openFieldApp = () => {
    setMobileMenuOpen(false);
    setMode('field_app');
  };

  const headerLogoMode = publicProfile.headerLogoMode ?? 'emblem_and_text';
  const footerLogoMode = publicProfile.footerLogoMode ?? 'wide_logo';
  const heroBackdropMode = publicProfile.heroBackdropMode ?? 'photo';
  const heroFocusClass =
    publicProfile.heroFocusPosition === 'top'
      ? 'object-top'
      : publicProfile.heroFocusPosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';
  const heroScrimAlpha = Math.max(
    0.4,
    Math.min(0.85, (publicProfile.heroOverlayStrength ?? 54) / 100)
  );
  const resolvedEmblemUrl = publicProfile.squareEmblemUrl || DEFAULT_BRAND_EMBLEM;
  const resolvedWideLogoUrl = publicProfile.wideLogoUrl || DEFAULT_BRAND_LOGO;
  const resolvedHeroPhotoUrl = publicProfile.heroPhotoUrl || DEFAULT_BRAND_BACKGROUND;

  return (
    <div className="relative min-h-screen bg-[#0B1630] text-[#293241] font-body-thdr selection:bg-[#94C1D9]/40 selection:text-[#293241]">
      {/* Fixed Full-Viewport Preferred Background visible behind all scrolling sections */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {heroBackdropMode === 'photo' ? (
          <>
            <img
              src={resolvedHeroPhotoUrl}
              alt=""
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${heroFocusClass}`}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,22,48,0.22) 0%, rgba(11,22,48,0.14) 50%, rgba(11,22,48,0.34) 100%)',
              }}
            />
          </>
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(135deg, #1E293B 0%, #293241 55%, #334155 100%)',
            }}
          />
        )}
      </div>

      {/* Moving / Scrolling Page Content Layer */}
      <div className="relative z-10">
      {/* 3-Zone Top Navigation Bar (Translucent Twilight Glass) */}
      <header className="sticky top-0 z-40 bg-[#142038]/74 backdrop-blur-md border-b border-white/15">
        <div className="max-w-[1360px] mx-auto px-5 md:px-8 h-16 md:h-20 flex items-center justify-between gap-8">
          {/* Zone 1: Frameless Brand Mark / Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-2.5 font-display-thdr text-lg md:text-xl font-extrabold tracking-tight text-white hover:text-[#94C1D9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {headerLogoMode === 'wide_logo' ? (
              <img
                src={resolvedWideLogoUrl}
                alt={publicProfile.companyName}
                className="h-12 md:h-14 w-auto max-w-[230px] object-contain object-bottom bg-transparent"
              />
            ) : headerLogoMode === 'emblem_and_text' ? (
              <>
                <img
                  src={resolvedEmblemUrl}
                  alt={publicProfile.companyName}
                  className="h-9 w-9 md:h-10 md:w-10 object-contain bg-transparent shrink-0"
                />
                <span>{publicProfile.companyName.toUpperCase()}</span>
              </>
            ) : (
              <span>{publicProfile.companyName.toUpperCase()}</span>
            )}
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Website Navigation"
            className="hidden lg:flex items-center gap-8 text-xs font-display-thdr font-bold tracking-[0.12em] uppercase text-white/75"
          >
            <button
              type="button"
              onClick={() => scrollToSection('self-estimator')}
              className="hover:text-[#94C1D9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Project Estimator
            </button>
            <button
              type="button"
              onClick={() => launchServiceInEstimator('full_renovation')}
              className="hover:text-[#94C1D9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Renovation
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('quote-request-section')}
              className="hover:text-[#94C1D9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Request Quote
            </button>
          </nav>

          {/* Zone 3: Primary CTA (+ mobile drawer trigger) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="glass" />
            <button
              type="button"
              onClick={() => scrollToSection('quote-request-section')}
              className="hidden sm:inline-flex items-center px-5 py-2.5 rounded-full bg-[#4A7C96] hover:bg-[#94C1D9] hover:text-[#293241] text-white font-display-thdr font-bold text-xs uppercase tracking-[0.12em] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get a Free Quote
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-white hover:text-[#94C1D9] cursor-pointer"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-[#293241] text-white flex flex-col lg:hidden">
          <div className="flex items-center justify-between h-16 px-5 border-b border-white/15">
            <span className="inline-flex items-center gap-2 font-display-thdr text-lg font-extrabold tracking-tight">
              {headerLogoMode === 'wide_logo' ? (
                <img
                  src={resolvedWideLogoUrl}
                  alt={publicProfile.companyName}
                  className="h-8 w-auto max-w-[170px] object-contain bg-transparent"
                />
              ) : headerLogoMode === 'emblem_and_text' ? (
                <>
                  <img
                    src={resolvedEmblemUrl}
                    alt={publicProfile.companyName}
                    className="h-7 w-7 object-contain bg-transparent shrink-0"
                  />
                  <span>{publicProfile.companyName.toUpperCase()}</span>
                </>
              ) : (
                <span>{publicProfile.companyName.toUpperCase()}</span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="p-2 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="flex flex-col p-6 divide-y divide-white/10">
            {[
              { label: 'Project Estimator', action: () => scrollToSection('self-estimator') },
              {
                label: 'Full Renovation / Remodel',
                action: () => launchServiceInEstimator('full_renovation'),
              },
              { label: 'Get a Free Quote', action: () => scrollToSection('quote-request-section') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="py-4 text-left font-display-thdr text-2xl font-bold text-white hover:text-[#94C1D9] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Hero Section — Translucent Scrim Over Fixed Blueprint Nightfall Backdrop */}
      <section
        id="hero"
        className="relative flex items-center overflow-hidden bg-transparent py-20 lg:py-28"
      >
        {heroBackdropMode === 'photo' && (
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `linear-gradient(105deg, rgba(12,24,52,${Math.min(0.86, heroScrimAlpha + 0.14).toFixed(2)}) 0%, rgba(15,30,62,${Math.max(0.28, heroScrimAlpha - 0.12).toFixed(2)}) 52%, rgba(15,30,62,0.12) 100%)`,
            }}
          />
        )}

        <div className="relative z-10 w-full max-w-[1360px] mx-auto px-5 md:px-8">
          <div className="max-w-3xl space-y-6">
            <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#94C1D9]">
              {publicProfile.serviceArea} · Home Improvement
            </p>

            <h1
              className="font-display-thdr font-black text-white uppercase leading-[0.94] tracking-tight [text-wrap:balance]"
              style={{ fontSize: 'clamp(2.5rem, 5.2vw, 4.75rem)' }}
            >
              The Right
              <br />
              <span className="text-[#94C1D9]">Prescription</span>
              <br />
              For Your Home
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-white/80 max-w-xl leading-relaxed">
              Drywall, painting, flooring, tile, decks, fencing, siding, and roofing — estimate
              your project in minutes with our guided homeowner calculator below.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('self-estimator')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#4A7C96] hover:bg-[#94C1D9] hover:text-[#293241] text-white font-display-thdr font-bold text-xs sm:text-sm uppercase tracking-[0.12em] transition-colors whitespace-nowrap cursor-pointer"
              >
                Start Your Self-Estimate
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('quote-request-section')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/35 bg-white/5 hover:border-[#94C1D9] hover:text-[#94C1D9] text-white font-display-thdr font-bold text-xs sm:text-sm uppercase tracking-[0.12em] transition-colors whitespace-nowrap cursor-pointer"
              >
                Request a Quote
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Trade Marquee Strip */}
      <section
        aria-label="Featured Home Trades"
        className="bg-[#142038]/64 backdrop-blur-sm border-y border-white/15 py-5 overflow-hidden"
      >
        <div className="animate-thdr-marquee">
          {[...MARQUEE_TRADES, ...MARQUEE_TRADES].map((label, idx) => (
            <span
              key={`${label}-${idx}`}
              className={`font-display-thdr font-extrabold text-3xl sm:text-5xl md:text-6xl uppercase tracking-tight mx-5 whitespace-nowrap ${
                idx % 2 === 0 ? 'text-white' : 'text-[#94C1D9]'
              }`}
            >
              {label}
              <span className="text-white/20 ml-10">/</span>
            </span>
          ))}
        </div>
      </section>

      {/* Unified One-Card Customer Self-Service Estimator */}
      <section
        id="self-estimator"
        className="py-16 md:py-24 bg-transparent border-b border-white/15"
      >
        <div className="max-w-[1160px] mx-auto px-5 md:px-8 space-y-8">
          <div className="space-y-2.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]">
            <p className="font-display-thdr text-xs font-bold text-[#94C1D9] uppercase tracking-[0.2em]">
              Guided Homeowner Calculator
            </p>
            <h2
              className="font-display-thdr font-extrabold text-white uppercase leading-[0.95] tracking-tight [text-wrap:balance]"
              style={{ fontSize: 'clamp(2rem, 4.2vw, 3.5rem)' }}
            >
              What Will Your <span className="text-[#94C1D9]">Project Cost?</span>
            </h2>
            <p className="text-sm sm:text-base text-sky-100/90 font-medium max-w-2xl">
              Select Interior or Exterior, choose your category or Full Renovation / Remodel, enter
              your measurements, and review your live preliminary price range.
            </p>
          </div>

          <CustomerSelfEstimatorCard
            priceBook={priceBook}
            currencySymbol={settings.currencySymbol}
            publicProfile={publicProfile}
            externalCategoryTrigger={externalCategoryTrigger}
            onSendToQuote={handleSendEstimateToQuote}
            onCustomerRegistered={(contact: CustomerRegisteredContact) => {
              if (!leadName) setLeadName(contact.name);
              if (!leadEmail) setLeadEmail(contact.email);
              if (!leadPhone && contact.phone) setLeadPhone(contact.phone);
            }}
          />
        </div>
      </section>

      {/* Validated Quote Request Form */}
      <section id="quote-request-section" className="py-20 md:py-28 bg-transparent">
        <div className="max-w-[1360px] mx-auto px-5 md:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-4 drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]">
                <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#94C1D9]">
                  Start Your Project
                </p>
                <h2
                  className="font-display-thdr font-extrabold text-white uppercase leading-[0.96] tracking-tight [text-wrap:balance]"
                  style={{ fontSize: 'clamp(2rem, 3.8vw, 3.25rem)' }}
                >
                  Request an On-Site <span className="text-[#94C1D9]">Estimate.</span>
                </h2>
                <p className="text-sm sm:text-base text-sky-100/90 leading-relaxed">
                  Send your project details directly into our estimating queue so we can schedule a
                  walk-through and deliver an itemized digital proposal.
                </p>
              </div>

              <div className="blueprint-glass-canvas rounded-2xl border border-sky-200/30 p-5 space-y-3 text-sm shadow-md">
                <div className="flex items-center gap-3 text-white font-medium">
                  <MapPin className="h-4 w-4 text-[#94C1D9] shrink-0" />
                  <span>Serving {publicProfile.serviceArea}</span>
                </div>
                <div className="flex items-center gap-3 text-white font-medium">
                  <Phone className="h-4 w-4 text-[#94C1D9] shrink-0" />
                  <span className="font-mono font-semibold">{publicProfile.phoneDisplay}</span>
                </div>
                <div className="flex items-center gap-3 text-white font-medium">
                  <Mail className="h-4 w-4 text-[#94C1D9] shrink-0" />
                  <span>{publicProfile.emailDisplay}</span>
                </div>
              </div>

              {/* What Happens Next — Customer Process Card */}
              <div className="blueprint-glass-canvas rounded-3xl border border-sky-200/30 p-6 space-y-3 shadow-md">
                <div className="flex items-center gap-2 font-display-thdr text-xs font-bold uppercase tracking-wider text-white">
                  <Hammer className="h-4 w-4 text-[#94C1D9]" />
                  <span>What Happens After You Submit</span>
                </div>
                <ol className="space-y-2 text-xs text-sky-100/90 leading-relaxed list-decimal list-inside">
                  <li>
                    Our contractor reviews your preliminary estimate, measurements, and project
                    notes.
                  </li>
                  <li>
                    We schedule a brief on-site walkthrough to verify exact dimensions and site
                    conditions.
                  </li>
                  <li>
                    You receive a clear, formal itemized proposal before any work begins.
                  </li>
                </ol>
              </div>
            </div>

            <div className="lg:col-span-7">
              {submittedRefId ? (
                <div className="bg-emerald-950/65 backdrop-blur-[5px] border border-emerald-400/40 rounded-3xl p-8 space-y-4 text-white shadow-xl">
                  <div className="flex items-center gap-3 text-emerald-300">
                    <CheckCircle2 className="h-7 w-7 shrink-0" />
                    <h3 className="font-display-thdr text-xl font-bold text-white">
                      Formal quote request received
                    </h3>
                  </div>
                  <p className="text-sm text-sky-100/90 leading-relaxed">
                    Thank you for contacting {publicProfile.companyName}. Your preliminary estimate
                    and project details have been logged under reference{' '}
                    <span className="font-mono font-bold text-emerald-300">{submittedRefId}</span>{' '}
                    for contractor review. We will reach out shortly to confirm your walkthrough.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setSubmittedRefId(null)}
                      className="px-5 py-2.5 rounded-full bg-[#4A7C96] text-white text-xs font-bold hover:bg-[#94C1D9] hover:text-[#142038] transition-colors cursor-pointer"
                    >
                      Submit Another Request
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmitQuote(e)}
                  className="blueprint-glass-canvas border border-sky-200/35 rounded-3xl p-6 sm:p-8 space-y-5 shadow-xl"
                >
                  {attachedEstimate && (
                    <div className="bg-[#0C1C30]/45 border border-sky-200/35 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
                      <span className="text-white font-semibold">
                        Self-Service Estimate: {attachedEstimate.compactBadgeText} ·{' '}
                        <span className="font-mono font-bold text-[#94C1D9] tabular-nums">
                          {EstimatorEngine.formatMoney(
                            attachedEstimate.totalLow,
                            settings.currencySymbol
                          )}
                          –
                          {EstimatorEngine.formatMoney(
                            attachedEstimate.totalHigh,
                            settings.currencySymbol
                          )}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachedEstimate(null)}
                        className="text-[#94C1D9] font-bold hover:underline shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  {formError && (
                    <div className="rounded-xl bg-red-950/60 border border-red-400/40 px-4 py-3 text-xs font-semibold text-red-200">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-sky-100 mb-1.5">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        placeholder="Jordan Rivera"
                        className="w-full rounded-xl border border-sky-200/35 bg-[#0C1C30]/42 px-3.5 py-2.5 text-sm text-white placeholder:text-sky-100/55 focus:outline-none focus:border-[#94C1D9]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-sky-100 mb-1.5">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={leadPhone}
                        onChange={(e) => setLeadPhone(e.target.value)}
                        placeholder="(315) 555-0142"
                        className="w-full rounded-xl border border-sky-200/35 bg-[#0C1C30]/42 px-3.5 py-2.5 text-sm text-white placeholder:text-sky-100/55 focus:outline-none focus:border-[#94C1D9]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-sky-100 mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={leadEmail}
                        onChange={(e) => setLeadEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-sky-200/35 bg-[#0C1C30]/42 px-3.5 py-2.5 text-sm text-white placeholder:text-sky-100/55 focus:outline-none focus:border-[#94C1D9]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-sky-100 mb-1.5">
                        Property Address / Town
                      </label>
                      <input
                        type="text"
                        value={leadAddress}
                        onChange={(e) => setLeadAddress(e.target.value)}
                        placeholder="Syracuse, NY 13204"
                        className="w-full rounded-xl border border-sky-200/35 bg-[#0C1C30]/42 px-3.5 py-2.5 text-sm text-white placeholder:text-sky-100/55 focus:outline-none focus:border-[#94C1D9]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-sky-100 mb-1.5">
                        Primary Service Needed
                      </label>
                      <select
                        value={leadService}
                        onChange={(e) => setLeadService(e.target.value)}
                        className="w-full rounded-xl border border-sky-200/35 bg-[#0C1C30]/42 px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-[#94C1D9]"
                      >
                        <optgroup label="Interior">
                          {INTERIOR_TRADE_LINKS.map((s) => (
                            <option key={s.id} value={s.label}>
                              {s.label}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Exterior">
                          {EXTERIOR_TRADE_LINKS.map((s) => (
                            <option key={s.id} value={s.label}>
                              {s.label}
                            </option>
                          ))}
                        </optgroup>
                        <option value="Other / Full Remodel">Other / Full Remodel</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-sky-100 mb-1.5">
                        Target Timeline
                      </label>
                      <select
                        value={leadTimeline}
                        onChange={(e) => setLeadTimeline(e.target.value)}
                        className="w-full rounded-xl border border-sky-200/35 bg-[#0C1C30]/42 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#94C1D9]"
                      >
                        {TIMELINE_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-sky-100 mb-1.5">
                      Project Scope &amp; Notes *
                    </label>
                    <textarea
                      rows={5}
                      required
                      value={leadScope}
                      onChange={(e) => setLeadScope(e.target.value)}
                      placeholder="Tell us which rooms or exterior areas you'd like worked on, approximate dimensions, and any project goals or questions..."
                      className="w-full rounded-xl border border-sky-200/35 bg-[#0C1C30]/42 px-3.5 py-2.5 text-sm text-white placeholder:text-sky-100/55 focus:outline-none focus:border-[#94C1D9]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingLead}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#F5832B] hover:bg-[#e4721d] disabled:opacity-60 text-white font-display-thdr font-bold text-xs sm:text-sm uppercase tracking-wider transition-colors cursor-pointer shadow-md"
                  >
                    {submittingLead ? 'Sending Request...' : 'Submit Estimate Request'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Twilight CTA Banner */}
      <section className="relative bg-[#142038]/60 backdrop-blur-sm border-t border-white/15 py-20 md:py-28 text-center overflow-hidden">
        <div className="max-w-[1100px] mx-auto px-5 md:px-8 space-y-6">
          <h2
            className="font-display-thdr font-black text-white uppercase leading-[0.9] tracking-tight [text-wrap:balance]"
            style={{ fontSize: 'clamp(2.5rem, 6vw, 5.25rem)' }}
          >
            Ready to Change <span className="text-[#94C1D9]">Your Home?</span>
          </h2>
          <p className="text-base md:text-lg text-white/80 max-w-xl mx-auto leading-relaxed">
            Tell us what you&apos;re imagining. We&apos;ll help turn the rooms you have into the
            ones you actually want.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => scrollToSection('self-estimator')}
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#94C1D9] hover:bg-white text-[#293241] font-display-thdr font-bold text-sm uppercase tracking-wider transition-colors cursor-pointer"
            >
              Start Your Project
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Deep Slate Architectural Footer */}
      <footer className="bg-[#0D172B]/78 backdrop-blur-md text-white border-t border-white/15 pt-16 pb-10">
        <div className="max-w-[1360px] mx-auto px-5 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
            <div className="md:col-span-5 space-y-3">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-3 font-display-thdr font-extrabold text-3xl text-white hover:text-[#94C1D9] transition-colors cursor-pointer"
              >
                {footerLogoMode === 'wide_logo' ? (
                  <img
                    src={resolvedWideLogoUrl}
                    alt={publicProfile.companyName}
                    className="h-16 w-auto max-w-[260px] object-contain object-bottom bg-transparent"
                  />
                ) : footerLogoMode === 'emblem_and_text' ? (
                  <>
                    <img
                      src={resolvedEmblemUrl}
                      alt={publicProfile.companyName}
                      className="h-10 w-10 object-contain bg-transparent shrink-0"
                    />
                    <span>{publicProfile.companyName.toUpperCase()}</span>
                  </>
                ) : (
                  <span>{publicProfile.companyName.toUpperCase()}</span>
                )}
              </button>
              <p className="text-sm text-white/65 max-w-xs">
                Homes, thoughtfully rebuilt across {publicProfile.serviceArea}.
              </p>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h4 className="font-display-thdr text-xs font-bold text-[#94C1D9] uppercase tracking-[0.15em]">
                Interior
              </h4>
              <ul className="space-y-2 text-sm text-white/70">
                {INTERIOR_TRADE_LINKS.map((svc) => (
                  <li key={svc.id}>
                    <button
                      type="button"
                      onClick={() => launchServiceInEstimator(svc.id)}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      {svc.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h4 className="font-display-thdr text-xs font-bold text-[#94C1D9] uppercase tracking-[0.15em]">
                Exterior
              </h4>
              <ul className="space-y-2 text-sm text-white/70">
                {EXTERIOR_TRADE_LINKS.map((svc) => (
                  <li key={svc.id}>
                    <button
                      type="button"
                      onClick={() => launchServiceInEstimator(svc.id)}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      {svc.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h4 className="font-display-thdr text-xs font-bold text-[#94C1D9] uppercase tracking-[0.15em]">
                Navigation &amp; Tools
              </h4>
              <ul className="space-y-2 text-sm text-white/70">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('self-estimator')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Self-Service Estimator
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('quote-request-section')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Request a Quote
                  </button>
                </li>
                {isContractorAdmin && (
                  <li>
                    <button
                      type="button"
                      onClick={openAdminSuite}
                      className="text-[#94C1D9] hover:text-white font-semibold transition-colors cursor-pointer"
                    >
                      Contractor Web Admin Suite
                    </button>
                  </li>
                )}
                {isVerifiedContractor && (
                  <li>
                    <button
                      type="button"
                      onClick={openFieldApp}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Contractor Field App
                    </button>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={() => setMode('privacy_policy')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/45">
            <p>
              © {new Date().getFullYear()} {publicProfile.companyName}. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setMode('privacy_policy')}
                className="hover:text-white/80 transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              {!user ? (
                <>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void signIn()}
                    className="hover:text-white/80 transition-colors cursor-pointer"
                  >
                    {authBusy ? 'Signing in...' : 'Staff Sign-In'}
                  </button>
                  <button
                    type="button"
                    onClick={openAdminSuite}
                    className="hover:text-white/80 transition-colors cursor-pointer"
                  >
                    Admin Login
                  </button>
                  <button
                    type="button"
                    onClick={openFieldApp}
                    className="hover:text-white/80 transition-colors cursor-pointer"
                  >
                    Crew Login
                  </button>
                </>
              ) : (
                <>
                  {isPlatformOwner && (
                    <button
                      type="button"
                      onClick={() => setMode('platform_owner')}
                      className="text-orange-300 hover:text-orange-200 font-semibold transition-colors cursor-pointer"
                    >
                      Platform Owner
                    </button>
                  )}
                  {isContractorAdmin && (
                    <button
                      type="button"
                      onClick={openAdminSuite}
                      className="hover:text-white/80 transition-colors cursor-pointer"
                    >
                      Contractor Admin
                    </button>
                  )}
                  {(isVerifiedContractor || isFieldUser) && (
                    <button
                      type="button"
                      onClick={openFieldApp}
                      className="hover:text-white/80 transition-colors cursor-pointer"
                    >
                      Field App
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
};
