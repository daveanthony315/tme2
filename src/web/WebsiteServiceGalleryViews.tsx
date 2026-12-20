import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderOpen,
  Home,
  Image as ImageIcon,
  Layers,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trees,
  X,
} from 'lucide-react';
import { GalleryPhotoRecord, GalleryPhotoSide, PublicProfileData } from '../types/cloudModels';
import {
  DIVISION_COVERS,
  ServiceFolderDefinition,
} from '../domain/serviceGalleryCatalog';

export interface DisplayGalleryPhoto {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  isUploaded: boolean;
}

export function getPhotosForFolder(
  folder: ServiceFolderDefinition,
  uploadedPhotos: GalleryPhotoRecord[]
): DisplayGalleryPhoto[] {
  const uploaded = uploadedPhotos
    .filter((p) => p.folderId === folder.folderId && p.imageUrl)
    .map((p) => ({
      id: p.id,
      title: p.title,
      caption: p.caption,
      imageUrl: p.imageUrl,
      isUploaded: true,
    }));

  const starters = folder.starterPhotos.map((s) => ({
    id: s.id,
    title: s.title,
    caption: s.caption,
    imageUrl: s.imageUrl,
    isUploaded: false,
  }));

  return [...uploaded, ...starters];
}

// ============================================================================
// FULLSCREEN PHOTO LIGHTBOX
// ============================================================================
const PhotoLightboxModal: React.FC<{
  photos: DisplayGalleryPhoto[];
  activeIndex: number;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}> = ({ photos, activeIndex, onClose, onNavigate }) => {
  const photo = photos[activeIndex];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && photos.length > 1) {
        onNavigate((activeIndex + 1) % photos.length);
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        onNavigate((activeIndex - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, photos.length, onClose, onNavigate]);

  if (!photo) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#061124]/94 backdrop-blur-md p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={photo.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 mb-3">
        <div className="text-xs font-mono font-bold text-[#E6E6E6]">
          Photo {activeIndex + 1} of {photos.length}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo viewer"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B] text-white hover:border-[#0078FF] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative w-full max-w-5xl flex items-center justify-center">
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => onNavigate((activeIndex - 1 + photos.length) % photos.length)}
            className="absolute left-2 sm:left-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B]/90 text-white hover:border-[#0078FF] hover:bg-[#0078FF] cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <img
          src={photo.imageUrl}
          alt={photo.title}
          className="max-h-[72vh] w-auto max-w-full rounded-[10px] border border-[#2A4E7D] object-contain shadow-2xl"
        />

        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => onNavigate((activeIndex + 1) % photos.length)}
            className="absolute right-2 sm:right-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B]/90 text-white hover:border-[#0078FF] hover:bg-[#0078FF] cursor-pointer transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="mt-4 w-full max-w-3xl text-center space-y-1">
        <h3 className="font-display-thdr text-base sm:text-lg font-bold text-white">
          {photo.title}
        </h3>
        {photo.caption && (
          <p className="text-xs sm:text-sm text-[#E6E6E6]/85 leading-relaxed">{photo.caption}</p>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// DEDICATED FULL-PAGE: INTERIOR OR EXTERIOR DIVISION SERVICES & FOLDERS
// ============================================================================
export const DivisionServicesPage: React.FC<{
  side: GalleryPhotoSide;
  folders: ServiceFolderDefinition[];
  uploadedPhotos: GalleryPhotoRecord[];
  companyName: string;
  onBack: () => void;
  onSwitchSide: (nextSide: GalleryPhotoSide) => void;
  onSelectFolder: (folderId: string) => void;
  onOpenQuickCalc: (folderId?: string) => void;
  onOpenEstimate: (serviceLabel?: string) => void;
}> = ({
  side,
  folders,
  uploadedPhotos,
  companyName,
  onBack,
  onSwitchSide,
  onSelectFolder,
  onOpenQuickCalc,
  onOpenEstimate,
}) => {
  const isInterior = side === 'interior';
  const sideFolders = useMemo(
    () => folders.filter((f) => f.side === side),
    [folders, side]
  );

  const totalPhotosInDivision = useMemo(
    () =>
      sideFolders.reduce(
        (sum, folder) => sum + getPhotosForFolder(folder, uploadedPhotos).length,
        0
      ),
    [sideFolders, uploadedPhotos]
  );

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 pb-10 space-y-7">
      {/* Locked Top Breadcrumb & Division Switcher Bar */}
      <div className="lg:sticky lg:top-0 lg:z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#08172E]/94 backdrop-blur-md border-b border-[#2A4E7D]/85 shadow-[0_6px_18px_rgba(6,17,36,0.42)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-white text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4 text-[#4DA3FF]" />
            <span>Back</span>
          </button>
          <div className="text-xs font-semibold text-[#E6E6E6]/85 truncate">
            Home <span className="opacity-50 mx-1">/</span> Services{' '}
            <span className="opacity-50 mx-1">/</span>{' '}
            <span className="text-white font-bold">
              {isInterior ? 'Interior Renovations' : 'Exterior Renovations'}
            </span>
          </div>
        </div>

        {/* Quick Division Switcher */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSwitchSide('interior')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] font-nav-thdr text-xs font-semibold border transition-all cursor-pointer ${
              isInterior
                ? 'thdr-tab-electric'
                : 'bg-[#0B1F3B]/80 border-[#2A4E7D] text-[#E6E6E6] hover:border-[#0078FF]'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span>Interior</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchSide('exterior')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] font-nav-thdr text-xs font-semibold border transition-all cursor-pointer ${
              !isInterior
                ? 'thdr-tab-electric'
                : 'bg-[#0B1F3B]/80 border-[#2A4E7D] text-[#E6E6E6] hover:border-[#0078FF]'
            }`}
          >
            <Trees className="h-3.5 w-3.5" />
            <span>Exterior</span>
          </button>
        </div>
      </div>

      {/* Division Hero & Educational Intro Card */}
      <div className="thdr-top-card rounded-[10px] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 relative bg-[#08172E]/70 min-h-[220px]">
          <img
            src={DIVISION_COVERS[side]}
            alt={isInterior ? 'Interior Renovations Showcase' : 'Exterior Renovations Showcase'}
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08172E]/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#08172E]/65"
          />
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <p className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
              {isInterior ? 'Interior Division' : 'Exterior Division'} · {sideFolders.length}{' '}
              Service Folders · {totalPhotosInDivision} Showcase Photos
            </p>
            <h1 className="font-display-thdr text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
              {isInterior ? 'Interior Renovations' : 'Exterior Improvements'}
            </h1>
            <p className="text-sm sm:text-base text-[#E6E6E6]/90 leading-relaxed">
              {isInterior
                ? `${companyName} handles complete interior remodeling—from kitchens, bathrooms, bedrooms, and basements to precision drywall, flooring, tile, cabinetry, and trim carpentry. Select any service folder below to read what is included and browse its dedicated project photo gallery.`
                : `Protect and elevate your home’s exterior envelope with code-built decks, porches, fencing, fiber-cement or vinyl siding, architectural roofing, and exterior doors and windows. Select any service folder below to explore details and photos.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenQuickCalc(sideFolders[0]?.folderId)}
              className="min-h-[46px] inline-flex items-center gap-2 px-5 py-3 rounded-[8px] thdr-btn-steel font-nav-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Calculator className="h-4 w-4 text-[#4DA3FF]" />
              <span>Quick Calculator</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenEstimate(isInterior ? 'Interior Renovation' : 'Exterior Improvement')
              }
              className="min-h-[46px] inline-flex items-center gap-2 px-5 py-3 rounded-[8px] thdr-btn-electric font-nav-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
            >
              <CalendarCheck className="h-4 w-4" />
              <span>Get an Estimate</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Clickable Service Category Folder Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.18em] text-[#4DA3FF]">
              Select a Service Folder
            </p>
            <h2 className="font-display-thdr text-xl sm:text-2xl font-bold uppercase text-white mt-0.5">
              {isInterior ? 'Interior Services & Photo Folders' : 'Exterior Services & Photo Folders'}
            </h2>
          </div>
          <p className="text-xs text-[#E6E6E6]/80 font-semibold">
            Tap any folder to view full scope info and project photos
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {sideFolders.map((folder) => {
            const folderPhotos = getPhotosForFolder(folder, uploadedPhotos);
            const coverUrl = folderPhotos[0]?.imageUrl || folder.coverImageUrl;
            return (
              <button
                key={folder.folderId}
                type="button"
                onClick={() => onSelectFolder(folder.folderId)}
                className="group text-left rounded-[10px] overflow-hidden thdr-surface-card thdr-surface-card-hover flex flex-col cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#08172E]">
                  <img
                    src={coverUrl}
                    alt={folder.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#08172E]/92 to-transparent"
                  />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-bold text-[#E6E6E6]">
                    <span className="inline-flex items-center gap-1">
                      <FolderOpen className="h-3.5 w-3.5 text-[#4DA3FF]" />
                      <span className="font-mono">
                        {folderPhotos.length} {folderPhotos.length === 1 ? 'photo' : 'photos'}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#4DA3FF] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="font-nav-thdr text-sm sm:text-base font-semibold text-white group-hover:text-[#4DA3FF] transition-colors">
                      {folder.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#E6E6E6]/78 leading-snug line-clamp-2">
                      {folder.shortTagline}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#2A4E7D]/70 font-nav-thdr text-[11px] font-semibold text-[#4DA3FF] group-hover:text-white transition-colors">
                    Open Guide &amp; Gallery
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// DEDICATED FULL-PAGE: INDIVIDUAL SERVICE DETAIL & PHOTO GALLERY FOLDER
// ============================================================================
export const ServiceFolderDetailPage: React.FC<{
  folder: ServiceFolderDefinition;
  allFolders: ServiceFolderDefinition[];
  uploadedPhotos: GalleryPhotoRecord[];
  onBackToDivision: (side: GalleryPhotoSide) => void;
  onBackToHome: () => void;
  onSelectSiblingFolder: (folderId: string) => void;
  onOpenQuickCalc: (folderId: string) => void;
  onOpenEstimate: (serviceLabel: string) => void;
  onOpenFullEstimator: (estimatorCategoryId: string) => void;
}> = ({
  folder,
  allFolders,
  uploadedPhotos,
  onBackToDivision,
  onBackToHome,
  onSelectSiblingFolder,
  onOpenQuickCalc,
  onOpenEstimate,
  onOpenFullEstimator,
}) => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const photos = useMemo(
    () => getPhotosForFolder(folder, uploadedPhotos),
    [folder, uploadedPhotos]
  );

  const siblingFolders = useMemo(
    () =>
      allFolders.filter((f) => f.side === folder.side && f.folderId !== folder.folderId).slice(0, 6),
    [allFolders, folder.side, folder.folderId]
  );

  const divisionTitle =
    folder.side === 'interior' ? 'Interior Renovations' : 'Exterior Improvements';

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 pb-10 space-y-8">
      {/* Locked Top Back, Breadcrumb & Quick Action Bar */}
      <div className="lg:sticky lg:top-0 lg:z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#08172E]/94 backdrop-blur-md border-b border-[#2A4E7D]/85 shadow-[0_6px_18px_rgba(6,17,36,0.42)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onBackToDivision(folder.side)}
            className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-white text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4 text-[#4DA3FF]" />
            <span>Back to {folder.side === 'interior' ? 'Interior' : 'Exterior'}</span>
          </button>

          <div className="text-xs font-semibold text-[#E6E6E6]/85 truncate">
            <button
              type="button"
              onClick={onBackToHome}
              className="hover:text-white cursor-pointer"
            >
              Home
            </button>
            <span className="opacity-50 mx-1">/</span>
            <button
              type="button"
              onClick={() => onBackToDivision(folder.side)}
              className="hover:text-white cursor-pointer"
            >
              {divisionTitle}
            </button>
            <span className="opacity-50 mx-1">/</span>
            <span className="text-white font-bold">{folder.title}</span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenQuickCalc(folder.folderId)}
            className="inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-[#E6E6E6] hover:text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5 text-[#4DA3FF]" />
            <span>Quick Calc</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenEstimate(folder.title)}
            className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] thdr-btn-electric font-nav-thdr text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            <span>Request Quote</span>
          </button>
        </div>
      </div>

      {/* Educational Service Overview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 thdr-top-card rounded-[10px] p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <p className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
              {divisionTitle} · Service Guide
            </p>
            <h1 className="font-display-thdr text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
              {folder.title}
            </h1>
            <p className="text-sm font-semibold text-[#E6E6E6]">{folder.shortTagline}</p>
          </div>

          <p className="text-sm sm:text-base text-[#E6E6E6]/90 leading-relaxed">
            {folder.overview}
          </p>

          <div className="space-y-2.5 pt-1">
            <h2 className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.16em] text-[#4DA3FF]">
              What Is Included
            </h2>
            <ul className="space-y-2">
              {folder.includedHighlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-[#E6E6E6]/92 leading-relaxed"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#0078FF] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-[#2A4E7D] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#E6E6E6]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Clock className="h-4 w-4 text-[#4DA3FF]" />
              <span>Typical Timeline: {folder.typicalTimeline}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Layers className="h-4 w-4 text-[#0078FF]" />
              <span>Trades: {folder.priceBookCategories.join(', ')}</span>
            </span>
          </div>
        </div>

        {/* Right Action Card */}
        <div className="lg:col-span-5 thdr-top-card rounded-[10px] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="aspect-[16/10] w-full rounded-[8px] overflow-hidden border border-[#2A4E7D] bg-[#08172E]">
              <img
                src={photos[0]?.imageUrl || folder.coverImageUrl}
                alt={folder.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display-thdr text-lg font-bold text-white uppercase">
                Planning a {folder.title} Project?
              </h2>
              <p className="text-xs sm:text-sm text-[#E6E6E6]/85 leading-relaxed">
                Run a 30-second ballpark in EZ Estimator Lite or send your dimensions for a
                written on-site proposal.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onOpenQuickCalc(folder.folderId)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[8px] thdr-btn-electric font-nav-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Calculator className="h-4 w-4" />
              <span>Quick Calculator for {folder.title}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEstimate(folder.title)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[8px] thdr-btn-steel font-nav-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
            >
              <CalendarCheck className="h-4 w-4 text-[#4DA3FF]" />
              <span>Request Official Quote</span>
              <ArrowRight className="h-4 w-4 text-[#4DA3FF]" />
            </button>
            <button
              type="button"
              onClick={() => onOpenFullEstimator(folder.estimatorCategoryId)}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B]/80 hover:border-[#0078FF] text-[#E6E6E6] hover:text-white font-nav-thdr text-xs font-semibold cursor-pointer transition-colors"
            >
              <span>Open Full Self-Service Estimator</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Service Photo Gallery Folder */}
      <div className="thdr-surface-card rounded-[10px] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#2A4E7D] pb-4">
          <div>
            <p className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF] flex items-center gap-1.5">
              <FolderOpen className="h-4 w-4 text-[#0078FF]" />
              <span>Service Photo Gallery Folder</span>
            </p>
            <h2 className="font-display-thdr text-xl sm:text-2xl font-bold uppercase text-white mt-1">
              {folder.title} Portfolio ({photos.length})
            </h2>
          </div>
          <p className="text-xs text-[#E6E6E6]/80 font-semibold">
            Tap any photo to inspect full screen
          </p>
        </div>

        {photos.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[#2A4E7D] bg-[#08172E]/60 p-8 sm:p-10 text-center space-y-3">
            <ImageIcon className="h-10 w-10 mx-auto text-[#4DA3FF]/75" />
            <h3 className="font-display-thdr text-base font-bold text-white uppercase">
              {folder.title} Project Photos Coming Soon
            </h3>
            <p className="text-xs sm:text-sm text-[#E6E6E6]/80 max-w-md mx-auto leading-relaxed">
              We are actively adding fresh completed {folder.title.toLowerCase()} installations to
              this folder. Request an estimate below to see recent local examples during your
              walkthrough.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {photos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group text-left rounded-[10px] overflow-hidden border border-[#2A4E7D] bg-[#08172E]/85 hover:border-[#0078FF] transition-all cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#08172E]">
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1 flex-1">
                  <div className="font-nav-thdr text-sm font-semibold text-white group-hover:text-[#4DA3FF] transition-colors">
                    {photo.title}
                  </div>
                  {photo.caption && (
                    <p className="text-xs text-[#E6E6E6]/80 leading-relaxed line-clamp-2">
                      {photo.caption}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Browse Related Folders in This Division */}
      {siblingFolders.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-nav-thdr text-sm font-semibold uppercase tracking-[0.16em] text-[#E6E6E6]">
            More {divisionTitle} Folders
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {siblingFolders.map((sib) => {
              const sibCount = getPhotosForFolder(sib, uploadedPhotos).length;
              return (
                <button
                  key={sib.folderId}
                  type="button"
                  onClick={() => onSelectSiblingFolder(sib.folderId)}
                  className="text-left rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B]/80 hover:border-[#0078FF] p-3 transition-colors cursor-pointer"
                >
                  <div className="font-nav-thdr text-xs font-semibold text-white truncate">
                    {sib.title}
                  </div>
                  <div className="text-[11px] font-mono text-[#E6E6E6]/80 mt-0.5">
                    {sibCount} {sibCount === 1 ? 'photo' : 'photos'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {lightboxIndex !== null && (
        <PhotoLightboxModal
          photos={photos}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </section>
  );
};

// ============================================================================
// DEDICATED FULL-PAGE: TOP-LEVEL PHOTO GALLERY DIRECTORY (ALL FOLDERS)
// ============================================================================
export const PhotoGalleryDirectoryPage: React.FC<{
  folders: ServiceFolderDefinition[];
  uploadedPhotos: GalleryPhotoRecord[];
  onBackHome: () => void;
  onSelectFolder: (folderId: string) => void;
  onOpenQuickCalc: () => void;
}> = ({ folders, uploadedPhotos, onBackHome, onSelectFolder, onOpenQuickCalc }) => {
  const [filter, setFilter] = useState<'all' | GalleryPhotoSide>('all');

  const filteredFolders = useMemo(
    () => (filter === 'all' ? folders : folders.filter((f) => f.side === filter)),
    [folders, filter]
  );

  const totalPhotos = useMemo(
    () =>
      folders.reduce(
        (sum, folder) => sum + getPhotosForFolder(folder, uploadedPhotos).length,
        0
      ),
    [folders, uploadedPhotos]
  );

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 pb-10 space-y-7">
      {/* Locked Gallery Navigation & Division Filter Bar */}
      <div className="lg:sticky lg:top-0 lg:z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#08172E]/94 backdrop-blur-md border-b border-[#2A4E7D]/85 shadow-[0_6px_18px_rgba(6,17,36,0.42)] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-[#4DA3FF]" />
          <span>Back to Home</span>
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['all', 'interior', 'exterior'] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-[8px] border font-nav-thdr text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'thdr-tab-electric'
                    : 'bg-[#0B1F3B]/80 border-[#2A4E7D] text-[#E6E6E6] hover:border-[#0078FF]'
                }`}
              >
                {tab === 'all' ? 'All Folders' : tab === 'interior' ? 'Interior' : 'Exterior'}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenQuickCalc}
          className="hidden sm:inline-flex min-h-[40px] items-center gap-2 px-4 py-1.5 rounded-[8px] thdr-btn-electric font-nav-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
        >
          <Calculator className="h-4 w-4" />
          <span>Quick Calculator</span>
        </button>
      </div>

      <div className="thdr-top-card rounded-[10px] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2">
          <p className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
            Project Portfolio · {filteredFolders.length} of {folders.length} Folders · {totalPhotos}{' '}
            Photos
          </p>
          <h1 className="font-display-thdr text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
            Photo Gallery by Service
          </h1>
          <p className="text-sm text-[#E6E6E6]/88 max-w-2xl leading-relaxed">
            Browse completed interior renovations and exterior improvements organized into clean
            service folders. Select any folder to view project photos and trade scope guides.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
        {filteredFolders.map((folder) => {
          const folderPhotos = getPhotosForFolder(folder, uploadedPhotos);
          const coverUrl = folderPhotos[0]?.imageUrl || folder.coverImageUrl;
          return (
            <button
              key={folder.folderId}
              type="button"
              onClick={() => onSelectFolder(folder.folderId)}
              className="group text-left rounded-[10px] overflow-hidden thdr-surface-card thdr-surface-card-hover flex flex-col cursor-pointer"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#08172E]">
                <img
                  src={coverUrl}
                  alt={folder.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#08172E]/92 to-transparent"
                />
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-bold text-white">
                  <span className="font-nav-thdr uppercase tracking-wider text-[#4DA3FF]">
                    {folder.side === 'interior' ? 'Interior' : 'Exterior'}
                  </span>
                  <span className="font-mono text-[#E6E6E6]">
                    {folderPhotos.length} {folderPhotos.length === 1 ? 'photo' : 'photos'}
                  </span>
                </div>
              </div>

              <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h2 className="font-nav-thdr text-sm sm:text-base font-semibold text-white group-hover:text-[#4DA3FF] transition-colors">
                    {folder.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#E6E6E6]/78 line-clamp-2">
                    {folder.shortTagline}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#2A4E7D]/70 flex items-center justify-between font-nav-thdr text-[11px] font-semibold text-[#4DA3FF]">
                  <span>Open Folder</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

// ============================================================================
// DEDICATED FULL-PAGE: CONTACT US VIEW
// ============================================================================
export const ContactUsHeroBanner: React.FC<{
  publicProfile: PublicProfileData;
  onBackHome: () => void;
  onOpenQuickCalc: () => void;
}> = ({ publicProfile, onBackHome, onOpenQuickCalc }) => {
  const effectivePhone =
    !publicProfile.phoneDisplay ||
    publicProfile.phoneDisplay === '(315) 555-0194' ||
    publicProfile.phoneDisplay === '(315) 555-0192'
      ? '315-794-1702'
      : publicProfile.phoneDisplay;
  const effectiveServiceArea =
    !publicProfile.serviceArea ||
    publicProfile.serviceArea === 'Syracuse & Central New York'
      ? 'Utica, New York and surrounding areas'
      : publicProfile.serviceArea;
  const cleanTel = effectivePhone.replace(/[^\d+]/g, '');

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 space-y-6">
      <div className="lg:sticky lg:top-0 lg:z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#08172E]/94 backdrop-blur-md border-b border-[#2A4E7D]/85 shadow-[0_6px_18px_rgba(6,17,36,0.42)] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-[#4DA3FF]" />
          <span>Back to Home</span>
        </button>

        <button
          type="button"
          onClick={onOpenQuickCalc}
          className="inline-flex min-h-[40px] items-center gap-2 px-4 py-1.5 rounded-[8px] thdr-btn-electric font-nav-thdr font-semibold text-xs uppercase tracking-wider cursor-pointer"
        >
          <Calculator className="h-4 w-4" />
          <span>Quick Calculator</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <a
          href={`tel:${cleanTel}`}
          className="thdr-top-card thdr-surface-card-hover rounded-[10px] p-5 flex items-center gap-4"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/55 text-[#4DA3FF] shrink-0">
            <Phone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-wider text-[#E6E6E6]/80">
              Call or Text Directly
            </div>
            <div className="font-mono text-base font-bold text-white truncate">
              {effectivePhone}
            </div>
          </div>
        </a>

        <a
          href={`mailto:${publicProfile.emailDisplay}`}
          className="thdr-top-card thdr-surface-card-hover rounded-[10px] p-5 flex items-center gap-4"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/55 text-[#4DA3FF] shrink-0">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-wider text-[#E6E6E6]/80">
              Email Estimates Desk
            </div>
            <div className="text-sm font-bold text-white truncate">
              {publicProfile.emailDisplay}
            </div>
          </div>
        </a>

        <div className="thdr-top-card rounded-[10px] p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/55 text-[#4DA3FF] shrink-0">
            <MapPin className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-wider text-[#E6E6E6]/80">
              Service Coverage
            </div>
            <div className="text-sm font-bold text-white truncate">
              {effectiveServiceArea}
            </div>
            <div className="text-[11px] text-[#E6E6E6]/80 flex items-center gap-1 mt-0.5">
              <ShieldCheck className="h-3 w-3 text-[#4DA3FF]" />
              <span>Written Proposals · On-Site Walkthroughs</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
