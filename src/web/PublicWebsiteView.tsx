import React, { useState } from 'react';
import {
  ArrowRight,
  Bath,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Fence,
  Hammer,
  Home,
  Mail,
  MapPin,
  Menu,
  Phone,
  Ruler,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  DEFAULT_BRAND_HERO_HEADER,
  DEFAULT_BRAND_LOGO,
  resolveSafeBrandAssetUrl,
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
  'KITCHENS & BATHROOMS',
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

const FEATURED_SERVICE_CARDS = [
  {
    id: 'full_renovation',
    title: 'Kitchens & Bathrooms',
    subtitle: 'Remodel · Upgrade · Transform',
    description:
      'Complete kitchen layouts, tile showers, vanities, backsplashes, flooring, and precision finish work built for everyday durability.',
    trades: ['Full Remodel', 'Tile & Surrounds', 'Flooring', 'Painting'],
    icon: Bath,
  },
  {
    id: 'drywall',
    title: 'Interior Renovations',
    subtitle: 'Framing · Drywall · Painting · Flooring',
    description:
      'Room-by-room structural framing, smooth Level 4/5 drywall, interior painting, hardwood or LVP flooring, and crisp trim carpentry.',
    trades: ['Drywall', 'Painting', 'Flooring', 'Windows & Doors'],
    icon: Hammer,
  },
  {
    id: 'decks',
    title: 'Exterior Improvements',
    subtitle: 'Decks · Fencing · Siding · Roofing',
    description:
      'Weather-tight siding, architectural roofing, custom wood and composite decks, porches, and perimeter fencing built to last.',
    trades: ['Decks & Porches', 'Fencing', 'Siding', 'Roofing'],
    icon: Fence,
  },
] as const;

const PROJECT_SHOWCASE_SCOPES = [
  {
    tag: 'Kitchen & Bath',
    title: 'Full Kitchen & Primary Bath Modernization',
    scope:
      'Selective demolition, waterproof tile surround installation, custom flooring, trim updates, and multi-coat satin finish painting.',
    serviceId: 'full_renovation',
    deliverables: ['Itemized room takeoff', 'Waterproof substrate prep', 'Clean daily job site'],
  },
  {
    tag: 'Interior Living',
    title: 'Open-Concept Living & Drywall Restoration',
    scope:
      'Partition framing, smooth drywall hang & finish, continuous LVP plank flooring, baseboards, and interior door & window casing.',
    serviceId: 'flooring',
    deliverables: ['Laser-verified dimensions', 'Seamless transitions', 'Matched trim profiles'],
  },
  {
    tag: 'Exterior Envelope',
    title: 'Custom Deck, Siding & Roof Refresh',
    scope:
      'Pressure-treated or composite deck build, protective house wrap with new siding elevations, and weather-sealed shingle replacement.',
    serviceId: 'decks',
    deliverables: ['Weather-tight flashing', 'Code-compliant framing', 'Transparent milestone pricing'],
  },
] as const;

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
  const [activeNav, setActiveNav] = useState<'hero' | 'services' | 'projects' | 'about' | 'contact'>('hero');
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

  const scrollToSection = (
    id: string,
    navKey?: 'hero' | 'services' | 'projects' | 'about' | 'contact'
  ) => {
    setMobileMenuOpen(false);
    if (navKey) setActiveNav(navKey);
    if (id === 'hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const launchServiceInEstimator = (serviceId: string) => {
    setExternalCategoryTrigger(null);
    requestAnimationFrame(() => {
      setExternalCategoryTrigger(serviceId);
      scrollToSection('self-estimator', 'services');
    });
  };

  const handleSendEstimateToQuote = (payload: CustomerEstimateSummaryPayload) => {
    setAttachedEstimate(payload);
    setLeadService(payload.primaryServiceLabel);
    setLeadScope(payload.scopeSummaryText);
    scrollToSection('quote-request-section', 'contact');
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

  const headerLogoMode = publicProfile.headerLogoMode ?? 'wide_logo';
  const footerLogoMode = publicProfile.footerLogoMode ?? 'wide_logo';
  const heroBackdropMode = publicProfile.heroBackdropMode ?? 'photo';
  const heroFocusClass =
    publicProfile.heroFocusPosition === 'top'
      ? 'object-top'
      : publicProfile.heroFocusPosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';
  const resolvedEmblemUrl = resolveSafeBrandAssetUrl(
    publicProfile.squareEmblemUrl,
    DEFAULT_BRAND_EMBLEM
  );
  const resolvedWideLogoUrl = resolveSafeBrandAssetUrl(
    publicProfile.wideLogoUrl,
    DEFAULT_BRAND_LOGO
  );
  const resolvedHeroPhotoUrl = resolveSafeBrandAssetUrl(
    publicProfile.heroPhotoUrl,
    DEFAULT_BRAND_BACKGROUND
  );
  const resolvedHeroBannerUrl = DEFAULT_BRAND_HERO_HEADER;

  const navItems: {
    id: 'hero' | 'services' | 'projects' | 'about' | 'contact';
    target: string;
    label: string;
  }[] = [
    { id: 'hero', target: 'hero', label: 'Home' },
    { id: 'services', target: 'services', label: 'Services' },
    { id: 'projects', target: 'projects', label: 'Projects' },
    { id: 'about', target: 'about', label: 'About' },
    { id: 'contact', target: 'quote-request-section', label: 'Contact' },
  ];

  return (
    <div className="relative min-h-screen bg-[#071329] text-white font-body-thdr selection:bg-[#075BFF]/40 selection:text-white">
      {/* Fixed Illuminated Architectural House DR Hero Backdrop */}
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
                  'linear-gradient(180deg, rgba(7,19,41,0.52) 0%, rgba(11,31,69,0.58) 45%, rgba(7,19,41,0.88) 100%)',
              }}
            />
          </>
        ) : (
          <div
            className="absolute inset-0 thdr-blueprint-grid"
            style={{
              background: 'linear-gradient(135deg, #071329 0%, #0B1F45 55%, #071329 100%)',
            }}
          />
        )}
      </div>

      {/* Scrolling Page Layer */}
      <div className="relative z-10">
        {/* Deep Blueprint Navigation Header */}
        <header className="sticky top-0 z-40 bg-[#0B1F45]/92 backdrop-blur-md border-b border-[#244675] shadow-[0_6px_24px_rgba(3,10,24,0.45)]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 h-16 md:h-20 flex items-center justify-between gap-4 lg:gap-8">
            {/* Official House DR Logo */}
            <button
              type="button"
              onClick={() => scrollToSection('hero', 'hero')}
              className="inline-flex items-center gap-2.5 font-display-thdr text-base sm:text-lg font-extrabold tracking-tight text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {headerLogoMode === 'wide_logo' ? (
                <img
                  src={resolvedWideLogoUrl}
                  alt={publicProfile.companyName}
                  className="h-11 md:h-13 w-auto max-w-[215px] object-contain bg-transparent"
                />
              ) : headerLogoMode === 'emblem_and_text' ? (
                <>
                  <img
                    src={resolvedEmblemUrl}
                    alt={publicProfile.companyName}
                    className="h-9 w-9 md:h-10 md:w-10 object-contain bg-transparent shrink-0"
                  />
                  <span className="truncate">{publicProfile.companyName.toUpperCase()}</span>
                </>
              ) : (
                <span>{publicProfile.companyName.toUpperCase()}</span>
              )}
            </button>

            {/* Primary Navigation Links */}
            <nav
              aria-label="Website Navigation"
              className="hidden lg:flex items-center gap-7 text-xs font-display-thdr font-bold tracking-[0.11em] uppercase"
            >
              {navItems.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.target, item.id)}
                    className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive ? 'text-white' : 'text-[#EAF2FF]/80 hover:text-[#16A8FF]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 right-0 -bottom-0.5 h-[2.5px] rounded-full bg-[#FF8A24] shadow-[0_0_8px_rgba(255,138,36,0.75)]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Primary CTA & Mobile Trigger */}
            <div className="flex items-center gap-2.5 shrink-0">
              <PWAInstallButton variant="glass" />
              <button
                type="button"
                onClick={() => scrollToSection('self-estimator', 'contact')}
                className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-xs uppercase tracking-[0.1em] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarCheck className="h-4 w-4 shrink-0" />
                <span>Get an Estimate</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#244675] bg-[#142746]/85 text-white hover:border-[#16A8FF] cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 bg-[#071329]/98 backdrop-blur-md text-white flex flex-col lg:hidden">
            <div className="flex items-center justify-between h-16 px-5 border-b border-[#244675] bg-[#0B1F45]">
              <img
                src={resolvedWideLogoUrl}
                alt={publicProfile.companyName}
                className="h-9 w-auto max-w-[180px] object-contain bg-transparent"
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#244675] text-[#EAF2FF] hover:border-[#16A8FF] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col p-6 divide-y divide-[#244675]/70">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.target, item.id)}
                  className="py-4 text-left font-display-thdr text-2xl font-extrabold text-white hover:text-[#16A8FF] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <div className="pt-6">
                <button
                  type="button"
                  onClick={() => scrollToSection('self-estimator', 'contact')}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-sm uppercase tracking-wider cursor-pointer"
                >
                  <CalendarCheck className="h-4 w-4" />
                  <span>Get an Estimate</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Supplied Full-Bleed House DR Illuminated Architectural Hero Header */}
        <section
          id="hero"
          className="relative overflow-hidden border-b border-[#244675]/80 bg-[#071329]"
        >
          {/* Full-Width Unobstructed Hero Banner Artwork */}
          <div className="relative w-full overflow-hidden border-b border-[#244675]/70 bg-[#071329]">
            <div className="relative mx-auto max-w-[1440px]">
              <img
                src={resolvedHeroBannerUrl}
                alt={`${publicProfile.companyName} — ${publicProfile.tagline || 'The Right Prescription for Your Home.'}`}
                referrerPolicy="no-referrer"
                className={`block w-full h-auto max-h-[620px] object-cover ${heroFocusClass}`}
              />
              {/* Soft edge blends into Midnight Navy on ultra-wide viewports and bottom seam */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 sm:h-28"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(7,19,41,0) 0%, rgba(7,19,41,0.58) 65%, #071329 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden 2xl:block absolute inset-y-0 left-0 w-24"
                style={{
                  background: 'linear-gradient(90deg, #071329 0%, rgba(7,19,41,0) 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden 2xl:block absolute inset-y-0 right-0 w-24"
                style={{
                  background: 'linear-gradient(270deg, #071329 0%, rgba(7,19,41,0) 100%)',
                }}
              />
            </div>
          </div>

          {/* Tagline & Primary Action Band Anchored Cleanly Below Hero Artwork */}
          <div className="relative z-10 max-w-[1360px] mx-auto px-5 md:px-8 pt-6 pb-12 md:pt-8 md:pb-16">
            <div className="rounded-2xl border border-[#244675] bg-[#0B1F45]/90 backdrop-blur-md px-5 py-6 sm:px-8 sm:py-7 shadow-[0_14px_38px_rgba(3,10,24,0.55)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2 text-center lg:text-left">
                <p className="font-display-thdr text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[#8CCBFF]">
                  {publicProfile.serviceArea} · Design · Renovation · Home Improvement
                </p>
                <h1
                  className="font-display-thdr font-black uppercase leading-[1.02] tracking-tight text-white [text-wrap:balance]"
                  style={{ fontSize: 'clamp(1.65rem, 3.2vw, 2.75rem)' }}
                >
                  The Right Prescription{' '}
                  <span className="text-[#FF8A24] drop-shadow-[0_2px_14px_rgba(255,138,36,0.35)]">
                    For Your Home.
                  </span>
                </h1>
                <p className="text-sm sm:text-base text-[#EAF2FF]/85 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                  Interior renovations, kitchens &amp; bathrooms, and exterior upgrades backed by
                  transparent pricing, accurate takeoffs, and dependable craftsmanship.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollToSection('services', 'services')}
                  className="inline-flex min-h-[48px] items-center gap-2.5 px-6 py-3.5 rounded-xl thdr-btn-electric font-display-thdr font-extrabold text-xs sm:text-sm uppercase tracking-[0.12em] whitespace-nowrap cursor-pointer"
                >
                  <Wrench className="h-4 w-4 shrink-0" />
                  <span>Explore Services</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('self-estimator', 'contact')}
                  className="inline-flex min-h-[48px] items-center gap-2.5 px-6 py-3.5 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-xs sm:text-sm uppercase tracking-[0.12em] whitespace-nowrap cursor-pointer"
                >
                  <CalendarCheck className="h-4 w-4 shrink-0" />
                  <span>Get an Estimate</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>

            {/* 3 Signature Service Category Cards (Kitchens & Bathrooms, Interior Renovations, Exterior Improvements) */}
            <div id="services" className="scroll-mt-24 mt-12 md:mt-16">
              <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#16A8FF]">
                    Core Services
                  </p>
                  <h2 className="mt-1 font-display-thdr text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-white">
                    Interior, Kitchen &amp; Bath, and Exterior Craftsmanship
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#8CCBFF] font-semibold">
                  Select any category to launch a guided estimate below.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {FEATURED_SERVICE_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => launchServiceInEstimator(card.id)}
                      className="group text-left rounded-2xl p-6 thdr-surface-card thdr-surface-card-hover flex flex-col justify-between gap-5 cursor-pointer"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B1F45] border border-[#244675] text-[#FF8A24] group-hover:border-[#16A8FF] transition-colors">
                            <Icon className="h-6 w-6" />
                          </div>
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#244675] bg-[#071329]/70 text-[#FF8A24] group-hover:border-[#16A8FF] group-hover:bg-[#075BFF] group-hover:text-white transition-all">
                            <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>

                        <div>
                          <h3 className="font-display-thdr text-lg sm:text-xl font-extrabold uppercase tracking-wide text-white">
                            {card.title}
                          </h3>
                          <p className="mt-1 text-xs font-bold uppercase tracking-wider text-[#8CCBFF]">
                            {card.subtitle}
                          </p>
                        </div>

                        <p className="text-sm text-[#EAF2FF]/85 leading-relaxed">
                          {card.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#244675]/80 flex items-center justify-between text-xs font-bold text-[#16A8FF] group-hover:text-white transition-colors">
                        <span>{card.trades.join(' · ')}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Architectural Trade Marquee Strip */}
        <section
          aria-label="Featured Home Trades"
          className="bg-[#0B1F45]/90 backdrop-blur-sm border-b border-[#244675] py-4 overflow-hidden"
        >
          <div className="animate-thdr-marquee">
            {[...MARQUEE_TRADES, ...MARQUEE_TRADES].map((label, idx) => (
              <span
                key={`${label}-${idx}`}
                className={`font-display-thdr font-extrabold text-2xl sm:text-4xl uppercase tracking-tight mx-5 whitespace-nowrap ${
                  idx % 2 === 0 ? 'text-white' : 'text-[#8CCBFF]'
                }`}
              >
                {label}
                <span className="text-[#244675] ml-10">/</span>
              </span>
            ))}
          </div>
        </section>

        {/* Unified One-Card Customer Self-Service Estimator */}
        <section
          id="self-estimator"
          className="scroll-mt-20 py-16 md:py-24 bg-[#071329]/82 thdr-blueprint-grid border-b border-[#244675]"
        >
          <div className="max-w-[1160px] mx-auto px-5 md:px-8 space-y-8">
            <div className="space-y-2.5">
              <p className="font-display-thdr text-xs font-bold text-[#16A8FF] uppercase tracking-[0.2em]">
                Guided Homeowner Calculator
              </p>
              <h2
                className="font-display-thdr font-extrabold text-white uppercase leading-[0.98] tracking-tight [text-wrap:balance]"
                style={{ fontSize: 'clamp(1.9rem, 4vw, 3.25rem)' }}
              >
                What Will Your <span className="text-[#FF8A24]">Project Cost?</span>
              </h2>
              <p className="text-sm sm:text-base text-[#EAF2FF]/90 font-medium max-w-2xl">
                Select Interior or Exterior, choose your service category or Full Renovation /
                Remodel, enter room dimensions, and review your preliminary price range.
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

        {/* Projects Showcase Section */}
        <section
          id="projects"
          className="scroll-mt-20 py-16 md:py-24 bg-[#0B1F45]/76 border-b border-[#244675]"
        >
          <div className="max-w-[1360px] mx-auto px-5 md:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#16A8FF]">
                  Featured Scopes &amp; Projects
                </p>
                <h2
                  className="font-display-thdr font-extrabold text-white uppercase leading-tight tracking-tight"
                  style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3rem)' }}
                >
                  Built With <span className="text-[#8CCBFF]">Blueprint Precision.</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => scrollToSection('self-estimator', 'projects')}
                className="inline-flex items-center gap-2 self-start md:self-auto px-5 py-2.5 rounded-xl thdr-btn-electric font-display-thdr font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                <Ruler className="h-4 w-4" />
                <span>Price Your Own Scope</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PROJECT_SHOWCASE_SCOPES.map((proj) => (
                <div
                  key={proj.title}
                  className="rounded-2xl p-6 thdr-surface-card thdr-surface-card-hover flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#FF8A24]">
                      {proj.tag}
                    </div>
                    <h3 className="font-display-thdr text-lg font-extrabold text-white leading-snug">
                      {proj.title}
                    </h3>
                    <p className="text-sm text-[#EAF2FF]/85 leading-relaxed">{proj.scope}</p>
                    <ul className="pt-2 space-y-1.5 text-xs text-[#8CCBFF]">
                      {proj.deliverables.map((d) => (
                        <li key={d} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#26B765] shrink-0" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchServiceInEstimator(proj.serviceId)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#244675] bg-[#0B1F45] hover:border-[#16A8FF] hover:bg-[#075BFF] text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                  >
                    <span>Estimate Similar Project</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* About The House DR Section */}
        <section
          id="about"
          className="scroll-mt-20 py-16 md:py-24 bg-[#071329]/88 thdr-blueprint-grid border-b border-[#244675]"
        >
          <div className="max-w-[1360px] mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-5">
                <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#16A8FF]">
                  About {publicProfile.companyName}
                </p>
                <h2
                  className="font-display-thdr font-extrabold text-white uppercase leading-tight tracking-tight"
                  style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3rem)' }}
                >
                  The Right Prescription <span className="text-[#FF8A24]">From Takeoff to Finish.</span>
                </h2>
                <p className="text-sm sm:text-base text-[#EAF2FF]/88 leading-relaxed">
                  Home improvement should never feel like guesswork. We combine modern digital
                  estimating, verified local rate benchmarks, and skilled hands-on remodeling
                  across {publicProfile.serviceArea} so you know the scope, timeline, and
                  investment before construction starts.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToSection('quote-request-section', 'contact')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    <span>Schedule a Walkthrough</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('services', 'services')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl thdr-btn-electric font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    <span>View Core Trades</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    icon: Ruler,
                    title: 'Measured Digital Takeoffs',
                    desc: 'Accurate floor, wall, ceiling, and exterior area calculations tied directly to our itemized Price Book.',
                  },
                  {
                    icon: ClipboardCheck,
                    title: 'Written Digital Proposals',
                    desc: 'Clear room-by-room scope breakdowns, deposit milestones, and written terms you can review online.',
                  },
                  {
                    icon: Home,
                    title: 'Interior & Exterior Under One Roof',
                    desc: 'Seamless coordination across drywall, painting, flooring, tile, kitchens, baths, decks, siding, and roofing.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Respectful Job-Site Care',
                    desc: 'Floor protection, dust containment, clear daily communication, and thorough final walkthroughs.',
                  },
                ].map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div key={pillar.title} className="rounded-2xl p-5 thdr-surface-card space-y-2.5">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1F45] border border-[#244675] text-[#16A8FF]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="font-display-thdr text-sm font-extrabold text-white uppercase tracking-wide">
                        {pillar.title}
                      </h3>
                      <p className="text-xs text-[#EAF2FF]/82 leading-relaxed">{pillar.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Contact & Validated Quote Request Form */}
        <section
          id="quote-request-section"
          className="scroll-mt-20 py-16 md:py-24 bg-[#0B1F45]/72 border-b border-[#244675]"
        >
          <div className="max-w-[1360px] mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#16A8FF]">
                    Contact &amp; Walkthrough
                  </p>
                  <h2
                    className="font-display-thdr font-extrabold text-white uppercase leading-[0.98] tracking-tight [text-wrap:balance]"
                    style={{ fontSize: 'clamp(1.9rem, 3.8vw, 3.1rem)' }}
                  >
                    Request an On-Site <span className="text-[#FF8A24]">Estimate.</span>
                  </h2>
                  <p className="text-sm sm:text-base text-[#EAF2FF]/88 leading-relaxed">
                    Send your project details directly into our estimating queue so we can schedule
                    a walk-through and deliver an itemized digital proposal.
                  </p>
                </div>

                <div className="thdr-surface-card rounded-2xl p-5 space-y-3 text-sm">
                  <div className="flex items-center gap-3 text-white font-medium">
                    <MapPin className="h-4 w-4 text-[#16A8FF] shrink-0" />
                    <span>Serving {publicProfile.serviceArea}</span>
                  </div>
                  <div className="flex items-center gap-3 text-white font-medium">
                    <Phone className="h-4 w-4 text-[#16A8FF] shrink-0" />
                    <span className="font-mono font-semibold">{publicProfile.phoneDisplay}</span>
                  </div>
                  <div className="flex items-center gap-3 text-white font-medium">
                    <Mail className="h-4 w-4 text-[#16A8FF] shrink-0" />
                    <span>{publicProfile.emailDisplay}</span>
                  </div>
                </div>

                {/* What Happens Next — Customer Process Card */}
                <div className="thdr-surface-card rounded-2xl p-6 space-y-3">
                  <div className="flex items-center gap-2 font-display-thdr text-xs font-bold uppercase tracking-wider text-white">
                    <Hammer className="h-4 w-4 text-[#FF8A24]" />
                    <span>What Happens After You Submit</span>
                  </div>
                  <ol className="space-y-2 text-xs text-[#EAF2FF]/88 leading-relaxed list-decimal list-inside">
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
                  <div className="rounded-3xl bg-[#142746]/95 border-2 border-[#26B765] p-8 space-y-4 text-white shadow-xl">
                    <div className="flex items-center gap-3 text-[#26B765]">
                      <CheckCircle2 className="h-7 w-7 shrink-0" />
                      <h3 className="font-display-thdr text-xl font-bold text-white">
                        Formal quote request received
                      </h3>
                    </div>
                    <p className="text-sm text-[#EAF2FF]/90 leading-relaxed">
                      Thank you for contacting {publicProfile.companyName}. Your preliminary
                      estimate and project details have been logged under reference{' '}
                      <span className="font-mono font-bold text-[#26B765]">{submittedRefId}</span>{' '}
                      for contractor review. We will reach out shortly to confirm your walkthrough.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setSubmittedRefId(null)}
                        className="px-5 py-2.5 rounded-xl thdr-btn-electric text-xs font-bold uppercase tracking-wider cursor-pointer"
                      >
                        Submit Another Request
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => void handleSubmitQuote(e)}
                    className="thdr-surface-card rounded-3xl p-6 sm:p-8 space-y-5"
                  >
                    {attachedEstimate && (
                      <div className="bg-[#0B1F45] border border-[#16A8FF] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
                        <span className="text-white font-semibold">
                          Self-Service Estimate: {attachedEstimate.compactBadgeText} ·{' '}
                          <span className="font-mono font-bold text-[#FF8A24] tabular-nums">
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
                          className="text-[#8CCBFF] font-bold hover:text-white shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}

                    {formError && (
                      <div className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444] px-4 py-3 text-xs font-semibold text-red-100">
                        {formError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={leadName}
                          onChange={(e) => setLeadName(e.target.value)}
                          placeholder="Jordan Rivera"
                          className="w-full min-h-[44px] rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/25"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={leadPhone}
                          onChange={(e) => setLeadPhone(e.target.value)}
                          placeholder="(315) 555-0142"
                          className="w-full min-h-[44px] rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/25"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={leadEmail}
                          onChange={(e) => setLeadEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full min-h-[44px] rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/25"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                          Property Address / Town
                        </label>
                        <input
                          type="text"
                          value={leadAddress}
                          onChange={(e) => setLeadAddress(e.target.value)}
                          placeholder="Syracuse, NY 13204"
                          className="w-full min-h-[44px] rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/25"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                          Primary Service Needed
                        </label>
                        <select
                          value={leadService}
                          onChange={(e) => setLeadService(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-[#16A8FF]"
                        >
                          <optgroup label="Interior">
                            {INTERIOR_TRADE_LINKS.map((s) => (
                              <option key={s.id} value={s.label} className="bg-[#071329] text-white">
                                {s.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Exterior">
                            {EXTERIOR_TRADE_LINKS.map((s) => (
                              <option key={s.id} value={s.label} className="bg-[#071329] text-white">
                                {s.label}
                              </option>
                            ))}
                          </optgroup>
                          <option value="Other / Full Remodel" className="bg-[#071329] text-white">
                            Other / Full Remodel
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                          Target Timeline
                        </label>
                        <select
                          value={leadTimeline}
                          onChange={(e) => setLeadTimeline(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                        >
                          {TIMELINE_OPTIONS.map((t) => (
                            <option key={t} value={t} className="bg-[#071329] text-white">
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                        Project Scope &amp; Notes *
                      </label>
                      <textarea
                        rows={5}
                        required
                        value={leadScope}
                        onChange={(e) => setLeadScope(e.target.value)}
                        placeholder="Tell us which rooms or exterior areas you'd like worked on, approximate dimensions, and any project goals or questions..."
                        className="w-full rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/25"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingLead}
                      className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl thdr-btn-orange disabled:opacity-60 font-display-thdr font-extrabold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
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

        {/* Full-Width Electric Navy CTA Banner */}
        <section className="relative bg-[#071329]/92 thdr-blueprint-grid py-16 md:py-24 text-center overflow-hidden border-b border-[#244675]">
          <div className="max-w-[1040px] mx-auto px-5 md:px-8 space-y-5">
            <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.22em] text-[#8CCBFF]">
              The House DR Home Improvement
            </p>
            <h2
              className="font-display-thdr font-black text-white uppercase leading-[0.95] tracking-tight [text-wrap:balance]"
              style={{ fontSize: 'clamp(2.1rem, 5vw, 4.25rem)' }}
            >
              Ready to Upgrade <span className="text-[#FF8A24]">Your Home?</span>
            </h2>
            <p className="text-base md:text-lg text-[#EAF2FF]/85 max-w-xl mx-auto leading-relaxed">
              The Right Prescription for Your Home. Calculate a preliminary range in minutes or
              book a walkthrough with our team.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3.5">
              <button
                type="button"
                onClick={() => scrollToSection('self-estimator', 'services')}
                className="inline-flex min-h-[48px] items-center gap-2 px-7 py-3.5 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
              >
                <span>Get an Estimate</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('services', 'services')}
                className="inline-flex min-h-[48px] items-center gap-2 px-7 py-3.5 rounded-xl thdr-btn-electric font-display-thdr font-extrabold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
              >
                <span>Explore Services</span>
              </button>
            </div>
          </div>
        </section>

        {/* Deep Blueprint Footer */}
        <footer className="bg-[#0B1F45] text-white pt-16 pb-10">
          <div className="max-w-[1360px] mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#244675]">
              <div className="md:col-span-5 space-y-3">
                <button
                  type="button"
                  onClick={() => scrollToSection('hero', 'hero')}
                  className="inline-flex items-center gap-3 font-display-thdr font-extrabold text-2xl text-white hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {footerLogoMode === 'wide_logo' ? (
                    <img
                      src={resolvedWideLogoUrl}
                      alt={publicProfile.companyName}
                      className="h-16 w-auto max-w-[260px] object-contain bg-transparent"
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
                <p className="text-sm font-semibold text-[#8CCBFF]">
                  The Right Prescription for Your Home.
                </p>
                <p className="text-xs text-[#EAF2FF]/70 max-w-xs">
                  Interior renovations, kitchens &amp; bathrooms, and exterior craftsmanship across{' '}
                  {publicProfile.serviceArea}.
                </p>
              </div>

              <div className="md:col-span-2 space-y-3">
                <h4 className="font-display-thdr text-xs font-bold text-[#16A8FF] uppercase tracking-[0.15em]">
                  Interior
                </h4>
                <ul className="space-y-2 text-sm text-[#EAF2FF]/80">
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
                <h4 className="font-display-thdr text-xs font-bold text-[#16A8FF] uppercase tracking-[0.15em]">
                  Exterior
                </h4>
                <ul className="space-y-2 text-sm text-[#EAF2FF]/80">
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
                <h4 className="font-display-thdr text-xs font-bold text-[#16A8FF] uppercase tracking-[0.15em]">
                  Navigation &amp; Tools
                </h4>
                <ul className="space-y-2 text-sm text-[#EAF2FF]/80">
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('services', 'services')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Services
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('self-estimator', 'services')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Self-Service Estimator
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('projects', 'projects')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Projects
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('quote-request-section', 'contact')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Contact / Request Quote
                    </button>
                  </li>
                  {isContractorAdmin && (
                    <li>
                      <button
                        type="button"
                        onClick={openAdminSuite}
                        className="text-[#8CCBFF] hover:text-white font-semibold transition-colors cursor-pointer"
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
                        THDR EZ Estimator (Field App)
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

            <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
              <p>
                © {new Date().getFullYear()} {publicProfile.companyName}. All rights reserved.
              </p>
              <div className="flex flex-wrap items-center gap-4 text-[#8CCBFF]/80">
                <button
                  type="button"
                  onClick={() => setMode('privacy_policy')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
                {!user ? (
                  <>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void signIn()}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      {authBusy ? 'Signing in...' : 'Staff Sign-In'}
                    </button>
                    <button
                      type="button"
                      onClick={openAdminSuite}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Admin Login
                    </button>
                    <button
                      type="button"
                      onClick={openFieldApp}
                      className="hover:text-white transition-colors cursor-pointer"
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
                        className="text-[#FF8A24] hover:text-white font-semibold transition-colors cursor-pointer"
                      >
                        Platform Owner
                      </button>
                    )}
                    {isContractorAdmin && (
                      <button
                        type="button"
                        onClick={openAdminSuite}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        Contractor Admin
                      </button>
                    )}
                    {(isVerifiedContractor || isFieldUser) && (
                      <button
                        type="button"
                        onClick={openFieldApp}
                        className="hover:text-white transition-colors cursor-pointer"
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
