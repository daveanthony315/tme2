import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calculator,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FolderOpen,
  Hammer,
  HardHat,
  Home,
  Layers,
  LayoutGrid,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Phone,
  Ruler,
  Shield,
  ShieldCheck,
  Smartphone,
  Trees,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  DEFAULT_BRAND_HERO_HEADER,
  DEFAULT_BRAND_LOGO,
  DEFAULT_BRAND_MASCOT,
  resolveSafeBrandAssetUrl,
} from '../domain/brandDefaults';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import { useBackHandler } from '../hooks/useBackNavigation';
import { EstimatorEngine } from '../domain/estimatorEngine';
import { GalleryPhotoSide } from '../types/cloudModels';
import { resolveFieldAppOrigin } from '../utils/hostRouting';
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
import {
  ThemedBackgroundLayers,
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

type PortalLinkTarget = 'field_full' | 'field_light' | 'web_admin' | 'platform_owner' | 'subscribe';

const FACEBOOK_PAGE_URL = 'https://www.facebook.com/thehousedrhomeimprovement';

export const PublicWebsiteView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    publicProfile,
    galleryPhotos,
    setMode,
    submitPublicQuoteRequest,
    user,
    authBusy,
    isPlatformOwner,
    isContractorAdmin,
    isFieldUser,
    isLockedPublicStorefrontHost,
    signIn,
    signOut,
    launchFieldAppVariant,
    setOwnerSection,
    buildStandaloneFieldUrl,
    buildEmployeeFieldUrl,
    buildContractorAdminUrl,
    buildSubscribeMarketingUrl,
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
  const portalsMenuRef = useRef<HTMLDivElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [portalsMenuOpen, setPortalsMenuOpen] = useState(false);
  const [view, setView] = useState<WebsiteView>({ page: 'home' });
  const [activeNav, setActiveNav] = useState<TopNavId>('home');
  const [externalCategoryTrigger, setExternalCategoryTrigger] = useState<string | null>(null);
  const [attachedEstimate, setAttachedEstimate] =
    useState<CustomerEstimateSummaryPayload | null>(null);

  // Unified Estimator Step 1 Trigger (AI Guide | Quick Calculator — no separate duplicate modal)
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
    setPortalsMenuOpen(false);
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
    setPortalsMenuOpen(false);
    setActiveNav('services');
    setView({ page: 'division', side });
    scrollToTop('auto');
  };

  const openFolderPage = (folderId: string) => {
    setMobileMenuOpen(false);
    setPortalsMenuOpen(false);
    setActiveNav(view.page === 'gallery' ? 'gallery' : 'services');
    setView({ page: 'folder', folderId });
    scrollToTop('auto');
  };

  const openGalleryDirectory = () => {
    setMobileMenuOpen(false);
    setPortalsMenuOpen(false);
    setActiveNav('gallery');
    setView({ page: 'gallery' });
    scrollToTop('auto');
  };

  const openContactPage = (preselectedService?: string) => {
    setMobileMenuOpen(false);
    setPortalsMenuOpen(false);
    if (preselectedService) {
      setLeadService(preselectedService);
    }
    setActiveNav('contact');
    setView({ page: 'contact' });
    scrollToTop('auto');
  };

  // Close desktop All Links & Portals dropdown on outside click or Escape
  useEffect(() => {
    if (!portalsMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (portalsMenuRef.current && !portalsMenuRef.current.contains(event.target as Node)) {
        setPortalsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPortalsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [portalsMenuOpen]);

  // Intercept phone Back button for mobile menu drawer, portals dropdown, and website sub-pages
  useBackHandler(mobileMenuOpen, () => setMobileMenuOpen(false), 80);
  useBackHandler(portalsMenuOpen, () => setPortalsMenuOpen(false), 75);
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
    setPortalsMenuOpen(false);
    setEstimatorStep1Trigger({ tab: 'quick', folderId: folderId ?? null, nonce: Date.now() });
    navigateHomeAndScroll('self-estimator', 'estimator');
  };

  const openAiEstimator = () => {
    setMobileMenuOpen(false);
    setPortalsMenuOpen(false);
    setEstimatorStep1Trigger({ tab: 'ai', folderId: null, nonce: Date.now() });
    navigateHomeAndScroll('self-estimator', 'estimator');
  };

  const launchPortal = (target: PortalLinkTarget) => {
    setMobileMenuOpen(false);
    setPortalsMenuOpen(false);
    if (isLockedPublicStorefrontHost) {
      if (target === 'field_full') {
        window.location.assign(buildStandaloneFieldUrl());
      } else if (target === 'field_light') {
        window.location.assign(buildEmployeeFieldUrl());
      } else if (target === 'web_admin') {
        window.location.assign(buildContractorAdminUrl());
      } else if (target === 'subscribe') {
        window.location.assign(buildSubscribeMarketingUrl());
      } else {
        window.location.assign(`${resolveFieldAppOrigin()}/?mode=owner`);
      }
      return;
    }

    if (target === 'field_full') {
      launchFieldAppVariant('full');
    } else if (target === 'field_light') {
      launchFieldAppVariant('employee_light');
    } else if (target === 'web_admin') {
      setMode('web_admin');
    } else if (target === 'subscribe') {
      setMode('subscribe');
    } else if (embedded) {
      setOwnerSection('overview');
    } else {
      setMode('platform_owner');
    }
  };

  const handleLoginAction = () => {
    setMobileMenuOpen(false);
    setPortalsMenuOpen(false);
    if (isLockedPublicStorefrontHost) {
      window.location.assign(buildContractorAdminUrl());
      return;
    }
    void signIn();
  };

  const handleSignOutAction = () => {
    setMobileMenuOpen(false);
    setPortalsMenuOpen(false);
    void signOut();
  };

  const activeWorkspaceAction = isPlatformOwner
    ? { label: 'Owner Console', target: 'platform_owner' as PortalLinkTarget }
    : isContractorAdmin
      ? { label: 'Admin Portal', target: 'web_admin' as PortalLinkTarget }
      : isFieldUser
        ? { label: 'Field App', target: 'field_light' as PortalLinkTarget }
        : { label: 'Contractor Plans', target: 'subscribe' as PortalLinkTarget };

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

  const effectivePhone =
    !publicProfile.phoneDisplay ||
    publicProfile.phoneDisplay === '(315) 555-0194' ||
    publicProfile.phoneDisplay === '(315) 555-0192'
      ? '315-794-1702'
      : publicProfile.phoneDisplay;
  const effectivePhoneClean = effectivePhone.replace(/[^\d+]/g, '');
  const effectiveServiceArea =
    !publicProfile.serviceArea ||
    publicProfile.serviceArea === 'Syracuse & Central New York'
      ? 'Utica, New York and surrounding areas'
      : publicProfile.serviceArea;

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
        standalone ? 'py-8 md:py-12' : 'py-16 md:py-24 border-b'
      }`}
      style={
        !standalone
          ? {
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.55),
              borderColor: palette.outline,
            }
          : undefined
      }
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p
                className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: palette.brandHighlight }}
              >
                Contact &amp; Walkthrough
              </p>
              <h2
                className="font-display-thdr font-bold uppercase leading-[1.02] tracking-tight [text-wrap:balance]"
                style={{
                  fontSize: 'clamp(1.75rem, 3.3vw, 2.75rem)',
                  color: palette.textPrimary,
                }}
              >
                Request an On-Site{' '}
                <span style={{ color: palette.brandHighlight }}>Estimate.</span>
              </h2>
              <p
                className="text-sm sm:text-base leading-relaxed"
                style={{ color: palette.textMuted }}
              >
                Send your project details directly into our estimating queue so we can schedule a
                walkthrough and deliver an itemized digital proposal.
              </p>
            </div>

            {!standalone && (
              <div className="thdr-surface-card p-5 space-y-3 text-sm">
                <div className="flex items-center gap-3 text-white font-medium">
                  <UserCheck className="h-4 w-4 text-[#0078FF] shrink-0" />
                  <span>David Anthony, Owner/Operator</span>
                </div>
                <div className="flex items-center gap-3 text-white font-medium">
                  <MapPin className="h-4 w-4 text-[#0078FF] shrink-0" />
                  <span>Serving {effectiveServiceArea}</span>
                </div>
                <a
                  href={`tel:${effectivePhoneClean}`}
                  className="flex items-center gap-3 text-white font-medium hover:text-[#4DA3FF] transition-colors"
                >
                  <Phone className="h-4 w-4 text-[#0078FF] shrink-0" />
                  <span className="font-mono-num font-semibold">{effectivePhone}</span>
                </a>
                <div className="flex items-center gap-3 text-white font-medium">
                  <Mail className="h-4 w-4 text-[#0078FF] shrink-0" />
                  <span>{publicProfile.emailDisplay}</span>
                </div>
              </div>
            )}

            <div className="thdr-surface-card p-6 flex items-center justify-between gap-4">
              <div className="space-y-3 min-w-0">
                <div className="flex items-center gap-2 font-ui-thdr text-xs font-semibold uppercase tracking-wider text-white">
                  <Hammer className="h-4 w-4 text-[#4DA3FF] shrink-0" />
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
              <img
                src={DEFAULT_BRAND_MASCOT}
                alt="The House Doctor Mascot"
                className="hidden sm:block h-28 w-auto object-contain shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
              />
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
                      placeholder="315-794-1702"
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
                      placeholder="Utica, NY 13501"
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
      {/* Illuminated Scheme-Matched Wallpaper / Graph / Blueprint / Solid Backdrop */}
      <ThemedBackgroundLayers
        palette={palette}
        backdropSrc={useThemeGradientOnly ? null : resolvedHeroPhotoUrl}
        backdropOpacity={Math.max(
          0.28,
          Math.min(0.85, (liveSettings.backdropOpacityPct / 100) * 0.95)
        )}
        imageClassName={`w-full h-full object-cover ${heroFocusClass}`}
        contained={embedded}
      />

      {/* Locked Deep Blueprint Navigation Header (permanently pinned above scrolling page) */}
      <header
        className="relative z-40 shrink-0 backdrop-blur-md shadow-[0_6px_26px_rgba(4,12,26,0.52)] text-white"
        style={{
          background: palette.headerGradientCss,
          borderBottom: `1.5px solid ${ColorHexCodec.hexWithAlpha(palette.primary, 0.60)}`,
        }}
      >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 h-16 md:h-20 flex items-center justify-between gap-3 lg:gap-6">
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
                  className="h-9 sm:h-11 md:h-12 w-auto max-w-[136px] sm:max-w-[190px] object-contain bg-transparent drop-shadow-[0_0_10px_rgba(77,163,255,0.42)]"
                />
              ) : headerLogoMode === 'emblem_and_text' ? (
                <>
                  <img
                    src={resolvedEmblemUrl}
                    alt={publicProfile.companyName}
                    className="h-9 w-9 md:h-10 md:w-10 rounded-[8px] object-contain bg-transparent shrink-0"
                  />
                  <span className="truncate">{publicProfile.companyName.toUpperCase()}</span>
                </>
              ) : (
                <span>{publicProfile.companyName.toUpperCase()}</span>
              )}
            </button>

            {/* Primary Navigation Links + Condensed All Links Dropdown */}
            <nav
              aria-label="Website Navigation"
              className="hidden lg:flex items-center gap-5 xl:gap-6 text-xs font-ui-thdr font-semibold tracking-[0.11em] uppercase"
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

              {/* Condensed All Website & Portal Links Popover */}
              <div ref={portalsMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setPortalsMenuOpen((prev) => !prev)}
                  aria-expanded={portalsMenuOpen}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    portalsMenuOpen
                      ? 'border-[#0078FF] bg-[#10284B] text-white'
                      : 'border-[#2A4E7D]/85 bg-[#08172E]/60 text-[#E6E6E6] hover:border-[#4DA3FF] hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                  <span>All Links</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      portalsMenuOpen ? 'rotate-180 text-[#4DA3FF]' : ''
                    }`}
                  />
                </button>

                {portalsMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Condensed Website and Portal Directory"
                    className="absolute right-0 mt-3 w-[540px] max-w-[92vw] rounded-[10px] border border-[#0078FF]/60 bg-[#08172E] shadow-[0_22px_50px_rgba(4,12,26,0.88)] p-5 text-left normal-case tracking-normal z-50"
                  >
                    <div className="grid grid-cols-2 gap-6">
                      {/* Customer Website Links */}
                      <div className="space-y-2">
                        <p className="font-ui-thdr text-[11px] font-bold uppercase tracking-[0.16em] text-[#4DA3FF] pb-1 border-b border-[#2A4E7D]/70">
                          Customer Website
                        </p>
                        <div className="space-y-1 text-xs">
                          <button
                            type="button"
                            onClick={() => navigateHomeAndScroll('hero', 'home')}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <Home className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Home</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDivisionPage('interior')}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <Hammer className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Interior Renovations</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDivisionPage('exterior')}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <Trees className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Exterior Improvements</span>
                          </button>
                          <button
                            type="button"
                            onClick={openAiEstimator}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <CalendarCheck className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Self-Service Estimator</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openQuickCalculator()}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <Calculator className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Quick Calculator</span>
                          </button>
                          <button
                            type="button"
                            onClick={openGalleryDirectory}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <FolderOpen className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Photo Gallery</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openContactPage()}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <Mail className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Request Quote / Contact</span>
                          </button>
                          <a
                            href={FACEBOOK_PAGE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setPortalsMenuOpen(false)}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors"
                          >
                            <span className="inline-flex items-center gap-2">
                              <ExternalLink className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                              <span>Facebook Page</span>
                            </span>
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setPortalsMenuOpen(false);
                              setMode('privacy_policy');
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                            <span>Privacy Policy</span>
                          </button>
                        </div>
                      </div>

                      {/* Portals, Apps & Account Links */}
                      <div className="space-y-2 flex flex-col justify-between">
                        <div className="space-y-2">
                          <p className="font-ui-thdr text-[11px] font-bold uppercase tracking-[0.16em] text-[#4DA3FF] pb-1 border-b border-[#2A4E7D]/70">
                            Apps &amp; Portals
                          </p>
                          <div className="space-y-1 text-xs">
                            <button
                              type="button"
                              onClick={() => launchPortal('field_full')}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                            >
                              <Smartphone className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                              <span>Field App (Full)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => launchPortal('field_light')}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                            >
                              <HardHat className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                              <span>Field Crew (Employee Light)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => launchPortal('web_admin')}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                            >
                              <Building2 className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                              <span>Contractor Admin Portal</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => launchPortal('platform_owner')}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                            >
                              <Shield className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                              <span>Platform Owner Console</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => launchPortal('subscribe')}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[#E6E6E6] hover:bg-[#10284B] hover:text-white transition-colors cursor-pointer"
                            >
                              <Layers className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                              <span>Contractor Plans &amp; Subscribe</span>
                            </button>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#2A4E7D]/70 space-y-2">
                          {user ? (
                            <>
                              <p className="text-[11px] text-[#E6E6E6]/75 truncate px-1">
                                Signed in: {user.email || user.displayName}
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => launchPortal(activeWorkspaceAction.target)}
                                  className="px-2.5 py-2 rounded-[6px] thdr-btn-electric text-[11px] font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer"
                                >
                                  {activeWorkspaceAction.label}
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSignOutAction}
                                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[6px] border border-[#2A4E7D] bg-[#0B1F3B] text-[#E6E6E6] hover:border-[#4DA3FF] hover:text-white text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap cursor-pointer"
                                >
                                  <LogOut className="h-3.5 w-3.5" />
                                  <span>Sign Out</span>
                                </button>
                              </div>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={authBusy}
                              onClick={handleLoginAction}
                              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-[8px] thdr-btn-electric text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                            >
                              <LogIn className="h-4 w-4" />
                              <span>{authBusy ? 'Signing In...' : 'Team & Contractor Login'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </nav>

            {/* Primary CTAs, Login / Account Controls & Mobile Menu Trigger */}
            <div className="flex items-center gap-2 shrink-0">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => launchPortal(activeWorkspaceAction.target)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 sm:px-3.5 py-2 rounded-[8px] thdr-btn-steel font-ui-thdr font-semibold text-[11px] sm:text-xs uppercase tracking-[0.08em] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                    <span>{activeWorkspaceAction.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOutAction}
                    aria-label="Sign out"
                    title="Sign Out"
                    className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 text-[#E6E6E6] hover:border-[#4DA3FF] hover:text-white font-ui-thdr font-semibold text-xs uppercase tracking-[0.08em] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden xl:inline">Sign Out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleLoginAction}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 sm:px-3.5 py-2 rounded-[8px] thdr-btn-steel font-ui-thdr font-semibold text-[11px] sm:text-xs uppercase tracking-[0.08em] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                  <span>{authBusy ? 'Signing In...' : 'Login'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={openAiEstimator}
                className="hidden md:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-xs uppercase tracking-[0.1em] whitespace-nowrap shrink-0 cursor-pointer"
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
                  className={`flex-1 min-h-[2.4rem] px-2 py-1.5 rounded-[6px] border text-[10px] font-ui-thdr font-semibold uppercase tracking-wide whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'thdr-tab-electric'
                      : 'border-transparent text-[#E6E6E6] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Mobile Navigation Drawer (Condensed Website, Portals & Login Access) */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 bg-[#0B1F3B]/98 backdrop-blur-md text-white flex flex-col lg:hidden">
            <div className="shrink-0 flex items-center justify-between h-16 px-5 border-b border-[#0078FF]/45 bg-[#08172E]">
              <img
                src={resolvedWideLogoUrl}
                alt={publicProfile.companyName}
                className="h-9 w-auto max-w-[180px] object-contain bg-transparent drop-shadow-[0_0_10px_rgba(77,163,255,0.42)]"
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
            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-6">
              {/* Primary Estimate & Account Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => launchPortal(activeWorkspaceAction.target)}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      <Shield className="h-4 w-4" />
                      <span>{activeWorkspaceAction.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOutAction}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[8px] thdr-btn-steel font-ui-thdr font-bold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      <LogOut className="h-4 w-4 text-[#4DA3FF]" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleLoginAction}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[8px] thdr-btn-electric font-ui-thdr font-bold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-60"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{authBusy ? 'Signing In...' : 'Team & Contractor Login'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAiEstimator}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[8px] thdr-btn-steel font-ui-thdr font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  <CalendarCheck className="h-4 w-4 text-[#4DA3FF]" />
                  <span>Get an Estimate</span>
                </button>
              </div>

              {/* Website Navigation */}
              <div className="space-y-1.5">
                <p className="font-ui-thdr text-[11px] font-bold uppercase tracking-[0.16em] text-[#4DA3FF]">
                  Website Navigation
                </p>
                <div className="divide-y divide-[#2A4E7D]/60 border-y border-[#2A4E7D]/60">
                  {topNavItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.action}
                      className="w-full py-3 text-left font-display-thdr text-base font-bold text-white hover:text-[#4DA3FF] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => openDivisionPage('interior')}
                    className="w-full py-3 text-left font-ui-thdr text-sm font-semibold text-[#E6E6E6] hover:text-white transition-colors cursor-pointer"
                  >
                    Interior Renovations Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => openDivisionPage('exterior')}
                    className="w-full py-3 text-left font-ui-thdr text-sm font-semibold text-[#E6E6E6] hover:text-white transition-colors cursor-pointer"
                  >
                    Exterior Improvements Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickCalculator()}
                    className="w-full py-3 text-left font-ui-thdr text-sm font-semibold text-[#E6E6E6] hover:text-white transition-colors cursor-pointer"
                  >
                    Quick Calculator
                  </button>
                </div>
              </div>

              {/* Condensed Apps & Portals */}
              <div className="space-y-2">
                <p className="font-ui-thdr text-[11px] font-bold uppercase tracking-[0.16em] text-[#4DA3FF]">
                  Apps &amp; Portals
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => launchPortal('field_full')}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 text-sm font-semibold text-white hover:border-[#4DA3FF] cursor-pointer"
                  >
                    <Smartphone className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                    <span>Field App (Full)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchPortal('field_light')}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 text-sm font-semibold text-white hover:border-[#4DA3FF] cursor-pointer"
                  >
                    <HardHat className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                    <span>Field Crew (Employee Light)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchPortal('web_admin')}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 text-sm font-semibold text-white hover:border-[#4DA3FF] cursor-pointer"
                  >
                    <Building2 className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                    <span>Contractor Admin Portal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchPortal('platform_owner')}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 text-sm font-semibold text-white hover:border-[#4DA3FF] cursor-pointer"
                  >
                    <Shield className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                    <span>Platform Owner Console</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchPortal('subscribe')}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 text-sm font-semibold text-white hover:border-[#4DA3FF] cursor-pointer"
                  >
                    <Layers className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                    <span>Contractor Plans &amp; Subscribe</span>
                  </button>
                </div>
              </div>

              {/* Social & Legal */}
              <div className="pt-2 border-t border-[#2A4E7D]/60 flex flex-wrap items-center justify-between gap-3 text-xs text-[#E6E6E6]/85">
                <a
                  href={FACEBOOK_PAGE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-1.5 text-[#4DA3FF] hover:text-white font-semibold"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Facebook Page</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setMode('privacy_policy');
                  }}
                  className="hover:text-white font-semibold cursor-pointer"
                >
                  Privacy Policy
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

                  {/* Owner Operator, Service Area, Phone & Facebook Card */}
                  <div className="thdr-surface-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                      <div className="inline-flex items-center gap-1.5 font-ui-thdr font-semibold text-white">
                        <UserCheck className="h-4 w-4 text-[#0078FF] shrink-0" />
                        <span>David Anthony, Owner/Operator</span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 font-ui-thdr font-semibold text-[#E6E6E6]">
                        <MapPin className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                        <span>Serving {effectiveServiceArea}</span>
                      </div>
                      <a
                        href={`tel:${effectivePhoneClean}`}
                        className="inline-flex items-center gap-1.5 font-ui-thdr font-semibold text-[#E6E6E6] hover:text-white transition-colors"
                      >
                        <Phone className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                        <span className="font-mono-num font-bold text-white">
                          {effectivePhone}
                        </span>
                      </a>
                    </div>
                    <a
                      href="https://www.facebook.com/thehousedrhomeimprovement"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 font-ui-thdr font-semibold text-[#4DA3FF] hover:text-white transition-colors"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                        className="h-4 w-4 text-[#0078FF] shrink-0"
                      >
                        <path d="M22 12.06C22 6.504 17.523 2 12 2S2 6.504 2 12.06c0 5.022 3.657 9.184 8.438 9.94v-7.03H7.898v-2.91h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.775-1.63 1.57v1.887h2.773l-.443 2.91h-2.33V22c4.78-.756 8.437-4.918 8.437-9.94z" />
                      </svg>
                      <span>Facebook · The House Doctor Home Improvement</span>
                    </a>
                  </div>

                  {/* Step 1: Selectable Interior Renovations & Exterior Improvements Gateway Cards */}
                  <div id="services" className="scroll-mt-4 pt-8 md:pt-12">
                    <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <p
                          className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em]"
                          style={{ color: palette.brandHighlight }}
                        >
                          Explore Our Services
                        </p>
                        <h2
                          className="mt-1 font-display-thdr text-2xl sm:text-3xl font-bold uppercase tracking-tight"
                          style={{ color: palette.textPrimary }}
                        >
                          Interior Renovations &amp; Exterior Improvements
                        </h2>
                      </div>
                      <p className="text-xs sm:text-sm font-medium" style={{ color: palette.textMuted }}>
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
                          <div data-on-dark="true" className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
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
                          <div data-on-dark="true" className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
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
                className="scroll-mt-4 py-14 md:py-20 thdr-blueprint-grid border-b"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.62),
                  borderColor: palette.outline,
                }}
              >
                <div className="max-w-[1160px] mx-auto px-4 sm:px-6 md:px-8 space-y-8">
                  <div className="space-y-2.5">
                    <p
                      className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em]"
                      style={{ color: palette.brandHighlight }}
                    >
                      AI &amp; Self-Service Estimator
                    </p>
                    <h2
                      className="font-display-thdr font-bold uppercase leading-[1.02] tracking-tight [text-wrap:balance]"
                      style={{
                        fontSize: 'clamp(1.8rem, 3.6vw, 3rem)',
                        color: palette.textPrimary,
                      }}
                    >
                      What Will Your{' '}
                      <span style={{ color: palette.brandHighlight }}>Project Cost?</span>
                    </h2>
                    <p
                      className="text-sm sm:text-base font-medium max-w-2xl"
                      style={{ color: palette.textMuted }}
                    >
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
                className="scroll-mt-20 py-16 md:py-24 border-b"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.55),
                  borderColor: palette.outline,
                }}
              >
                <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 space-y-8">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div className="space-y-2">
                      <p
                        className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em]"
                        style={{ color: palette.brandHighlight }}
                      >
                        Project Photo Folders
                      </p>
                      <h2
                        className="font-display-thdr font-bold uppercase leading-tight tracking-tight"
                        style={{
                          fontSize: 'clamp(1.75rem, 3.3vw, 2.75rem)',
                          color: palette.textPrimary,
                        }}
                      >
                        Built With{' '}
                        <span style={{ color: palette.brandHighlight }}>
                          Blueprint Precision.
                        </span>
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
                              <div data-on-dark="true" className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-semibold">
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
                className="scroll-mt-20 py-16 md:py-24 thdr-blueprint-grid border-b"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.62),
                  borderColor: palette.outline,
                }}
              >
                <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-6 space-y-5">
                      <p
                        className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.2em]"
                        style={{ color: palette.brandHighlight }}
                      >
                        About {publicProfile.companyName}
                      </p>
                      <h2
                        className="font-display-thdr font-bold uppercase leading-tight tracking-tight"
                        style={{
                          fontSize: 'clamp(1.75rem, 3.3vw, 2.75rem)',
                          color: palette.textPrimary,
                        }}
                      >
                        The Right Prescription{' '}
                        <span style={{ color: palette.brandHighlight }}>
                          From Takeoff to Finish.
                        </span>
                      </h2>
                      <p
                        className="text-sm sm:text-base leading-relaxed"
                        style={{ color: palette.textMuted }}
                      >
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

              {/* Full-Width Scheme-Matched CTA Banner */}
              <section
                className="relative thdr-blueprint-grid py-16 md:py-24 text-center overflow-hidden border-b"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.92),
                  borderColor: palette.outline,
                }}
              >
                <div className="max-w-[1040px] mx-auto px-5 md:px-8 space-y-5">
                  <p
                    className="font-ui-thdr text-xs font-semibold uppercase tracking-[0.22em]"
                    style={{ color: palette.brandHighlight }}
                  >
                    {publicProfile.companyName}
                  </p>
                  <h2
                    className="font-display-thdr font-black uppercase leading-[0.98] tracking-tight [text-wrap:balance]"
                    style={{
                      fontSize: 'clamp(2rem, 4.6vw, 3.85rem)',
                      color: palette.textPrimary,
                    }}
                  >
                    Ready to Upgrade{' '}
                    <span style={{ color: palette.brandHighlight }}>Your Home?</span>
                  </h2>
                  <p
                    className="text-base md:text-lg max-w-xl mx-auto leading-relaxed"
                    style={{ color: palette.textMuted }}
                  >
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

        {/* Deep Blueprint Footer (Condensed Navigation, Portals & Login Directory) */}
        <footer className="bg-[#08172E] text-white pt-16 pb-10 border-t border-[#0078FF]/45">
          <div className="max-w-[1360px] mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#2A4E7D]">
              <div className="md:col-span-4 space-y-3">
                <button
                  type="button"
                  onClick={() => navigateHomeAndScroll('hero', 'home')}
                  className="inline-flex items-center gap-3 font-display-thdr font-extrabold text-2xl text-white hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {footerLogoMode === 'wide_logo' ? (
                    <img
                      src={resolvedWideLogoUrl}
                      alt={publicProfile.companyName}
                      className="h-16 w-auto max-w-[260px] object-contain bg-transparent drop-shadow-[0_0_12px_rgba(77,163,255,0.42)]"
                    />
                  ) : footerLogoMode === 'emblem_and_text' ? (
                    <>
                      <img
                        src={resolvedEmblemUrl}
                        alt={publicProfile.companyName}
                        className="h-10 w-10 rounded-[8px] object-contain bg-transparent shrink-0"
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
                  across {effectiveServiceArea}.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-[#E6E6E6]/85">
                  <a
                    href={`tel:${effectivePhoneClean}`}
                    className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-mono-num"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#4DA3FF]" />
                    <span>{effectivePhone}</span>
                  </a>
                  <a
                    href={FACEBOOK_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#4DA3FF] hover:text-white transition-colors font-semibold"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Facebook Page</span>
                  </a>
                </div>
              </div>

              <div className="md:col-span-3 space-y-3">
                <h4 className="font-ui-thdr text-xs font-semibold text-[#4DA3FF] uppercase tracking-[0.15em]">
                  Services &amp; Divisions
                </h4>
                <ul className="space-y-2 text-sm text-[#E6E6E6]/85">
                  <li>
                    <button
                      type="button"
                      onClick={() => openDivisionPage('interior')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Interior Renovations
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openDivisionPage('exterior')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Exterior Improvements
                    </button>
                  </li>
                  {interiorFolders.slice(0, 2).map((folder) => (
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
                  {exteriorFolders.slice(0, 2).map((folder) => (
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
                  Customer Tools
                </h4>
                <ul className="space-y-2 text-sm text-[#E6E6E6]/85">
                  <li>
                    <button
                      type="button"
                      onClick={() => navigateHomeAndScroll('hero', 'home')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Home
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={openAiEstimator}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Get an Estimate
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openQuickCalculator()}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Quick Calculator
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
                      onClick={() => openContactPage()}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Contact Us
                    </button>
                  </li>
                </ul>
              </div>

              <div className="md:col-span-3 space-y-3">
                <h4 className="font-ui-thdr text-xs font-semibold text-[#4DA3FF] uppercase tracking-[0.15em]">
                  Portals &amp; Login
                </h4>
                <ul className="space-y-2 text-sm text-[#E6E6E6]/85">
                  <li>
                    <button
                      type="button"
                      onClick={() => launchPortal('field_full')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Field App (Full)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => launchPortal('field_light')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Field Crew (Employee Light)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => launchPortal('web_admin')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Contractor Admin Portal
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => launchPortal('platform_owner')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Platform Owner Console
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => launchPortal('subscribe')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Contractor Plans &amp; Subscribe
                    </button>
                  </li>
                  <li className="pt-1">
                    {user ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => launchPortal(activeWorkspaceAction.target)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] thdr-btn-electric text-xs font-bold uppercase tracking-wider cursor-pointer"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          <span>{activeWorkspaceAction.label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSignOutAction}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B] text-xs font-semibold text-[#E6E6E6] hover:border-[#4DA3FF] hover:text-white cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={handleLoginAction}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] thdr-btn-steel text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                      >
                        <LogIn className="h-3.5 w-3.5 text-[#4DA3FF]" />
                        <span>{authBusy ? 'Signing In...' : 'Team & Contractor Login'}</span>
                      </button>
                    )}
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E6E6E6]/65">
              <p>
                © {new Date().getFullYear()} {publicProfile.companyName}. All rights reserved.
              </p>
              <div className="flex flex-wrap items-center gap-4 text-[#E6E6E6]/85">
                <a
                  href={FACEBOOK_PAGE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Facebook
                </a>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setMode('privacy_policy')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
