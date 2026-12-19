import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignJustify,
  ArrowRight,
  Calculator,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Columns3,
  FolderOpen,
  Grid2x2,
  Hammer,
  Home,
  Images,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  Menu,
  Paintbrush,
  Phone,
  Ruler,
  ShieldCheck,
  Trees,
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
import { useBackHandler } from '../hooks/useBackNavigation';
import { EstimatorEngine } from '../domain/estimatorEngine';
import { GalleryPhotoSide } from '../types/cloudModels';
import {
  DIVISION_COVERS,
  buildServiceFolders,
} from '../domain/serviceGalleryCatalog';
import {
  CustomerEstimateSummaryPayload,
  CustomerRegisteredContact,
  CustomerSelfEstimatorCard,
  EstimatorStep1Trigger,
} from './CustomerSelfEstimatorCard';
import {
  ContactUsHeroBanner,
  DivisionServicesPage,
  PhotoGalleryDirectoryPage,
  ServiceFolderDetailPage,
  getPhotosForFolder,
} from './WebsiteServiceGalleryViews';
import { PWAInstallButton } from '../components/PWAInstallButton';
import {
  resolveBackdropSrc,
  resolveBrandLogoSrc,
  resolveHeaderEmblemSrc,
} from '../components/CommonComponents';
import {
  BrandLogoChoice,
  ColorHexCodec,
  HeaderEmblemChoice,
  HeroBackdropChoice,
} from '../types/models';

const MARQUEE_TRADES = [
  'KITCHENS & BATHROOMS',
  'DRYWALL',
  'PAINTING',
  'FLOORING',
  'TILE',
  'BASEMENTS & ATTICS',
  'WINDOWS & DOORS',
  'DECKS & PORCHES',
  'FENCING',
  'SIDING',
  'ROOFING',
];

const HERO_CAPABILITIES = [
  'DESIGN — RENOVATION',
  'PAINTING — COMPLETE REMODELS',
  'BATHROOMS & KITCHENS',
  'ATTICS & BASEMENTS',
  'DECKS & FENCING',
  'TILE, DRYWALL & MORE',
];

const QUICK_TRADE_TILES: {
  label: string;
  folderId: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { label: 'Demolition', folderId: 'demolition', icon: Hammer },
  { label: 'Drywall', folderId: 'drywall', icon: Layers },
  { label: 'Painting', folderId: 'painting', icon: Paintbrush },
  { label: 'Flooring', folderId: 'flooring', icon: Grid2x2 },
  { label: 'Tile', folderId: 'tile', icon: LayoutGrid },
  { label: 'Fencing', folderId: 'fencing', icon: Columns3 },
  { label: 'Roofing', folderId: 'roofing', icon: Home },
  { label: 'Siding', folderId: 'siding', icon: AlignJustify },
];

const TIMELINE_OPTIONS = [
  'As soon as possible',
  'Within 1–2 months',
  '3–6 months out',
  'Planning / budgeting stage',
];

type WebsiteView =
  | { page: 'home' }
  | { page: 'division'; side: GalleryPhotoSide }
  | { page: 'folder'; folderId: string }
  | { page: 'gallery' }
  | { page: 'contact' };

type TopNavId = 'home' | 'services' | 'estimator' | 'gallery' | 'contact';

export const PublicWebsiteView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    publicProfile,
    galleryPhotos,
    setMode,
    setAdminSection,
    setOwnerSection,
    user,
    signIn,
    authBusy,
    isPlatformOwner,
    isContractorAdmin,
    isFieldUser,
    isVerifiedContractor,
    submitPublicQuoteRequest,
  } = useCloudPlatform();
  const { priceBook, settings, liveSettings, palette } = useEstimator();

  const serviceFolders = useMemo(() => buildServiceFolders(priceBook), [priceBook]);
  const interiorFolders = useMemo(
    () => serviceFolders.filter((f) => f.side === 'interior'),
    [serviceFolders]
  );
  const exteriorFolders = useMemo(
    () => serviceFolders.filter((f) => f.side === 'exterior'),
    [serviceFolders]
  );

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [view, setView] = useState<WebsiteView>({ page: 'home' });
  const [activeNav, setActiveNav] = useState<TopNavId>('home');
  const [externalCategoryTrigger, setExternalCategoryTrigger] = useState<string | null>(null);
  const [attachedEstimate, setAttachedEstimate] =
    useState<CustomerEstimateSummaryPayload | null>(null);

  // Unified Estimator Step 1 Trigger (AI Guide | Manual | Quick Ballpark — no separate duplicate modal)
  const [estimatorStep1Trigger, setEstimatorStep1Trigger] =
    useState<EstimatorStep1Trigger | null>(null);

  // Quote Request Form State
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadAddress, setLeadAddress] = useState('');
  const [leadService, setLeadService] = useState<string>('Kitchens');
  const [leadTimeline, setLeadTimeline] = useState<string>(TIMELINE_OPTIONS[1]);
  const [leadScope, setLeadScope] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);

  const interiorPhotoCount = useMemo(
    () =>
      interiorFolders.reduce(
        (sum, folder) => sum + getPhotosForFolder(folder, galleryPhotos).length,
        0
      ),
    [interiorFolders, galleryPhotos]
  );

  const exteriorPhotoCount = useMemo(
    () =>
      exteriorFolders.reduce(
        (sum, folder) => sum + getPhotosForFolder(folder, galleryPhotos).length,
        0
      ),
    [exteriorFolders, galleryPhotos]
  );

  const scrollToTop = (behavior: ScrollBehavior = 'auto') => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior });
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  };

  // Keep locked top navigation active indicator synced while scrolling sections on Home
  useEffect(() => {
    if (view.page !== 'home') return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const sectionOrder: { id: string; nav: TopNavId }[] = [
      { id: 'quote-request-section', nav: 'contact' },
      { id: 'projects', nav: 'gallery' },
      { id: 'self-estimator', nav: 'estimator' },
      { id: 'services', nav: 'services' },
    ];

    const onScroll = () => {
      const containerTop = container.getBoundingClientRect().top;
      for (const sec of sectionOrder) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const offsetFromTop = el.getBoundingClientRect().top - containerTop;
        if (offsetFromTop <= 140) {
          setActiveNav(sec.nav);
          return;
        }
      }
      setActiveNav('home');
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, [view.page]);

  const navigateHomeAndScroll = (sectionId?: string, navId: TopNavId = 'home') => {
    setMobileMenuOpen(false);
    setActiveNav(navId);
    const alreadyHome = view.page === 'home';
    setView({ page: 'home' });
    if (!sectionId || sectionId === 'hero') {
      scrollToTop(alreadyHome ? 'smooth' : 'auto');
      return;
    }
    const doScroll = () => {
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    if (alreadyHome) {
      doScroll();
    } else {
      requestAnimationFrame(() => setTimeout(doScroll, 60));
    }
  };

  const openDivisionPage = (side: GalleryPhotoSide) => {
    setMobileMenuOpen(false);
    setActiveNav('services');
    setView({ page: 'division', side });
    scrollToTop('auto');
  };

  const openFolderPage = (folderId: string) => {
    setMobileMenuOpen(false);
    setActiveNav(view.page === 'gallery' ? 'gallery' : 'services');
    setView({ page: 'folder', folderId });
    scrollToTop('auto');
  };

  const openGalleryDirectory = () => {
    setMobileMenuOpen(false);
    setActiveNav('gallery');
    setView({ page: 'gallery' });
    scrollToTop('auto');
  };

  const openContactPage = (preselectedService?: string) => {
    setMobileMenuOpen(false);
    if (preselectedService) {
      setLeadService(preselectedService);
    }
    setActiveNav('contact');
    setView({ page: 'contact' });
    scrollToTop('auto');
  };

  // Intercept phone Back button for mobile menu drawer and website sub-pages
  useBackHandler(mobileMenuOpen, () => setMobileMenuOpen(false), 80);
  useBackHandler(
    view.page !== 'home',
    () => {
      if (view.page === 'folder') {
        const folder = serviceFolders.find((f) => f.folderId === view.folderId);
        if (activeNav === 'gallery') {
          openGalleryDirectory();
        } else if (folder) {
          openDivisionPage(folder.side);
        } else {
          navigateHomeAndScroll('services', 'services');
        }
        return true;
      }
      navigateHomeAndScroll(view.page === 'division' ? 'services' : 'hero', 'home');
      return true;
    },
    60
  );

  const openQuickCalculator = (folderId?: string | null) => {
    setMobileMenuOpen(false);
    setEstimatorStep1Trigger({ tab: 'quick', folderId: folderId ?? null, nonce: Date.now() });
    navigateHomeAndScroll('self-estimator', 'estimator');
  };

  const openAiEstimator = () => {
    setMobileMenuOpen(false);
    setEstimatorStep1Trigger({ tab: 'ai', folderId: null, nonce: Date.now() });
    navigateHomeAndScroll('self-estimator', 'estimator');
  };

  const launchServiceInFullEstimator = (estimatorCategoryId: string) => {
    setExternalCategoryTrigger(null);
    navigateHomeAndScroll('self-estimator', 'estimator');
    requestAnimationFrame(() => {
      setTimeout(() => {
        setExternalCategoryTrigger(estimatorCategoryId);
      }, 80);
    });
  };

  const handleSendEstimateToQuote = (payload: CustomerEstimateSummaryPayload) => {
    setAttachedEstimate(payload);
    setLeadService(payload.primaryServiceLabel);
    setLeadScope(payload.scopeSummaryText);
    openContactPage(payload.primaryServiceLabel);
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
  const themeEmblemSrc = resolveHeaderEmblemSrc(liveSettings);
  const themeWideLogoSrc = resolveBrandLogoSrc(liveSettings);
  const themeBackdropSrc = resolveBackdropSrc(liveSettings);
  const resolvedEmblemUrl =
    liveSettings.headerEmblemChoice !== HeaderEmblemChoice.DEFAULT_EMBLEM && themeEmblemSrc
      ? themeEmblemSrc
      : resolveSafeBrandAssetUrl(publicProfile.squareEmblemUrl, DEFAULT_BRAND_EMBLEM);
  const resolvedWideLogoUrl =
    liveSettings.brandLogoChoice !== BrandLogoChoice.DEFAULT_LOCKUP && themeWideLogoSrc
      ? themeWideLogoSrc
      : resolveSafeBrandAssetUrl(publicProfile.wideLogoUrl, DEFAULT_BRAND_LOGO);
  const useThemeGradientOnly =
    heroBackdropMode !== 'photo' ||
    !liveSettings.showBlueprintBackdrop ||
    liveSettings.heroBackdropChoice === HeroBackdropChoice.GRADIENT_ONLY;
  const resolvedHeroPhotoUrl =
    liveSettings.heroBackdropChoice !== HeroBackdropChoice.DEFAULT_BLUEPRINT && themeBackdropSrc
      ? themeBackdropSrc
      : resolveSafeBrandAssetUrl(publicProfile.heroPhotoUrl, DEFAULT_BRAND_BACKGROUND);
  const resolvedHeroBannerUrl = DEFAULT_BRAND_HERO_HEADER;

  const activeFolder =
    view.page === 'folder'
      ? serviceFolders.find((f) => f.folderId === view.folderId) || serviceFolders[0]
      : null;

  const topNavItems: { id: TopNavId; label: string; action: () => void }[] = [
    { id: 'home', label: 'Home', action: () => navigateHomeAndScroll('hero', 'home') },
    {
      id: 'services',
      label: 'Services',
      action: () => navigateHomeAndScroll('services', 'services'),
    },
    {
      id: 'estimator',
      label: 'Estimator',
      action: () => navigateHomeAndScroll('self-estimator', 'estimator'),
    },
    { id: 'gallery', label: 'Photo Gallery', action: openGalleryDirectory },
    { id: 'contact', label: 'Contact Us', action: () => openContactPage() },
  ];

  // Reusable Contact & Quote Form Block (rendered on both Home and dedicated Contact Us page)
  const renderQuoteFormSection = (standalone: boolean) => (
    <section
      id="quote-request-section"
      className={`scroll-mt-4 ${
        standalone ? 'py-8 md:py-12' : 'py-16 md:py-24 bg-[#08172E]/55 border-b border-[#2A4E7D]'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
                Contact &amp; Walkthrough
              </p>
              <h2
                className="font-display-thdr font-bold text-white uppercase leading-[1.02] tracking-tight [text-wrap:balance]"
                style={{ fontSize: 'clamp(1.75rem, 3.3vw, 2.75rem)' }}
              >
                Request an On-Site <span className="text-[#4DA3FF]">Estimate.</span>
              </h2>
              <p className="text-sm sm:text-base text-[#E6E6E6]/90 leading-relaxed">
                Send your project details directly into our estimating queue so we can schedule a
                walkthrough and deliver an itemized digital proposal.
              </p>
            </div>

            {!standalone && (
              <div className="thdr-surface-card p-5 space-y-3 text-sm">
                <div className="flex items-center gap-3 text-white font-medium">
                  <MapPin className="h-4 w-4 text-[#0078FF] shrink-0" />
                  <span>Serving {publicProfile.serviceArea}</span>
                </div>
                <div className="flex items-center gap-3 text-white font-medium">
                  <Phone className="h-4 w-4 text-[#0078FF] shrink-0" />
                  <span className="font-mono-num font-semibold">{publicProfile.phoneDisplay}</span>
                </div>
                <div className="flex items-center gap-3 text-white font-medium">
                  <Mail className="h-4 w-4 text-[#0078FF] shrink-0" />
                  <span>{publicProfile.emailDisplay}</span>
                </div>
              </div>
            )}

            <div className="thdr-surface-card p-6 space-y-3">
              <div className="flex items-center gap-2 font-ui-thdr text-xs font-semibold uppercase tracking-wider text-white">
                <Hammer className="h-4 w-4 text-[#4DA3FF]" />
                <span>What Happens After You Submit</span>
              </div>
              <ol className="space-y-2 text-xs sm:text-sm text-[#E6E6E6]/90 leading-relaxed list-decimal list-inside">
                <li>
                  Our contractor reviews your preliminary estimate, dimensions, and project notes.
                </li>
                <li>
                  We schedule a brief on-site walkthrough to verify exact measurements and site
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
              <div className="rounded-[10px] bg-[#10284B]/88 backdrop-blur-md border-2 border-[#0078FF] p-8 space-y-4 text-white shadow-[0_0_28px_rgba(0,120,255,0.28)]">
                <div className="flex items-center gap-3 text-[#4DA3FF]">
                  <CheckCircle2 className="h-7 w-7 shrink-0" />
                  <h3 className="font-display-thdr text-xl font-bold text-white">
                    Formal Quote Request Received
                  </h3>
                </div>
                <p className="text-sm text-[#E6E6E6] leading-relaxed">
                  Thank you for contacting {publicProfile.companyName}. Your preliminary estimate
                  and project details have been logged under reference{' '}
                  <span className="font-mono-num font-bold text-[#4DA3FF]">{submittedRefId}</span>{' '}
                  for contractor review. We will reach out shortly to confirm your walkthrough.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSubmittedRefId(null)}
                    className="px-5 py-2.5 rounded-[8px] thdr-btn-electric text-xs font-semibold uppercase tracking-wider cursor-pointer"
                  >
                    Submit Another Request
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleSubmitQuote(e)}
                className="thdr-surface-card p-6 sm:p-8 space-y-5"
              >
                {attachedEstimate && (
                  <div className="bg-[#08172E]/82 backdrop-blur-xs border border-[#0078FF] rounded-[8px] px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <span className="text-white font-semibold">
                      Attached Estimate: {attachedEstimate.compactBadgeText} ·{' '}
                      <span className="font-mono-num font-bold text-[#4DA3FF] tabular-nums">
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
                      className="text-[#E6E6E6] font-semibold hover:text-white shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {formError && (
                  <div className="rounded-[8px] bg-[#E6E6E6]/12 border border-[#E6E6E6]/50 px-4 py-3 text-xs font-semibold text-white">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-ui-thdr font-semibold text-[#E6E6E6] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      placeholder="Jordan Rivera"
                      className="w-full min-h-[44px] rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/88 px-3.5 py-2.5 text-sm text-white placeholder:text-[#B3C2D6]/60 focus:outline-none focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-ui-thdr font-semibold text-[#E6E6E6] mb-1.5">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={leadPhone}
                      onChange={(e) => setLeadPhone(e.target.value)}
                      placeholder="(315) 555-0142"
                      className="w-full min-h-[44px] rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/88 px-3.5 py-2.5 text-sm text-white placeholder:text-[#B3C2D6]/60 focus:outline-none focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-ui-thdr font-semibold text-[#E6E6E6] mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={leadEmail}
                      onChange={(e) => setLeadEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/88 px-3.5 py-2.5 text-sm text-white placeholder:text-[#B3C2D6]/60 focus:outline-none focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-ui-thdr font-semibold text-[#E6E6E6] mb-1.5">
                      Property Address / Town
                    </label>
                    <input
                      type="text"
                      value={leadAddress}
                      onChange={(e) => setLeadAddress(e.target.value)}
                      placeholder="Syracuse, NY 13204"
                      className="w-full min-h-[44px] rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/88 px-3.5 py-2.5 text-sm text-white placeholder:text-[#B3C2D6]/60 focus:outline-none focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-ui-thdr font-semibold text-[#E6E6E6] mb-1.5">
                      Primary Service Needed
                    </label>
                    <select
                      value={leadService}
                      onChange={(e) => setLeadService(e.target.value)}
                      className="w-full min-h-[44px] rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/88 px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-[#0078FF]"
                    >
                      <optgroup label="Interior Renovations">
                        {interiorFolders.map((f) => (
                          <option
                            key={f.folderId}
                            value={f.title}
                            className="bg-[#0B1F3B] text-white"
                          >
                            {f.title}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Exterior Improvements">
                        {exteriorFolders.map((f) => (
                          <option
                            key={f.folderId}
                            value={f.title}
                            className="bg-[#0B1F3B] text-white"
                          >
                            {f.title}
                          </option>
                        ))}
                      </optgroup>
                      <option value="Interior Renovation" className="bg-[#0B1F3B] text-white">
                        Full Interior Renovation
                      </option>
                      <option value="Exterior Improvement" className="bg-[#0B1F3B] text-white">
                        Full Exterior Improvement
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-ui-thdr font-semibold text-[#E6E6E6] mb-1.5">
                      Target Timeline
                    </label>
                    <select
                      value={leadTimeline}
                      onChange={(e) => setLeadTimeline(e.target.value)}
                      className="w-full min-h-[44px] rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/88 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0078FF]"
                    >
                      {TIMELINE_OPTIONS.map((t) => (
                        <option key={t} value={t} className="bg-[#0B1F3B] text-white">
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-ui-thdr font-semibold text-[#E6E6E6] mb-1.5">
                    Project Scope &amp; Notes *
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={leadScope}
                    onChange={(e) => setLeadScope(e.target.value)}
                    placeholder="Tell us which rooms or exterior areas you'd like worked on, approximate dimensions, and any project goals or questions..."
                    className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/88 px-3.5 py-2.5 text-sm text-white placeholder:text-[#B3C2D6]/60 focus:outline-none focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingLead}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[8px] thdr-btn-electric disabled:opacity-60 font-ui-thdr font-bold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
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
  );

  return (
    <div
      className={`relative ${
        embedded
          ? 'h-full rounded-2xl overflow-hidden shadow-2xl flex flex-col'
          : 'h-dvh overflow-hidden flex flex-col'
      } font-body-thdr selection:bg-[#0078FF]/40 selection:text-white transition-colors duration-200`}
      style={{
        backgroundColor: palette.bg,
        color: palette.textPrimary,
        border: embedded ? `1px solid ${ColorHexCodec.hexWithAlpha(palette.outline, 0.55)}` : undefined,
      }}
    >
      {/* Illuminated Architectural Wallpaper Backdrop (Responds Live to Active Theme) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none ${embedded ? 'absolute' : 'fixed'} inset-0 z-0 overflow-hidden`}
      >
        {!useThemeGradientOnly ? (
          <>
            <img
              src={resolvedHeroPhotoUrl}
              alt=""
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${heroFocusClass}`}
            />
            <div
              className="absolute inset-0 thdr-blueprint-grid"
              style={{
                background: palette.backdropGradientCss,
              }}
            />
          </>
        ) : (
          <div
            className="absolute inset-0 thdr-blueprint-grid"
            style={{
              background: palette.backdropGradientCss,
            }}
          />
        )}
      </div>

      {/* Locked Deep Blueprint Navigation Header (permanently pinned above scrolling page) */}
      <header
        className="relative z-40 shrink-0 backdrop-blur-md shadow-[0_6px_26px_rgba(4,12,26,0.52)] text-white"
        style={{
          background: palette.headerGradientCss,
          borderBottom: `1.5px solid ${ColorHexCodec.hexWithAlpha(palette.primary, 0.60)}`,
        }}
      >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 h-16 md:h-20 flex items-center justify-between gap-3 lg:gap-8">
            {/* Official House DR Logo */}
            <button
              type="button"
              onClick={() => navigateHomeAndScroll('hero', 'home')}
              className="inline-flex items-center gap-2.5 font-display-thdr text-base sm:text-lg font-bold tracking-wider text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {headerLogoMode === 'wide_logo' ? (
                <img
                  src={resolvedWideLogoUrl}
                  alt={publicProfile.companyName}
                  className="h-9 sm:h-11 md:h-12 w-auto max-w-[140px] sm:max-w-[200px] object-contain bg-transparent"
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
              className="hidden lg:flex items-center gap-7 text-xs font-ui-thdr font-semibold tracking-[0.12em] uppercase"
            >
              {topNavItems.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive ? 'text-white' : 'text-[#E6E6E6]/80 hover:text-[#4DA3FF]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 right-0 -bottom-0.5 h-[2.5px] rounded-[2px]"
                        style={{
                          backgroundColor: palette.primary,
                          boxShadow: `0 0 10px ${ColorHexCodec.hexWithAlpha(palette.primary, 0.85)}`,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Primary CTAs & Mobile Menu Trigger */}
            <div className="flex items-center gap-2 shrink-0">
              {isPlatformOwner && !embedded && (
                <button
                  type="button"
                  onClick={() => {
                    setOwnerSection('overview');
                    setMode('platform_owner');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-[8px] border border-[#0078FF]/60 bg-[#0078FF]/18 hover:bg-[#0078FF]/32 text-white font-ui-thdr font-semibold text-xs uppercase tracking-[0.08em] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  title="Return to Owner Opening Dashboard"
                >
                  <span>Owner Hub</span>
                </button>
              )}
              <PWAInstallButton variant="glass" />
              <button
                type="button"
                onClick={() => openQuickCalculator()}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] thdr-btn-steel text-xs uppercase tracking-[0.08em] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calculator className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                <span>Quick Calc</span>
              </button>
              <button
                type="button"
                onClick={openAiEstimator}
                className="hidden sm:inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-xs uppercase tracking-[0.1em] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarCheck className="h-4 w-4 shrink-0" />
                <span>Get an Estimate</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#2A4E7D] bg-[#10284B]/85 text-white hover:border-[#0078FF] cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Mobile Quick Tab Strip */}
          <div className="lg:hidden border-t border-[#2A4E7D]/80 bg-[#08172E]/88 px-2 py-1.5 flex items-center justify-between gap-1 overflow-x-auto">
            {topNavItems.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`flex-1 min-h-[2.4rem] px-2 py-1.5 rounded-[6px] text-[10px] font-ui-thdr font-semibold uppercase tracking-wide whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0078FF] text-white shadow-[0_0_12px_rgba(0,120,255,0.45)]'
                      : 'text-[#E6E6E6] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 bg-[#0B1F3B]/98 backdrop-blur-md text-white flex flex-col lg:hidden">
            <div className="flex items-center justify-between h-16 px-5 border-b border-[#0078FF]/45 bg-[#08172E]">
              <img
                src={resolvedWideLogoUrl}
                alt={publicProfile.companyName}
                className="h-9 w-auto max-w-[180px] object-contain bg-transparent"
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#2A4E7D] text-[#E6E6E6] hover:border-[#0078FF] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col p-6 divide-y divide-[#2A4E7D]/70">
              {topNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className="py-4 text-left font-display-thdr text-xl font-bold text-white hover:text-[#4DA3FF] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <div className="pt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => openQuickCalculator()}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[8px] thdr-btn-steel font-ui-thdr font-bold text-sm uppercase tracking-wider cursor-pointer"
                >
                  <Calculator className="h-4 w-4 text-[#4DA3FF]" />
                  <span>Quick Calculator (EZ Lite)</span>
                </button>
                <button
                  type="button"
                  onClick={openAiEstimator}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-sm uppercase tracking-wider cursor-pointer"
                >
                  <CalendarCheck className="h-4 w-4" />
                  <span>Get an Estimate</span>
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Independent Scrolling Page Layer (Header stays locked above) */}
      <div
        ref={scrollContainerRef}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col"
      >
        {/* MAIN VIEW ROUTER */}
        <div className="flex-1">
          {view.page === 'division' && (
            <DivisionServicesPage
              side={view.side}
              folders={serviceFolders}
              uploadedPhotos={galleryPhotos}
              companyName={publicProfile.companyName}
              onBack={() => navigateHomeAndScroll('services', 'services')}
              onSwitchSide={(nextSide) => openDivisionPage(nextSide)}
              onSelectFolder={openFolderPage}
              onOpenQuickCalc={(folderId) => openQuickCalculator(folderId)}
              onOpenEstimate={(serviceLabel) => openContactPage(serviceLabel)}
            />
          )}

          {view.page === 'folder' && activeFolder && (
            <ServiceFolderDetailPage
              folder={activeFolder}
              allFolders={serviceFolders}
              uploadedPhotos={galleryPhotos}
              onBackToDivision={(side) => openDivisionPage(side)}
              onBackToHome={() => navigateHomeAndScroll('hero', 'home')}
              onSelectSiblingFolder={openFolderPage}
              onOpenQuickCalc={(folderId) => openQuickCalculator(folderId)}
              onOpenEstimate={(serviceLabel) => openContactPage(serviceLabel)}
              onOpenFullEstimator={launchServiceInFullEstimator}
            />
          )}

          {view.page === 'gallery' && (
            <PhotoGalleryDirectoryPage
              folders={serviceFolders}
              uploadedPhotos={galleryPhotos}
              onBackHome={() => navigateHomeAndScroll('hero', 'home')}
              onSelectFolder={openFolderPage}
              onOpenQuickCalc={() => openQuickCalculator()}
            />
          )}

          {view.page === 'contact' && (
            <div>
              <ContactUsHeroBanner
                publicProfile={publicProfile}
                onBackHome={() => navigateHomeAndScroll('hero', 'home')}
                onOpenQuickCalc={() => openQuickCalculator()}
              />
              {renderQuoteFormSection(true)}
            </div>
          )}

          {view.page === 'home' && (
            <>
              {/* Authoritative THDR Architectural Blueprint Hero Banner */}
              <section
                id="hero"
                className="relative overflow-hidden border-b border-[#0078FF]/45"
              >
                <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 pt-5 pb-10 md:pt-7 md:pb-14 space-y-6">
                  {/* Framed Architectural Blueprint Hero Showcase */}
                  <div
                    className="relative w-full overflow-hidden rounded-[10px] bg-[#0B1F3B] border border-[#0078FF]/55"
                    style={{
                      boxShadow:
                        'inset 0 1px 0 rgba(230, 230, 230, 0.20), 0 0 0 1px rgba(0, 120, 255, 0.35), 0 18px 44px rgba(4, 12, 26, 0.62)',
                    }}
                  >
                    {/* High-Definition Architectural Blueprint Image (Zero DR monogram, zero cartoons) */}
                    <img
                      src={resolvedHeroBannerUrl}
                      alt={`${publicProfile.companyName} — ${publicProfile.tagline || 'The Right Prescription for Your Home.'}`}
                      referrerPolicy="no-referrer"
                      className="block w-full h-[380px] sm:h-[440px] lg:h-[500px] object-cover object-right"
                    />
                    {/* Measured contrast scrim on the left so Orbitron typography is razor-sharp while the blueprint house shines on the right */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(96deg, rgba(8, 23, 46, 0.96) 0%, rgba(11, 31, 59, 0.88) 40%, rgba(11, 31, 59, 0.36) 66%, rgba(11, 31, 59, 0.14) 100%)',
                      }}
                    />

                    {/* Hero Content Overlay */}
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full max-w-xl px-5 sm:px-9 py-6 space-y-4 sm:space-y-5">
                        <p className="font-ui-thdr text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-[#E6E6E6]">
                          {publicProfile.serviceArea} · Design · Renovation · Home Improvement
                        </p>
                        <h1
                          className="font-display-thdr font-black uppercase leading-[1.04] tracking-wide text-white [text-wrap:balance]"
                          style={{ fontSize: 'clamp(1.65rem, 3.2vw, 2.85rem)' }}
                        >
                          The Right Prescription{' '}
                          <span className="text-[#4DA3FF] drop-shadow-[0_0_18px_rgba(0,120,255,0.55)]">
                            For Your Home
                          </span>
                        </h1>

                        {/* Crisp Architectural Capabilities Checklist */}
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5 text-xs sm:text-sm font-ui-thdr font-semibold tracking-wide text-[#E6E6E6]">
                          {HERO_CAPABILITIES.map((cap) => (
                            <li key={cap} className="flex items-center gap-2">
                              <Check className="h-3.5 w-3.5 text-[#0078FF] shrink-0 stroke-[3]" />
                              <span>{cap}</span>
                            </li>
                          ))}
                        </ul>

                        {/* Primary & Secondary Actions */}
                        <div className="pt-1 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={openAiEstimator}
                            className="inline-flex min-h-[46px] items-center justify-center gap-2 px-6 py-3 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-xs sm:text-sm uppercase tracking-[0.12em] whitespace-nowrap cursor-pointer"
                          >
                            <span>Get an Estimate</span>
                            <ArrowRight className="h-4 w-4 shrink-0" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openQuickCalculator()}
                            className="inline-flex min-h-[46px] items-center justify-center gap-2 px-5 py-3 rounded-[8px] thdr-btn-steel font-ui-thdr font-semibold text-xs sm:text-sm uppercase tracking-[0.1em] whitespace-nowrap cursor-pointer"
                          >
                            <Calculator className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                            <span>Quick Calculator</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 8-Tile Brushed-Steel Service Category Strip (Matching Theme Package Rendition) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                    {QUICK_TRADE_TILES.map((tile) => {
                      const Icon = tile.icon;
                      return (
                        <button
                          key={tile.label}
                          type="button"
                          onClick={() => {
                            const matched = serviceFolders.find(
                              (f) => f.folderId === tile.folderId
                            );
                            if (matched) {
                              openFolderPage(matched.folderId);
                            } else {
                              openQuickCalculator(tile.folderId);
                            }
                          }}
                          className="group thdr-surface-card thdr-surface-card-hover px-3 py-3.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
                        >
                          <div className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E6E6E6]/25 bg-[#08172E]/85 text-[#E6E6E6] group-hover:border-[#0078FF] group-hover:text-white group-hover:shadow-[0_0_14px_rgba(0,120,255,0.45)] transition-all">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className="font-ui-thdr text-[11px] font-semibold uppercase tracking-[0.12em] text-white whitespace-nowrap">
                            {tile.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Clean Utility Sub-Links Bar */}
                  <div className="thdr-surface-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-5">
                      <button
                        type="button"
                        onClick={openGalleryDirectory}
                        className="inline-flex items-center gap-1.5 font-ui-thdr font-semibold text-[#E6E6E6] hover:text-white cursor-pointer transition-colors"
                      >
                        <Images className="h-4 w-4 text-[#0078FF]" />
                        <span>
                          Photo Gallery ({interiorPhotoCount + exteriorPhotoCount} photos ·{' '}
                          {serviceFolders.length} folders)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openContactPage()}
                        className="inline-flex items-center gap-1.5 font-ui-thdr font-semibold text-[#E6E6E6] hover:text-white cursor-pointer transition-colors"
                      >
                        <Phone className="h-4 w-4 text-[#4DA3FF]" />
                        <span className="font-mono-num">
                          Contact Us · {publicProfile.phoneDisplay}
                        </span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateHomeAndScroll('services', 'services')}
                      className="inline-flex items-center gap-1.5 font-ui-thdr font-semibold uppercase tracking-wider text-[#4DA3FF] hover:text-white cursor-pointer transition-colors"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      <span>Explore All Divisions</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Step 1: Selectable Interior Renovations & Exterior Improvements Gateway Cards */}
                  <div id="services" className="scroll-mt-4 pt-8 md:pt-12">
                    <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <p className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
                          Explore Our Services
                        </p>
                        <h2 className="mt-1 font-display-thdr text-2xl sm:text-3xl font-bold uppercase tracking-tight text-white">
                          Interior Renovations &amp; Exterior Improvements
                        </h2>
                      </div>
                      <p className="text-xs sm:text-sm text-[#E6E6E6]/85 font-medium">
                        Select a division to browse service guides and photo gallery folders.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Interior Renovations Gateway Card */}
                      <button
                        type="button"
                        onClick={() => openDivisionPage('interior')}
                        className="group text-left overflow-hidden thdr-top-card thdr-surface-card-hover flex flex-col cursor-pointer"
                      >
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#08172E]">
                          <img
                            src={DIVISION_COVERS.interior}
                            alt="Interior Renovations — Kitchens, Bathrooms, Drywall, Flooring & More"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F3B] via-[#0B1F3B]/35 to-transparent"
                          />
                          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                            <div>
                              <div className="text-[11px] font-ui-thdr font-semibold uppercase tracking-[0.18em] text-[#4DA3FF]">
                                {interiorFolders.length} Service Folders · {interiorPhotoCount}{' '}
                                Photos
                              </div>
                              <h3 className="font-display-thdr text-xl sm:text-2xl font-bold uppercase tracking-wide text-white mt-0.5">
                                Interior Renovations
                              </h3>
                            </div>
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#4DA3FF]/60 bg-[#0078FF] text-white group-hover:brightness-110 transition-all shrink-0">
                              <ArrowRight className="h-5 w-5" />
                            </span>
                          </div>
                        </div>

                        <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                          <p className="text-sm text-[#E6E6E6]/90 leading-relaxed">
                            Complete room-by-room remodeling and precision finish work: kitchens,
                            bathrooms, bedrooms, basements, attics, drywall, painting, flooring,
                            tile, cabinetry, trim carpentry, and windows &amp; doors.
                          </p>

                          <div className="pt-4 border-t border-[#2A4E7D]/80 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                            <span className="text-[#E6E6E6] inline-flex items-center gap-1.5">
                              <Home className="h-4 w-4 text-[#0078FF]" />
                              <span>
                                Kitchens · Bathrooms · Drywall · Flooring · Basements &amp; More
                              </span>
                            </span>
                            <span className="font-ui-thdr text-[#4DA3FF] group-hover:text-white inline-flex items-center gap-1 transition-colors">
                              <span>Open Interior Services</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </button>

                      {/* Exterior Improvements Gateway Card */}
                      <button
                        type="button"
                        onClick={() => openDivisionPage('exterior')}
                        className="group text-left overflow-hidden thdr-top-card thdr-surface-card-hover flex flex-col cursor-pointer"
                      >
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#08172E]">
                          <img
                            src={DIVISION_COVERS.exterior}
                            alt="Exterior Improvements — Decks, Siding, Roofing, Fencing & More"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F3B] via-[#0B1F3B]/35 to-transparent"
                          />
                          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                            <div>
                              <div className="text-[11px] font-ui-thdr font-semibold uppercase tracking-[0.18em] text-[#4DA3FF]">
                                {exteriorFolders.length} Service Folders · {exteriorPhotoCount}{' '}
                                Photos
                              </div>
                              <h3 className="font-display-thdr text-xl sm:text-2xl font-bold uppercase tracking-wide text-white mt-0.5">
                                Exterior Improvements
                              </h3>
                            </div>
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#4DA3FF]/60 bg-[#0078FF] text-white group-hover:brightness-110 transition-all shrink-0">
                              <ArrowRight className="h-5 w-5" />
                            </span>
                          </div>
                        </div>

                        <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                          <p className="text-sm text-[#E6E6E6]/90 leading-relaxed">
                            Weather-tight exterior upgrades built for every season: custom cedar
                            and composite decks, front porches, fiber-cement and vinyl siding,
                            architectural roofing, fencing, exterior painting, and entry doors.
                          </p>

                          <div className="pt-4 border-t border-[#2A4E7D]/80 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                            <span className="text-[#E6E6E6] inline-flex items-center gap-1.5">
                              <Trees className="h-4 w-4 text-[#0078FF]" />
                              <span>Decks · Siding · Roofing · Fencing · Windows &amp; Doors</span>
                            </span>
                            <span className="font-ui-thdr text-[#4DA3FF] group-hover:text-white inline-flex items-center gap-1 transition-colors">
                              <span>Open Exterior Services</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Architectural Trade Marquee Strip */}
              <section
                aria-label="Featured Home Trades"
                className="bg-[#08172E]/82 backdrop-blur-sm border-b border-[#2A4E7D] py-4 overflow-hidden"
              >
                <div className="animate-thdr-marquee">
                  {[...MARQUEE_TRADES, ...MARQUEE_TRADES].map((label, idx) => (
                    <span
                      key={`${label}-${idx}`}
                      className={`font-display-thdr font-bold text-xl sm:text-3xl uppercase tracking-wider mx-5 whitespace-nowrap ${
                        idx % 2 === 0 ? 'text-white' : 'text-[#4DA3FF]'
                      }`}
                    >
                      {label}
                      <span className="text-[#E6E6E6]/30 ml-10">/</span>
                    </span>
                  ))}
                </div>
              </section>

              {/* Unified Full Customer Self-Service & AI Estimator */}
              <section
                id="self-estimator"
                className="scroll-mt-4 py-14 md:py-20 bg-[#0B1F3B]/62 thdr-blueprint-grid border-b border-[#2A4E7D]"
              >
                <div className="max-w-[1160px] mx-auto px-4 sm:px-6 md:px-8 space-y-8">
                  <div className="space-y-2.5">
                    <p className="font-ui-thdr text-xs font-semibold text-[#4DA3FF] uppercase tracking-[0.2em]">
                      AI &amp; Self-Service Estimator
                    </p>
                    <h2
                      className="font-display-thdr font-bold text-white uppercase leading-[1.02] tracking-tight [text-wrap:balance]"
                      style={{ fontSize: 'clamp(1.8rem, 3.6vw, 3rem)' }}
                    >
                      What Will Your <span className="text-[#4DA3FF]">Project Cost?</span>
                    </h2>
                    <p className="text-sm sm:text-base text-[#E6E6E6]/90 font-medium max-w-2xl">
                      Describe your project to our AI Project Guide for a pre-filled editable
                      estimate, enter measurements manually, or run a quick ballpark across our
                      entire Price Book.
                    </p>
                  </div>

                  <CustomerSelfEstimatorCard
                    priceBook={priceBook}
                    currencySymbol={settings.currencySymbol}
                    publicProfile={publicProfile}
                    externalCategoryTrigger={externalCategoryTrigger}
                    externalStep1Trigger={estimatorStep1Trigger}
                    onSendToQuote={handleSendEstimateToQuote}
                    onCustomerRegistered={(contact: CustomerRegisteredContact) => {
                      if (!leadName) setLeadName(contact.name);
                      if (!leadEmail) setLeadEmail(contact.email);
                      if (!leadPhone && contact.phone) setLeadPhone(contact.phone);
                    }}
                  />
                </div>
              </section>

              {/* Featured Photo Gallery Folders Preview */}
              <section
                id="projects"
                className="scroll-mt-20 py-16 md:py-24 bg-[#08172E]/55 border-b border-[#2A4E7D]"
              >
                <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 space-y-8">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div className="space-y-2">
                      <p className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
                        Project Photo Folders
                      </p>
                      <h2
                        className="font-display-thdr font-bold text-white uppercase leading-tight tracking-tight"
                        style={{ fontSize: 'clamp(1.75rem, 3.3vw, 2.75rem)' }}
                      >
                        Built With <span className="text-[#4DA3FF]">Blueprint Precision.</span>
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={openGalleryDirectory}
                      className="inline-flex min-h-[44px] items-center gap-2 self-start md:self-auto px-5 py-2.5 rounded-[8px] thdr-btn-electric font-ui-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      <FolderOpen className="h-4 w-4" />
                      <span>Open Full Photo Gallery</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                    {serviceFolders
                      .filter((f) =>
                        ['kitchens', 'bathrooms', 'flooring', 'decks-porches', 'siding', 'roofing'].includes(
                          f.folderId
                        )
                      )
                      .map((folder) => {
                        const photos = getPhotosForFolder(folder, galleryPhotos);
                        const cover = photos[0]?.imageUrl || folder.coverImageUrl;
                        return (
                          <button
                            key={folder.folderId}
                            type="button"
                            onClick={() => openFolderPage(folder.folderId)}
                            className="group text-left overflow-hidden thdr-surface-card thdr-surface-card-hover flex flex-col cursor-pointer"
                          >
                            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#08172E]">
                              <img
                                src={cover}
                                alt={folder.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B1F3B]/92 to-transparent"
                              />
                              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-semibold">
                                <span className="font-ui-thdr uppercase tracking-wider text-[#4DA3FF]">
                                  {folder.side === 'interior' ? 'Interior' : 'Exterior'}
                                </span>
                                <span className="font-mono-num text-white">
                                  {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
                                </span>
                              </div>
                            </div>
                            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-2">
                              <div>
                                <h3 className="font-ui-thdr text-sm sm:text-base font-bold text-white group-hover:text-[#4DA3FF] transition-colors">
                                  {folder.title}
                                </h3>
                                <p className="mt-1 text-xs sm:text-sm text-[#E6E6E6]/85 line-clamp-2">
                                  {folder.shortTagline}
                                </p>
                              </div>
                              <div className="pt-2 border-t border-[#2A4E7D]/75 flex items-center justify-between text-xs font-ui-thdr font-semibold text-[#4DA3FF]">
                                <span>View Guide &amp; Photos</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </div>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </section>

              {/* About The House DR Section */}
              <section
                id="about"
                className="scroll-mt-20 py-16 md:py-24 bg-[#0B1F3B]/62 thdr-blueprint-grid border-b border-[#2A4E7D]"
              >
                <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-6 space-y-5">
                      <p className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
                        About {publicProfile.companyName}
                      </p>
                      <h2
                        className="font-display-thdr font-bold text-white uppercase leading-tight tracking-tight"
                        style={{ fontSize: 'clamp(1.75rem, 3.3vw, 2.75rem)' }}
                      >
                        The Right Prescription{' '}
                        <span className="text-[#4DA3FF]">From Takeoff to Finish.</span>
                      </h2>
                      <p className="text-sm sm:text-base text-[#E6E6E6]/90 leading-relaxed">
                        Home improvement should never feel like guesswork. We combine modern
                        digital estimating, verified local rate benchmarks, and skilled hands-on
                        remodeling across {publicProfile.serviceArea} so you know the scope,
                        timeline, and investment before construction starts.
                      </p>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => openContactPage()}
                          className="inline-flex min-h-[46px] items-center gap-2 px-6 py-3 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-xs uppercase tracking-wider cursor-pointer"
                        >
                          <span>Schedule a Walkthrough</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDivisionPage('interior')}
                          className="inline-flex min-h-[46px] items-center gap-2 px-6 py-3 rounded-[8px] thdr-btn-steel font-ui-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
                        >
                          <span>Browse All Services</span>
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
                          <div
                            key={pillar.title}
                            className="p-5 thdr-surface-card space-y-2.5"
                          >
                            <div className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#08172E] border border-[#0078FF]/45 text-[#4DA3FF]">
                              <Icon className="h-5 w-5" />
                            </div>
                            <h3 className="font-ui-thdr text-sm font-bold text-white uppercase tracking-wide">
                              {pillar.title}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#E6E6E6]/85 leading-relaxed">
                              {pillar.desc}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Inline Quote Request Section on Home */}
              {renderQuoteFormSection(false)}

              {/* Full-Width Electric Navy CTA Banner */}
              <section className="relative bg-[#08172E]/92 thdr-blueprint-grid py-16 md:py-24 text-center overflow-hidden border-b border-[#2A4E7D]">
                <div className="max-w-[1040px] mx-auto px-5 md:px-8 space-y-5">
                  <p className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.22em] text-[#4DA3FF]">
                    The House DR Home Improvement
                  </p>
                  <h2
                    className="font-display-thdr font-black text-white uppercase leading-[0.98] tracking-tight [text-wrap:balance]"
                    style={{ fontSize: 'clamp(2rem, 4.6vw, 3.85rem)' }}
                  >
                    Ready to Upgrade <span className="text-[#4DA3FF]">Your Home?</span>
                  </h2>
                  <p className="text-base md:text-lg text-[#E6E6E6]/88 max-w-xl mx-auto leading-relaxed">
                    The Right Prescription for Your Home. Calculate a preliminary range in minutes
                    or book a walkthrough with our team.
                  </p>
                  <div className="pt-2 flex flex-wrap justify-center gap-3.5">
                    <button
                      type="button"
                      onClick={openAiEstimator}
                      className="inline-flex min-h-[48px] items-center gap-2 px-7 py-3.5 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
                    >
                      <span>Get an Estimate</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuickCalculator()}
                      className="inline-flex min-h-[48px] items-center gap-2 px-7 py-3.5 rounded-[8px] thdr-btn-steel font-ui-thdr font-semibold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
                    >
                      <Calculator className="h-4 w-4 text-[#4DA3FF]" />
                      <span>Quick Calculator</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openContactPage()}
                      className="inline-flex min-h-[48px] items-center gap-2 px-6 py-3.5 rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B]/90 hover:border-[#0078FF] text-white font-ui-thdr font-semibold text-xs sm:text-sm uppercase tracking-wider cursor-pointer transition-colors"
                    >
                      <Phone className="h-4 w-4 text-[#4DA3FF]" />
                      <span>Schedule Walkthrough</span>
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* Deep Blueprint Footer */}
        <footer className="bg-[#08172E] text-white pt-16 pb-10 border-t border-[#0078FF]/45">
          <div className="max-w-[1360px] mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#2A4E7D]">
              <div className="md:col-span-5 space-y-3">
                <button
                  type="button"
                  onClick={() => navigateHomeAndScroll('hero', 'home')}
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
                <p className="text-sm font-semibold text-[#E6E6E6]">
                  The Right Prescription for Your Home.
                </p>
                <p className="text-xs text-[#E6E6E6]/70 max-w-xs">
                  Interior renovations, kitchens &amp; bathrooms, and exterior craftsmanship
                  across {publicProfile.serviceArea}.
                </p>
              </div>

              <div className="md:col-span-2 space-y-3">
                <h4 className="font-ui-thdr text-xs font-semibold text-[#4DA3FF] uppercase tracking-[0.15em]">
                  Interior
                </h4>
                <ul className="space-y-2 text-sm text-[#E6E6E6]/85">
                  {interiorFolders.slice(0, 6).map((folder) => (
                    <li key={folder.folderId}>
                      <button
                        type="button"
                        onClick={() => openFolderPage(folder.folderId)}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        {folder.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="md:col-span-2 space-y-3">
                <h4 className="font-ui-thdr text-xs font-semibold text-[#4DA3FF] uppercase tracking-[0.15em]">
                  Exterior
                </h4>
                <ul className="space-y-2 text-sm text-[#E6E6E6]/85">
                  {exteriorFolders.slice(0, 6).map((folder) => (
                    <li key={folder.folderId}>
                      <button
                        type="button"
                        onClick={() => openFolderPage(folder.folderId)}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        {folder.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="md:col-span-3 space-y-3">
                <h4 className="font-ui-thdr text-xs font-semibold text-[#4DA3FF] uppercase tracking-[0.15em]">
                  Navigation &amp; Tools
                </h4>
                <ul className="space-y-2 text-sm text-[#E6E6E6]/85">
                  <li>
                    <button
                      type="button"
                      onClick={() => openDivisionPage('interior')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Interior Services
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openDivisionPage('exterior')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Exterior Services
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={openGalleryDirectory}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Photo Gallery
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openQuickCalculator()}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Quick Calculator (EZ Lite)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openContactPage()}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Contact Us / Request Quote
                    </button>
                  </li>
                  {isContractorAdmin && (
                    <li>
                      <button
                        type="button"
                        onClick={openAdminSuite}
                        className="text-[#4DA3FF] hover:text-white font-semibold transition-colors cursor-pointer"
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
                </ul>
              </div>
            </div>

            <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E6E6E6]/65">
              <p>
                © {new Date().getFullYear()} {publicProfile.companyName}. All rights reserved.
              </p>
              <div className="flex flex-wrap items-center gap-4 text-[#E6E6E6]/85">
                <button
                  type="button"
                  onClick={() => setMode('subscribe')}
                  className="text-[#4DA3FF] hover:text-white font-semibold transition-colors cursor-pointer"
                >
                  Contractor Subscriptions
                </button>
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
                        onClick={() => {
                          setOwnerSection('overview');
                          setMode('platform_owner');
                        }}
                        className="text-[#4DA3FF] hover:text-white font-semibold transition-colors cursor-pointer"
                      >
                        Owner Dashboard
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
