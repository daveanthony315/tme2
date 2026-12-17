import React, { useMemo, useRef, useState } from 'react';
import { FolderOpen, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { GalleryPhotoSide } from '../../types/cloudModels';
import {
  buildServiceFolders,
  compressGalleryImageFile,
} from '../../domain/serviceGalleryCatalog';

export const ServiceGalleryManager: React.FC = () => {
  const { galleryPhotos, addGalleryPhoto, deleteGalleryPhoto, isAdmin } = useCloudPlatform();
  const { priceBook, showSnackbar } = useEstimator();

  const folders = useMemo(() => buildServiceFolders(priceBook), [priceBook]);
  const [selectedSide, setSelectedSide] = useState<GalleryPhotoSide>('interior');

  const sideFolders = useMemo(
    () => folders.filter((f) => f.side === selectedSide),
    [folders, selectedSide]
  );

  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    () => folders.find((f) => f.side === 'interior')?.folderId ?? 'kitchens'
  );

  const activeFolder = useMemo(
    () =>
      sideFolders.find((f) => f.folderId === selectedFolderId) ||
      sideFolders[0] ||
      folders[0],
    [sideFolders, selectedFolderId, folders]
  );

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const folderUploadedPhotos = useMemo(
    () => galleryPhotos.filter((p) => p.folderId === activeFolder?.folderId),
    [galleryPhotos, activeFolder?.folderId]
  );

  const handleSideSwitch = (nextSide: GalleryPhotoSide) => {
    setSelectedSide(nextSide);
    const first = folders.find((f) => f.side === nextSide);
    if (first) setSelectedFolderId(first.folderId);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeFolder) return;

    setUploading(true);
    try {
      const compressedDataUrl = await compressGalleryImageFile(file);
      const photoTitle =
        title.trim() ||
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim() ||
        `${activeFolder.title} Project`;

      await addGalleryPhoto({
        folderId: activeFolder.folderId,
        side: activeFolder.side,
        title: photoTitle,
        caption: caption.trim(),
        imageUrl: compressedDataUrl,
      });

      setTitle('');
      setCaption('');
      showSnackbar(
        isAdmin
          ? `Uploaded photo to ${activeFolder.title} gallery & synced to website`
          : `Added photo to ${activeFolder.title} gallery locally`
      );
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : 'Unable to upload photo. Please try a smaller image.'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (photoId: string) => {
    setDeletingId(photoId);
    try {
      await deleteGalleryPhoto(photoId);
      showSnackbar('Removed photo from service gallery');
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Could not delete photo');
    } finally {
      setDeletingId(null);
    }
  };

  if (!activeFolder) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0078FF]/15 text-[#4DA3FF] shrink-0">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Website Service Photo Gallery Folders
            </h3>
            <p className="text-xs text-slate-500">
              Upload real job photos into any Interior or Exterior service folder—published live to
              your customer website.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSideSwitch('interior')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
              selectedSide === 'interior'
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Interior Folders
          </button>
          <button
            type="button"
            onClick={() => handleSideSwitch('exterior')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
              selectedSide === 'exterior'
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Exterior Folders
          </button>
        </div>
      </div>

      {/* Folder Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {sideFolders.map((folder) => {
          const uploadedCount = galleryPhotos.filter((p) => p.folderId === folder.folderId).length;
          const totalCount = uploadedCount + folder.starterPhotos.length;
          const isSelected = folder.folderId === activeFolder.folderId;
          return (
            <button
              key={folder.folderId}
              type="button"
              onClick={() => setSelectedFolderId(folder.folderId)}
              className={`rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-blue-500 bg-blue-600/15 ring-1 ring-blue-500/40'
                  : 'border-slate-200 bg-slate-50 hover:border-blue-400'
              }`}
            >
              <div className="text-xs font-extrabold text-slate-900 truncate">{folder.title}</div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {uploadedCount} uploaded · {totalCount} total
              </div>
            </button>
          );
        })}
      </div>

      {/* Upload Box for Active Folder */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-slate-900">
            Add Photo to <span className="text-blue-600">{activeFolder.title}</span> Folder
          </div>
          <span className="text-[11px] text-slate-500">
            Auto-optimized for fast mobile loading
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Photo Title (Optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. Custom ${activeFolder.title} Project`}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Short Caption / Scope Note (Optional)
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Completed in Liverpool, NY with custom trim & tile"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer transition-colors"
          >
            {uploading ? <Upload className="h-4 w-4 animate-bounce" /> : <Plus className="h-4 w-4" />}
            <span>{uploading ? 'Optimizing & Uploading...' : `Upload Photo to ${activeFolder.title}`}</span>
          </button>
          <span className="text-[11px] text-slate-500">
            Supports JPG, PNG, WebP from phone camera or desktop
          </span>
        </div>
      </div>

      {/* Uploaded Photos Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
          <span>
            Your Uploaded Photos in {activeFolder.title} ({folderUploadedPhotos.length})
          </span>
          {activeFolder.starterPhotos.length > 0 && (
            <span className="text-[11px] font-semibold text-slate-500">
              + {activeFolder.starterPhotos.length} built-in starter showcase photo
            </span>
          )}
        </div>

        {folderUploadedPhotos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center space-y-1.5">
            <ImageIcon className="h-7 w-7 mx-auto text-slate-400" />
            <p className="text-xs font-bold text-slate-700">
              No custom photos uploaded to {activeFolder.title} yet
            </p>
            <p className="text-[11px] text-slate-500">
              Upload your first project photo above—it will appear at the top of the{' '}
              {activeFolder.title} gallery folder right away.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {folderUploadedPhotos.map((photo) => (
              <div
                key={photo.id}
                className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-900">
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {photo.title}
                    </div>
                    {photo.caption && (
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                        {photo.caption}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={deletingId === photo.id}
                    onClick={() => void handleDelete(photo.id)}
                    className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#4DA3FF]/55 text-[#E6E6E6] hover:bg-[#10284B]/80 disabled:opacity-50 text-[11px] font-bold cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{deletingId === photo.id ? 'Removing...' : 'Remove'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
