import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import {
  ConfirmActionDialog,
  SelectablePill,
  ThdrCard,
  ThdrDangerButton,
  ThdrDropdownField,
  ThdrNumberField,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrTextField,
} from '../components/CommonComponents';
import { PriceBookItemCard } from '../components/PriceBookItemCard';
import {
  ColorHexCodec,
  PRICE_VIEW_MODE_LABELS,
  PriceBookConstants,
  PriceViewMode,
  TimeframeBenchmark,
} from '../types/models';
import { downloadTextFile, readFileAsText } from '../domain/codec';
import { EstimatorEngine } from '../domain/estimatorEngine';
import { auditCurrentPriceBookDescriptions } from '../domain/serviceDescriptionRegistry';

export const PriceBookScreen: React.FC = () => {
  const { isVerifiedContractor, canEditPriceBook } = useCloudPlatform();
  const isReadOnly = isVerifiedContractor && !canEditPriceBook;
  const {
    priceBook,
    categories,
    timeframes,
    palette,
    settings,
    pbSearch,
    setPbSearch,
    pbCategoryFilter,
    setPbCategoryFilter,
    pbViewMode,
    setPbViewMode,
    addCategory,
    renameCategory,
    updateCategoryDescription,
    deleteCategory,
    bulkUpdateCategory,
    addPriceBookItem,
    updatePriceBookItem,
    deletePriceBookItem,
    exportPriceBookJson,
    importPriceBookJson,
    resetPriceBookToSeed,
    relinkMasterDescriptions,
    addTimeframe,
    updateTimeframe,
    deleteTimeframe,
    showSnackbar,
  } = useEstimator();

  const [auditOpen, setAuditOpen] = useState(false);
  const descAudit = useMemo(() => auditCurrentPriceBookDescriptions(priceBook), [priceBook]);

  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [bulkOpenFor, setBulkOpenFor] = useState<string | null>(null);
  const [bulkUnit, setBulkUnit] = useState('');
  const [bulkHourly, setBulkHourly] = useState('');
  const [bulkBench, setBulkBench] = useState('');
  const [bulkSection, setBulkSection] = useState('');

  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemCat, setNewItemCat] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('SF');
  const [newItemBench, setNewItemBench] = useState(0);
  const [newItemSection, setNewItemSection] = useState<'Interior' | 'Exterior'>('Interior');

  const [renamingCat, setRenamingCat] = useState<{ oldName: string; value: string } | null>(
    null
  );
  const [editingDescCat, setEditingDescCat] = useState<{ name: string; value: string } | null>(
    null
  );
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<string | null>(null);
  const [confirmResetSeed, setConfirmResetSeed] = useState(false);
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null);

  // Timeframes state
  const [tfSearch, setTfSearch] = useState('');
  const [editingTf, setEditingTf] = useState<
    (Omit<TimeframeBenchmark, 'id'> & { id?: number }) | null
  >(null);
  const [confirmDeleteTf, setConfirmDeleteTf] = useState<TimeframeBenchmark | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredItems = useMemo(() => {
    const q = pbSearch.trim().toLowerCase();
    return priceBook.filter((it) => {
      if (pbCategoryFilter === PriceBookConstants.FILTER_INTERIOR) {
        if (it.marketSection !== 'Interior') return false;
      } else if (pbCategoryFilter === PriceBookConstants.FILTER_EXTERIOR) {
        if (it.marketSection !== 'Exterior') return false;
      } else if (pbCategoryFilter && it.category !== pbCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        it.item.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q) ||
        it.unit.toLowerCase().includes(q) ||
        it.scopeNotes.toLowerCase().includes(q) ||
        (it.serviceId ?? '').toLowerCase().includes(q) ||
        (it.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [priceBook, pbSearch, pbCategoryFilter]);

  const groupedCategories = useMemo(() => {
    const map = new Map<string, typeof priceBook>();
    for (const c of categories) {
      if (
        pbCategoryFilter &&
        pbCategoryFilter !== PriceBookConstants.FILTER_INTERIOR &&
        pbCategoryFilter !== PriceBookConstants.FILTER_EXTERIOR &&
        c.name !== pbCategoryFilter
      ) {
        continue;
      }
      map.set(c.name, []);
    }
    for (const it of filteredItems) {
      const list = map.get(it.category) ?? [];
      list.push(it);
      map.set(it.category, list);
    }
    return Array.from(map.entries()).filter(
      ([, items]) => items.length > 0 || (!pbSearch.trim() && pbCategoryFilter === '')
    );
  }, [categories, filteredItems, pbCategoryFilter, pbSearch]);

  const suggestions = useMemo(() => {
    const q = pbSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    return priceBook
      .filter((it) => it.item.toLowerCase().includes(q))
      .slice(0, 6);
  }, [priceBook, pbSearch]);

  const filteredTimeframes = useMemo(() => {
    const q = tfSearch.trim().toLowerCase();
    if (!q) return timeframes;
    return timeframes.filter(
      (tf) =>
        tf.projectType.toLowerCase().includes(q) ||
        tf.category.toLowerCase().includes(q) ||
        tf.typicalScope.toLowerCase().includes(q) ||
        tf.notes.toLowerCase().includes(q)
    );
  }, [timeframes, tfSearch]);

  const handleExport = () => {
    const json = exportPriceBookJson();
    downloadTextFile('thdr-pricebook-backup.json', json);
    showSnackbar('Downloaded Price Book JSON backup');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      setPendingImportJson(text);
    } catch {
      showSnackbar('Could not read selected backup file.');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 pb-10">
      {/* Header & Filter Controls — scrolls naturally so items below stay unobstructed */}
      <ThdrCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">Editable Price Book</h1>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: palette.textMuted }}>
              {priceBook.length} items across {categories.length} service categories · Changes
              sync immediately to Estimator.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ThdrPrimaryButton
              onClick={() => {
                setNewItemCat(categories[0]?.name ?? 'General');
                setShowAddItem(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Add Item</span>
            </ThdrPrimaryButton>
            <ThdrSecondaryButton onClick={() => setShowAddCat(true)}>
              <Plus className="h-4 w-4" />
              <span>Add Category</span>
            </ThdrSecondaryButton>
          </div>
        </div>

        {/* Search + Autocomplete */}
        <div className="mt-4 relative">
          <Search
            className="pointer-events-none absolute left-3 top-3 h-4 w-4"
            style={{ color: palette.textMuted }}
          />
          <ThdrTextField
            value={pbSearch}
            onChange={setPbSearch}
            placeholder="Search Price Book items, categories, units, or scope notes..."
            className="[&_input]:pl-9"
          />
          {suggestions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setPbSearch(s.item);
                    setOpenCategory(s.category);
                  }}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.9),
                    borderColor: palette.outlineSubtle,
                    color: palette.brandHighlight,
                  }}
                >
                  {s.item} ({EstimatorEngine.formatMoney(s.benchmarkUnitPrice, settings.currencySymbol)}/{s.unit})
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Filters & View Mode */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ThdrDropdownField
            label="Category / Market Filter"
            value={pbCategoryFilter}
            options={[
              { value: PriceBookConstants.FILTER_ALL, label: `All Categories (${priceBook.length})` },
              { value: PriceBookConstants.FILTER_INTERIOR, label: 'Interior Items Only' },
              { value: PriceBookConstants.FILTER_EXTERIOR, label: 'Exterior Items Only' },
              ...categories.map((c) => ({ value: c.name, label: c.name })),
            ]}
            onChange={setPbCategoryFilter}
          />
          <div>
            <div className="mb-1 text-xs font-bold" style={{ color: palette.textMuted }}>
              Rate Display Tier
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(PriceViewMode).map((mode) => (
                <SelectablePill
                  key={mode}
                  text={PRICE_VIEW_MODE_LABELS[mode]}
                  selected={pbViewMode === mode}
                  accentWhenSelected
                  onClick={() => setPbViewMode(mode)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Backup / Restore Row */}
        <div className="mt-4 flex flex-wrap gap-2">
          <ThdrSecondaryButton onClick={handleExport}>
            <Download className="h-4 w-4" />
            <span>Export JSON Backup</span>
          </ThdrSecondaryButton>
          {!isReadOnly && (
            <>
              <ThdrSecondaryButton onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-4 w-4" />
                <span>Import JSON Backup</span>
              </ThdrSecondaryButton>
              <ThdrSecondaryButton onClick={() => setConfirmResetSeed(true)}>
                <RotateCcw className="h-4 w-4" />
                <span>Reset Default Seed</span>
              </ThdrSecondaryButton>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </ThdrCard>

      {/* Master JSON Service Descriptions & Integrity Audit Panel */}
      <ThdrCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setAuditOpen((p) => !p)}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold">
                Service Description &amp; Master JSON Integrity
              </div>
              <div className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
                {descAudit.matchedServicesCount}/{descAudit.totalPriceBookServices} matched by{' '}
                <span className="font-mono-num">service_id</span> ·{' '}
                {descAudit.descriptionsConnectedCount} descriptions connected · Approved pricing preserved
              </div>
            </div>
            {auditOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" style={{ color: palette.brandHighlight }} />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" style={{ color: palette.brandHighlight }} />
            )}
          </button>
          {!isReadOnly && (
            <ThdrSecondaryButton
              className="!min-h-[36px] !px-3 !text-xs"
              onClick={() => relinkMasterDescriptions(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Re-Link Master JSON</span>
            </ThdrSecondaryButton>
          )}
        </div>

        {auditOpen && (
          <div
            className="mt-3 pt-3 border-t space-y-3 text-xs"
            style={{ borderColor: palette.outlineSubtle }}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div
                className="rounded-[8px] border p-2.5"
                style={{ borderColor: palette.outlineSubtle, backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.55) }}
              >
                <div className="text-[10px] font-bold uppercase" style={{ color: palette.textMuted }}>
                  Matched Services
                </div>
                <div className="text-lg font-extrabold font-mono-num" style={{ color: palette.brandHighlight }}>
                  {descAudit.matchedServicesCount} / {descAudit.totalPriceBookServices}
                </div>
              </div>
              <div
                className="rounded-[8px] border p-2.5"
                style={{ borderColor: palette.outlineSubtle, backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.55) }}
              >
                <div className="text-[10px] font-bold uppercase" style={{ color: palette.textMuted }}>
                  Connected Descriptions
                </div>
                <div className="text-lg font-extrabold font-mono-num" style={{ color: palette.brandHighlight }}>
                  {descAudit.descriptionsConnectedCount}
                </div>
              </div>
              <div
                className="rounded-[8px] border p-2.5"
                style={{ borderColor: palette.outlineSubtle, backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.55) }}
              >
                <div className="text-[10px] font-bold uppercase" style={{ color: palette.textMuted }}>
                  Missing / Unmatched
                </div>
                <div className="text-lg font-extrabold font-mono-num" style={{ color: '#FFFFFF' }}>
                  {descAudit.missingDescriptionServiceIds.length} / {descAudit.unmatchedServicesCount}
                </div>
              </div>
              <div
                className="rounded-[8px] border p-2.5"
                style={{ borderColor: palette.outlineSubtle, backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.55) }}
              >
                <div className="text-[10px] font-bold uppercase" style={{ color: palette.textMuted }}>
                  Shared Text Groups
                </div>
                <div className="text-lg font-extrabold font-mono-num" style={{ color: '#FFFFFF' }}>
                  {descAudit.duplicateDescriptionGroupsCount}
                </div>
              </div>
            </div>

            {descAudit.unmatchedServiceKeys.length > 0 && (
              <div
                className="rounded-[8px] border p-2.5"
                style={{
                  borderColor: palette.primary,
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.14),
                }}
              >
                <div className="font-extrabold uppercase tracking-wider text-[11px] mb-1">
                  Unmatched Services Flagged for Owner Review ({descAudit.unmatchedServiceKeys.length})
                </div>
                <div style={{ color: '#E6E6E6' }}>
                  {descAudit.unmatchedServiceKeys.join(', ')}
                </div>
              </div>
            )}

            {descAudit.duplicateDescriptionGroups.length > 0 && (
              <div
                className="rounded-[8px] border p-2.5 space-y-1.5"
                style={{
                  borderColor: palette.outlineSubtle,
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.55),
                }}
              >
                <div className="font-extrabold uppercase tracking-wider text-[11px]" style={{ color: palette.brandHighlight }}>
                  Shared Description Wording in Master Draft ({descAudit.duplicateDescriptionGroupsCount} groups · {descAudit.duplicateDescriptionItemsCount} services)
                </div>
                <div className="text-[11px]" style={{ color: palette.textMuted }}>
                  Each service has a unique service_id; these groups share identical template wording in the uploaded review draft and can be customized individually per item below.
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {descAudit.duplicateDescriptionGroups.map((g, idx) => (
                    <div key={idx} className="text-[11px] border-t pt-1" style={{ borderColor: palette.outlineSubtle }}>
                      <strong className="font-mono-num">{g.count} services</strong> ({g.serviceIds.slice(0, 4).join(', ')}
                      {g.serviceIds.length > 4 ? ` +${g.serviceIds.length - 4} more` : ''}):{' '}
                      <span style={{ color: palette.textMuted }}>{g.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </ThdrCard>

      {/* Collapsible Category Accordions */}
      <div className="flex flex-col gap-3">
        {groupedCategories.map(([catName, items]) => {
          const isOpen = openCategory === catName || pbSearch.trim().length > 0;
          const catMeta = categories.find((c) => c.name === catName);

          return (
            <ThdrCard key={catName}>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOpenCategory(isOpen ? null : catName)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                      color: palette.brandHighlight,
                    }}
                  >
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-base font-extrabold">{catName}</div>
                    {catMeta?.description && (
                      <div className="truncate text-xs" style={{ color: palette.textMuted }}>
                        {catMeta.description}
                      </div>
                    )}
                  </div>
                </button>
                <span
                  className="rounded-full px-2.5 py-1 text-xs font-extrabold font-mono-num shrink-0"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                    color: palette.brandHighlight,
                  }}
                >
                  {items.length} item{items.length === 1 ? '' : 's'}
                </span>
              </div>

              {isOpen && (
                <div className="mt-3.5 flex flex-col gap-3">
                  {/* Category Action Toolbar */}
                  <div className="flex flex-wrap gap-2">
                    <ThdrSecondaryButton
                      className="!min-h-[36px] !px-3 !text-xs"
                      onClick={() => {
                        setNewItemCat(catName);
                        setShowAddItem(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Subcategory</span>
                    </ThdrSecondaryButton>
                    <ThdrSecondaryButton
                      className="!min-h-[36px] !px-3 !text-xs"
                      onClick={() =>
                        setBulkOpenFor(bulkOpenFor === catName ? null : catName)
                      }
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Bulk Edit Category</span>
                    </ThdrSecondaryButton>
                    <ThdrSecondaryButton
                      className="!min-h-[36px] !px-3 !text-xs"
                      onClick={() => setRenamingCat({ oldName: catName, value: catName })}
                    >
                      <span>Rename</span>
                    </ThdrSecondaryButton>
                    <ThdrSecondaryButton
                      className="!min-h-[36px] !px-3 !text-xs"
                      onClick={() =>
                        setEditingDescCat({
                          name: catName,
                          value: catMeta?.description ?? '',
                        })
                      }
                    >
                      <span>Description</span>
                    </ThdrSecondaryButton>
                    <ThdrDangerButton
                      className="!min-h-[36px] !px-3 !text-xs ml-auto"
                      onClick={() => setConfirmDeleteCat(catName)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove Category</span>
                    </ThdrDangerButton>
                  </div>

                  {/* Category Bulk Editor */}
                  {bulkOpenFor === catName && (
                    <ThdrSubCard>
                      <div className="text-xs font-extrabold uppercase tracking-wider mb-2" style={{ color: palette.accent }}>
                        Bulk Update All {items.length} Items in {catName}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <ThdrDropdownField
                          label="Set Unit (optional)"
                          value={bulkUnit}
                          options={[
                            { value: '', label: 'Keep existing' },
                            ...PriceBookConstants.STANDARD_UNITS.map((u) => ({
                              value: u,
                              label: u,
                            })),
                          ]}
                          onChange={setBulkUnit}
                        />
                        <ThdrTextField
                          label="Hourly Rate (optional)"
                          type="number"
                          value={bulkHourly}
                          onChange={setBulkHourly}
                          placeholder="Leave blank"
                        />
                        <ThdrTextField
                          label="Benchmark Price (opt.)"
                          type="number"
                          value={bulkBench}
                          onChange={setBulkBench}
                          placeholder="Leave blank"
                        />
                        <ThdrDropdownField
                          label="Market Section (opt.)"
                          value={bulkSection}
                          options={[
                            { value: '', label: 'Keep existing' },
                            { value: 'Interior', label: 'Interior' },
                            { value: 'Exterior', label: 'Exterior' },
                          ]}
                          onChange={setBulkSection}
                        />
                      </div>
                      <div className="mt-3 flex justify-end gap-2">
                        <ThdrSecondaryButton
                          className="!min-h-[36px] !text-xs"
                          onClick={() => setBulkOpenFor(null)}
                        >
                          Cancel
                        </ThdrSecondaryButton>
                        <ThdrPrimaryButton
                          orangeAccent
                          className="!min-h-[36px] !text-xs"
                          onClick={() => {
                            bulkUpdateCategory(catName, {
                              unit: bulkUnit || undefined,
                              hourlyRate: bulkHourly ? parseFloat(bulkHourly) : null,
                              laborRate: bulkHourly ? parseFloat(bulkHourly) : null,
                              benchmarkUnitPrice: bulkBench ? parseFloat(bulkBench) : null,
                              marketSection: bulkSection || undefined,
                            });
                            setBulkUnit('');
                            setBulkHourly('');
                            setBulkBench('');
                            setBulkSection('');
                            setBulkOpenFor(null);
                          }}
                        >
                          Apply Bulk Changes
                        </ThdrPrimaryButton>
                      </div>
                    </ThdrSubCard>
                  )}

                  {/* Items List */}
                  <div className="flex flex-col gap-2">
                    {items.map((item) => (
                      <PriceBookItemCard
                        key={item.id}
                        item={item}
                        viewMode={pbViewMode}
                        readOnly={isReadOnly}
                        onUpdate={updatePriceBookItem}
                        onDelete={deletePriceBookItem}
                      />
                    ))}
                  </div>
                </div>
              )}
            </ThdrCard>
          );
        })}
      </div>

      {/* Save Price Book Confirmation Card */}
      <ThdrCard accentBorder>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-extrabold">Price Book Auto-Saved Locally</div>
            <div className="text-xs" style={{ color: palette.textMuted }}>
              All edits persist automatically in local storage. Download a JSON backup anytime
              to transfer across devices.
            </div>
          </div>
          <ThdrPrimaryButton
            orangeAccent
            onClick={() => showSnackbar(`Verified ${priceBook.length} Price Book items saved`)}
          >
            <Save className="h-4 w-4" />
            <span>Confirm Saved</span>
          </ThdrPrimaryButton>
        </div>
      </ThdrCard>

      {/* Project Timeframe Benchmarks Section */}
      <ThdrCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5" style={{ color: palette.brandHighlight }} />
            <div>
              <h2 className="text-lg font-extrabold">Project Timeframe Benchmarks</h2>
              <p className="text-xs" style={{ color: palette.textMuted }}>
                Typical crew calendar durations and low/high labor hour planning ranges.
              </p>
            </div>
          </div>
          <ThdrPrimaryButton
            onClick={() =>
              setEditingTf({
                projectType: '',
                category: 'General',
                typicalScope: '',
                crewCalendar: '2-person crew / 2-4 days',
                lowHours: 16,
                highHours: 32,
                notes: '',
              })
            }
          >
            <Plus className="h-4 w-4" />
            <span>Add Timeframe</span>
          </ThdrPrimaryButton>
        </div>

        <div className="mt-3">
          <ThdrTextField
            value={tfSearch}
            onChange={setTfSearch}
            placeholder="Filter timeframes by project type, trade, or scope..."
          />
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredTimeframes.map((tf) => (
            <ThdrSubCard key={tf.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold">{tf.projectType}</div>
                  <div className="text-xs font-bold" style={{ color: palette.brandHighlight }}>
                    {tf.category} · {tf.crewCalendar}
                  </div>
                </div>
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-extrabold font-mono-num shrink-0"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.18),
                    color: palette.accent,
                  }}
                >
                  {tf.lowHours}–{tf.highHours} hrs
                </span>
              </div>
              {tf.typicalScope && (
                <div className="mt-1.5 text-xs" style={{ color: palette.textPrimary }}>
                  <strong>Scope:</strong> {tf.typicalScope}
                </div>
              )}
              {tf.notes && (
                <div className="mt-1 text-xs" style={{ color: palette.textMuted }}>
                  {tf.notes}
                </div>
              )}
              <div className="mt-2.5 flex justify-end gap-2">
                <ThdrSecondaryButton
                  className="!min-h-[32px] !px-2.5 !py-1 !text-xs"
                  onClick={() => setEditingTf({ ...tf })}
                >
                  Edit
                </ThdrSecondaryButton>
                <ThdrDangerButton
                  className="!min-h-[32px] !px-2.5 !py-1 !text-xs"
                  onClick={() => setConfirmDeleteTf(tf)}
                >
                  Delete
                </ThdrDangerButton>
              </div>
            </ThdrSubCard>
          ))}
        </div>
      </ThdrCard>

      {/* Modals */}
      {showAddCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-md rounded-2xl p-5 shadow-2xl"
            style={{ backgroundColor: palette.surface, border: `1.5px solid ${palette.outline}` }}
          >
            <h3 className="text-lg font-extrabold">Add Service Category</h3>
            <div className="mt-3 flex flex-col gap-3">
              <ThdrTextField
                label="Category Name *"
                value={newCatName}
                onChange={setNewCatName}
                placeholder="e.g. 013 Concrete & Masonry"
              />
              <ThdrTextField
                label="Description (optional)"
                value={newCatDesc}
                onChange={setNewCatDesc}
                placeholder="Brief category description"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <ThdrSecondaryButton onClick={() => setShowAddCat(false)}>Cancel</ThdrSecondaryButton>
              <ThdrPrimaryButton
                orangeAccent
                disabled={!newCatName.trim()}
                onClick={() => {
                  addCategory(newCatName, newCatDesc);
                  setNewCatName('');
                  setNewCatDesc('');
                  setShowAddCat(false);
                }}
              >
                Add Category
              </ThdrPrimaryButton>
            </div>
          </div>
        </div>
      )}

      {showAddItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-md rounded-2xl p-5 shadow-2xl"
            style={{ backgroundColor: palette.surface, border: `1.5px solid ${palette.outline}` }}
          >
            <h3 className="text-lg font-extrabold">Add Price Book Item</h3>
            <div className="mt-3 flex flex-col gap-3">
              <ThdrDropdownField
                label="Category"
                value={newItemCat}
                options={categories.map((c) => ({ value: c.name, label: c.name }))}
                onChange={setNewItemCat}
              />
              <ThdrTextField
                label="Item / Subcategory Name *"
                value={newItemName}
                onChange={setNewItemName}
                placeholder="e.g. Custom Tile Backsplash"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <ThdrDropdownField
                  label="Unit"
                  value={newItemUnit}
                  options={PriceBookConstants.STANDARD_UNITS.map((u) => ({ value: u, label: u }))}
                  onChange={setNewItemUnit}
                />
                <ThdrNumberField
                  label="Benchmark Price"
                  value={newItemBench}
                  onChange={setNewItemBench}
                />
              </div>
              <div className="flex gap-2">
                {(['Interior', 'Exterior'] as const).map((sec) => (
                  <SelectablePill
                    key={sec}
                    text={sec}
                    selected={newItemSection === sec}
                    accentWhenSelected={sec === 'Exterior'}
                    onClick={() => setNewItemSection(sec)}
                  />
                ))}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <ThdrSecondaryButton onClick={() => setShowAddItem(false)}>Cancel</ThdrSecondaryButton>
              <ThdrPrimaryButton
                orangeAccent
                disabled={!newItemName.trim()}
                onClick={() => {
                  const hr = settings.defaultHourlyRate || 85;
                  addPriceBookItem({
                    category: newItemCat || categories[0]?.name || 'General',
                    item: newItemName.trim(),
                    unit: newItemUnit,
                    measurementBasis: 'auto',
                    marketSection: newItemSection,
                    laborRate: hr,
                    hourlyRate: hr,
                    estimatedCompletionHours: 1,
                    benchmarkLaborHoursPerUnit: newItemBench > 0 ? EstimatorEngine.round2(newItemBench / hr) : 0,
                    lowHoursPerUnit: 0,
                    highHoursPerUnit: 0,
                    benchmarkUnitPrice: newItemBench,
                    lowUnitPrice: EstimatorEngine.round2(newItemBench * 0.85),
                    highUnitPrice: EstimatorEngine.round2(newItemBench * 1.25),
                    benchmarkProductionUnitsPerLaborHour: 0,
                    crewAssumption: '1-person crew',
                    crewCount: 1,
                    minimumLaborCharge: hr,
                    standardCondition: 'Standard',
                    adjustmentEasy: 0.85,
                    adjustmentStandard: 1.0,
                    adjustmentDifficult: 1.25,
                    adjustmentVeryDifficult: 1.5,
                    scopeNotes: '',
                    materialIncluded: false,
                    equipmentIncluded: false,
                    permitsIncluded: false,
                    cleanupIncluded: 'Not specified',
                    sourceStatus: 'Custom THDR entry',
                  });
                  setNewItemName('');
                  setNewItemBench(0);
                  setShowAddItem(false);
                }}
              >
                Add Item
              </ThdrPrimaryButton>
            </div>
          </div>
        </div>
      )}

      {renamingCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-md rounded-2xl p-5 shadow-2xl"
            style={{ backgroundColor: palette.surface, border: `1.5px solid ${palette.outline}` }}
          >
            <h3 className="text-lg font-extrabold">Rename Category</h3>
            <div className="mt-3">
              <ThdrTextField
                label="New Category Name"
                value={renamingCat.value}
                onChange={(v) => setRenamingCat({ ...renamingCat, value: v })}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <ThdrSecondaryButton onClick={() => setRenamingCat(null)}>Cancel</ThdrSecondaryButton>
              <ThdrPrimaryButton
                orangeAccent
                onClick={() => {
                  renameCategory(renamingCat.oldName, renamingCat.value);
                  setRenamingCat(null);
                }}
              >
                Rename
              </ThdrPrimaryButton>
            </div>
          </div>
        </div>
      )}

      {editingDescCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-md rounded-2xl p-5 shadow-2xl"
            style={{ backgroundColor: palette.surface, border: `1.5px solid ${palette.outline}` }}
          >
            <h3 className="text-lg font-extrabold">Edit Category Description</h3>
            <div className="mt-3">
              <ThdrTextField
                label={editingDescCat.name}
                value={editingDescCat.value}
                onChange={(v) => setEditingDescCat({ ...editingDescCat, value: v })}
                multiline
                rows={3}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <ThdrSecondaryButton onClick={() => setEditingDescCat(null)}>Cancel</ThdrSecondaryButton>
              <ThdrPrimaryButton
                orangeAccent
                onClick={() => {
                  updateCategoryDescription(editingDescCat.name, editingDescCat.value);
                  setEditingDescCat(null);
                }}
              >
                Save Description
              </ThdrPrimaryButton>
            </div>
          </div>
        </div>
      )}

      {editingTf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-lg rounded-2xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: palette.surface, border: `1.5px solid ${palette.outline}` }}
          >
            <h3 className="text-lg font-extrabold">
              {editingTf.id ? 'Edit Timeframe Benchmark' : 'Add Timeframe Benchmark'}
            </h3>
            <div className="mt-3 flex flex-col gap-3">
              <ThdrTextField
                label="Project Type *"
                value={editingTf.projectType}
                onChange={(v) => setEditingTf({ ...editingTf, projectType: v })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <ThdrTextField
                  label="Category"
                  value={editingTf.category}
                  onChange={(v) => setEditingTf({ ...editingTf, category: v })}
                />
                <ThdrTextField
                  label="Crew & Calendar"
                  value={editingTf.crewCalendar}
                  onChange={(v) => setEditingTf({ ...editingTf, crewCalendar: v })}
                />
              </div>
              <ThdrTextField
                label="Typical Scope"
                value={editingTf.typicalScope}
                onChange={(v) => setEditingTf({ ...editingTf, typicalScope: v })}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <ThdrNumberField
                  label="Low Hours"
                  value={editingTf.lowHours}
                  onChange={(v) => setEditingTf({ ...editingTf, lowHours: v })}
                />
                <ThdrNumberField
                  label="High Hours"
                  value={editingTf.highHours}
                  onChange={(v) => setEditingTf({ ...editingTf, highHours: v })}
                />
              </div>
              <ThdrTextField
                label="Notes"
                value={editingTf.notes}
                onChange={(v) => setEditingTf({ ...editingTf, notes: v })}
                multiline
                rows={2}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <ThdrSecondaryButton onClick={() => setEditingTf(null)}>Cancel</ThdrSecondaryButton>
              <ThdrPrimaryButton
                orangeAccent
                disabled={!editingTf.projectType.trim()}
                onClick={() => {
                  if (editingTf.id != null) {
                    updateTimeframe(editingTf as TimeframeBenchmark);
                  } else {
                    addTimeframe(editingTf);
                  }
                  setEditingTf(null);
                }}
              >
                Save Timeframe
              </ThdrPrimaryButton>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteCat && (
        <ConfirmActionDialog
          title="Remove Service Category?"
          message={`Delete "${confirmDeleteCat}" and all Price Book items inside it?`}
          confirmText="Delete Category"
          onConfirm={() => deleteCategory(confirmDeleteCat)}
          onDismiss={() => setConfirmDeleteCat(null)}
        />
      )}

      {confirmResetSeed && (
        <ConfirmActionDialog
          title="Restore Default Price Book?"
          message="Replace your current Price Book and Timeframe Benchmarks with the built-in 300-item THDR seed?"
          confirmText="Restore Defaults"
          onConfirm={resetPriceBookToSeed}
          onDismiss={() => setConfirmResetSeed(false)}
        />
      )}

      {pendingImportJson && (
        <ConfirmActionDialog
          title="Import Price Book Backup?"
          message="Replace your current Price Book items with the selected JSON backup file?"
          confirmText="Import Backup"
          danger={false}
          onConfirm={() => {
            try {
              importPriceBookJson(pendingImportJson);
            } catch (err) {
              showSnackbar(err instanceof Error ? err.message : 'Invalid Price Book JSON file.');
            }
          }}
          onDismiss={() => setPendingImportJson(null)}
        />
      )}

      {confirmDeleteTf && (
        <ConfirmActionDialog
          title="Delete Timeframe?"
          message={`Remove "${confirmDeleteTf.projectType}" from timeframe benchmarks?`}
          confirmText="Delete"
          onConfirm={() => deleteTimeframe(confirmDeleteTf.id)}
          onDismiss={() => setConfirmDeleteTf(null)}
        />
      )}
    </div>
  );
};
