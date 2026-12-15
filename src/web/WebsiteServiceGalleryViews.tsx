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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#030916]/94 backdrop-blur-md p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={photo.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 mb-3">
        <div className="text-xs font-mono font-bold text-[#8CCBFF]">
          Photo {activeIndex + 1} of {photos.length}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo viewer"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#244675] bg-[#0B1F45] text-white hover:border-[#16A8FF] cursor-pointer"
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
            className="absolute left-2 sm:left-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#244675] bg-[#071329]/85 text-white hover:border-[#16A8FF] hover:bg-[#075BFF] cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <img
          src={photo.imageUrl}
          alt={photo.title}
          className="max-h-[72vh] w-auto max-w-full rounded-2xl border border-[#244675] object-contain shadow-2xl"
        />

        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => onNavigate((activeIndex + 1) % photos.length)}
            className="absolute right-2 sm:right-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#244675] bg-[#071329]/85 text-white hover:border-[#16A8FF] hover:bg-[#075BFF] cursor-pointer transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="mt-4 w-full max-w-3xl text-center space-y-1">
        <h3 className="font-display-thdr text-base sm:text-lg font-extrabold text-white">
          {photo.title}
        </h3>
        {photo.caption && (
          <p className="text-xs sm:text-sm text-[#EAF2FF]/85 leading-relaxed">{photo.caption}</p>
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
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#071329]/92 backdrop-blur-md border-b border-[#244675]/85 shadow-[0_6px_18px_rgba(3,10,24,0.38)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-xl border border-[#244675] bg-[#0B1F45]/85 hover:border-[#16A8FF] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4 text-[#16A8FF]" />
            <span>Back</span>
          </button>
          <div className="text-xs font-semibold text-[#8CCBFF] truncate">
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
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              isInterior
                ? 'bg-[#075BFF] border-[#16A8FF] text-white'
                : 'bg-[#0B1F45]/75 border-[#244675] text-[#8CCBFF] hover:border-[#16A8FF]'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span>Interior</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchSide('exterior')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              !isInterior
                ? 'bg-[#075BFF] border-[#16A8FF] text-white'
                : 'bg-[#0B1F45]/75 border-[#244675] text-[#8CCBFF] hover:border-[#16A8FF]'
            }`}
          >
            <Trees className="h-3.5 w-3.5" />
            <span>Exterior</span>
          </button>
        </div>
      </div>

      {/* Division Hero & Educational Intro Card */}
      <div className="thdr-top-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 relative bg-[#071329]/70 min-h-[220px]">
          <img
            src={DIVISION_COVERS[side]}
            alt={isInterior ? 'Interior Renovations Showcase' : 'Exterior Renovations Showcase'}
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071329]/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#071329]/60"
          />
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#FF8A24]">
              {isInterior ? 'Interior Division' : 'Exterior Division'} · {sideFolders.length}{' '}
              Service Folders · {totalPhotosInDivision} Showcase Photos
            </p>
            <h1 className="font-display-thdr text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
              {isInterior ? 'Interior Renovations' : 'Exterior Improvements'}
            </h1>
            <p className="text-sm sm:text-base text-[#EAF2FF]/88 leading-relaxed">
              {isInterior
                ? `${companyName} handles complete interior remodeling—from kitchens, bathrooms, bedrooms, and basements to precision drywall, flooring, tile, cabinetry, and trim carpentry. Select any service folder below to read what is included and browse its dedicated project photo gallery.`
                : `Protect and elevate your home’s exterior envelope with code-built decks, porches, fencing, fiber-cement or vinyl siding, architectural roofing, and exterior doors and windows. Select any service folder below to explore details and photos.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenQuickCalc(sideFolders[0]?.folderId)}
              className="min-h-[46px] inline-flex items-center gap-2 px-5 py-3 rounded-xl thdr-btn-electric font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Calculator className="h-4 w-4" />
              <span>Quick Calculator</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenEstimate(isInterior ? 'Interior Renovation' : 'Exterior Improvement')
              }
              className="min-h-[46px] inline-flex items-center gap-2 px-5 py-3 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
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
            <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.18em] text-[#16A8FF]">
              Select a Service Folder
            </p>
            <h2 className="font-display-thdr text-xl sm:text-2xl font-extrabold uppercase text-white mt-0.5">
              {isInterior ? 'Interior Services & Photo Folders' : 'Exterior Services & Photo Folders'}
            </h2>
          </div>
          <p className="text-xs text-[#8CCBFF] font-semibold">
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
                className="group text-left rounded-2xl overflow-hidden thdr-surface-card thdr-surface-card-hover flex flex-col cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#071329]">
                  <img
                    src={coverUrl}
                    alt={folder.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#071329]/90 to-transparent"
                  />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-bold text-[#EAF2FF]">
                    <span className="inline-flex items-center gap-1">
                      <FolderOpen className="h-3.5 w-3.5 text-[#FF8A24]" />
                      <span className="font-mono">
                        {folderPhotos.length} {folderPhotos.length === 1 ? 'photo' : 'photos'}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#16A8FF] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="font-display-thdr text-sm sm:text-base font-extrabold text-white group-hover:text-[#16A8FF] transition-colors">
                      {folder.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#EAF2FF]/75 leading-snug line-clamp-2">
                      {folder.shortTagline}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#244675]/70 text-[11px] font-bold text-[#8CCBFF] group-hover:text-white transition-colors">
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
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#071329]/92 backdrop-blur-md border-b border-[#244675]/85 shadow-[0_6px_18px_rgba(3,10,24,0.38)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onBackToDivision(folder.side)}
            className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-xl border border-[#244675] bg-[#0B1F45]/85 hover:border-[#16A8FF] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4 text-[#16A8FF]" />
            <span>Back to {folder.side === 'interior' ? 'Interior' : 'Exterior'}</span>
          </button>

          <div className="text-xs font-semibold text-[#8CCBFF] truncate">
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
            className="inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#244675] bg-[#0B1F45]/85 hover:border-[#16A8FF] text-[#8CCBFF] hover:text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
          >
            <Calculator className="h-3.5 w-3.5 text-[#16A8FF]" />
            <span>Quick Calc</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenEstimate(folder.title)}
            className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 rounded-xl thdr-btn-orange text-xs font-extrabold uppercase tracking-wider cursor-pointer"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            <span>Request Quote</span>
          </button>
        </div>
      </div>

      {/* Educational Service Overview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 thdr-top-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#FF8A24]">
              {divisionTitle} · Service Guide
            </p>
            <h1 className="font-display-thdr text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
              {folder.title}
            </h1>
            <p className="text-sm font-semibold text-[#8CCBFF]">{folder.shortTagline}</p>
          </div>

          <p className="text-sm sm:text-base text-[#EAF2FF]/90 leading-relaxed">
            {folder.overview}
          </p>

          <div className="space-y-2.5 pt-1">
            <h2 className="font-display-thdr text-xs font-extrabold uppercase tracking-[0.16em] text-[#16A8FF]">
              What Is Included
            </h2>
            <ul className="space-y-2">
              {folder.includedHighlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-[#EAF2FF]/90 leading-relaxed"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#26B765] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-[#244675] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#8CCBFF]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Clock className="h-4 w-4 text-[#FF8A24]" />
              <span>Typical Timeline: {folder.typicalTimeline}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Layers className="h-4 w-4 text-[#16A8FF]" />
              <span>Trades: {folder.priceBookCategories.join(', ')}</span>
            </span>
          </div>
        </div>

        {/* Right Action Card */}
        <div className="lg:col-span-5 thdr-top-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-[#244675] bg-[#071329]">
              <img
                src={photos[0]?.imageUrl || folder.coverImageUrl}
                alt={folder.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display-thdr text-lg font-extrabold text-white">
                Planning a {folder.title} Project?
              </h2>
              <p className="text-xs sm:text-sm text-[#EAF2FF]/82 leading-relaxed">
                Run a 30-second ballpark in EZ Estimator Lite or send your dimensions for a
                written on-site proposal.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onOpenQuickCalc(folder.folderId)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl thdr-btn-electric font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Calculator className="h-4 w-4" />
              <span>Quick Calculator for {folder.title}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEstimate(folder.title)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
            >
              <CalendarCheck className="h-4 w-4" />
              <span>Request Official Quote</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenFullEstimator(folder.estimatorCategoryId)}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#244675] bg-[#0B1F45]/80 hover:border-[#16A8FF] text-[#8CCBFF] hover:text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <span>Open Full Self-Service Estimator</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Service Photo Gallery Folder */}
      <div className="thdr-surface-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#244675] pb-4">
          <div>
            <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#16A8FF] flex items-center gap-1.5">
              <FolderOpen className="h-4 w-4 text-[#FF8A24]" />
              <span>Service Photo Gallery Folder</span>
            </p>
            <h2 className="font-display-thdr text-xl sm:text-2xl font-extrabold uppercase text-white mt-1">
              {folder.title} Portfolio ({photos.length})
            </h2>
          </div>
          <p className="text-xs text-[#8CCBFF] font-semibold">
            Tap any photo to inspect full screen
          </p>
        </div>

        {photos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#244675] bg-[#071329]/55 p-8 sm:p-10 text-center space-y-3">
            <ImageIcon className="h-10 w-10 mx-auto text-[#16A8FF]/70" />
            <h3 className="font-display-thdr text-base font-extrabold text-white">
              {folder.title} Project Photos Coming Soon
            </h3>
            <p className="text-xs sm:text-sm text-[#EAF2FF]/75 max-w-md mx-auto leading-relaxed">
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
                className="group text-left rounded-2xl overflow-hidden border border-[#244675] bg-[#071329]/80 hover:border-[#16A8FF] transition-all cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#071329]">
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1 flex-1">
                  <div className="font-display-thdr text-sm font-extrabold text-white group-hover:text-[#16A8FF] transition-colors">
                    {photo.title}
                  </div>
                  {photo.caption && (
                    <p className="text-xs text-[#EAF2FF]/78 leading-relaxed line-clamp-2">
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
          <h3 className="font-display-thdr text-sm font-extrabold uppercase tracking-[0.16em] text-[#8CCBFF]">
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
                  className="text-left rounded-xl border border-[#244675] bg-[#0B1F45]/75 hover:border-[#16A8FF] p-3 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-extrabold text-white truncate">{sib.title}</div>
                  <div className="text-[11px] font-mono text-[#8CCBFF] mt-0.5">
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
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#071329]/92 backdrop-blur-md border-b border-[#244675]/85 shadow-[0_6px_18px_rgba(3,10,24,0.38)] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-xl border border-[#244675] bg-[#0B1F45]/85 hover:border-[#16A8FF] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-[#16A8FF]" />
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
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-extrabold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-[#075BFF] border-[#16A8FF] text-white'
                    : 'bg-[#0B1F45]/75 border-[#244675] text-[#8CCBFF] hover:border-[#16A8FF]'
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
          className="hidden sm:inline-flex min-h-[40px] items-center gap-2 px-4 py-1.5 rounded-xl thdr-btn-electric font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
        >
          <Calculator className="h-4 w-4" />
          <span>Quick Calculator</span>
        </button>
      </div>

      <div className="thdr-top-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2">
          <p className="font-display-thdr text-xs font-bold uppercase tracking-[0.2em] text-[#FF8A24]">
            Project Portfolio · {filteredFolders.length} of {folders.length} Folders · {totalPhotos}{' '}
            Photos
          </p>
          <h1 className="font-display-thdr text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
            Photo Gallery by Service
          </h1>
          <p className="text-sm text-[#EAF2FF]/85 max-w-2xl leading-relaxed">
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
              className="group text-left rounded-2xl overflow-hidden thdr-surface-card thdr-surface-card-hover flex flex-col cursor-pointer"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#071329]">
                <img
                  src={coverUrl}
                  alt={folder.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#071329]/90 to-transparent"
                />
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-bold text-white">
                  <span className="uppercase tracking-wider text-[#FF8A24]">
                    {folder.side === 'interior' ? 'Interior' : 'Exterior'}
                  </span>
                  <span className="font-mono text-[#EAF2FF]">
                    {folderPhotos.length} {folderPhotos.length === 1 ? 'photo' : 'photos'}
                  </span>
                </div>
              </div>

              <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h2 className="font-display-thdr text-sm sm:text-base font-extrabold text-white group-hover:text-[#16A8FF] transition-colors">
                    {folder.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#EAF2FF]/75 line-clamp-2">
                    {folder.shortTagline}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#244675]/70 flex items-center justify-between text-[11px] font-bold text-[#16A8FF]">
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
  const cleanTel = publicProfile.phoneDisplay.replace(/[^\d+]/g, '');

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-8 space-y-6">
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 bg-[#071329]/92 backdrop-blur-md border-b border-[#244675]/85 shadow-[0_6px_18px_rgba(3,10,24,0.38)] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 rounded-xl border border-[#244675] bg-[#0B1F45]/85 hover:border-[#16A8FF] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-[#16A8FF]" />
          <span>Back to Home</span>
        </button>

        <button
          type="button"
          onClick={onOpenQuickCalc}
          className="inline-flex min-h-[40px] items-center gap-2 px-4 py-1.5 rounded-xl thdr-btn-electric font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
        >
          <Calculator className="h-4 w-4" />
          <span>Quick Calculator</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <a
          href={`tel:${cleanTel}`}
          className="thdr-top-card thdr-surface-card-hover rounded-2xl p-5 flex items-center gap-4"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#075BFF]/20 border border-[#16A8FF]/50 text-[#16A8FF] shrink-0">
            <Phone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8CCBFF]">
              Call or Text Directly
            </div>
            <div className="font-mono text-base font-extrabold text-white truncate">
              {publicProfile.phoneDisplay}
            </div>
          </div>
        </a>

        <a
          href={`mailto:${publicProfile.emailDisplay}`}
          className="thdr-top-card thdr-surface-card-hover rounded-2xl p-5 flex items-center gap-4"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FF8A24]/20 border border-[#FF8A24]/50 text-[#FF8A24] shrink-0">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8CCBFF]">
              Email Estimates Desk
            </div>
            <div className="text-sm font-extrabold text-white truncate">
              {publicProfile.emailDisplay}
            </div>
          </div>
        </a>

        <div className="thdr-top-card rounded-2xl p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#26B765]/20 border border-[#26B765]/50 text-[#26B765] shrink-0">
            <MapPin className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8CCBFF]">
              Service Coverage
            </div>
            <div className="text-sm font-extrabold text-white truncate">
              {publicProfile.serviceArea}
            </div>
            <div className="text-[11px] text-[#EAF2FF]/75 flex items-center gap-1 mt-0.5">
              <ShieldCheck className="h-3 w-3 text-[#26B765]" />
              <span>Written Proposals · On-Site Walkthroughs</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
