import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  SelectablePill,
  ThdrCard,
  ThdrNumberField,
  ThdrPrimaryButton,
  ThdrSubCard,
  ThdrTextField,
} from './CommonComponents';
import { ServicePricingCard } from './ServicePricingCard';
import {
  ColorHexCodec,
  EstimateCatalog,
  EstimateRoom,
  EstimateSide,
  estimateSideLabel,
} from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const RoomCard: React.FC<{
  room: EstimateRoom;
  onRoomFocus?: () => void;
  onRoomCompleted?: () => void;
}> = ({ room, onRoomFocus, onRoomCompleted }) => {
  const {
    palette,
    settings,
    priceBook,
    updateRoom,
    removeRoom,
    toggleRoomExpanded,
    toggleRoomService,
  } = useEstimator();

  const hasAnyDims =
    room.lengthFt > 0 ||
    room.widthFt > 0 ||
    room.heightFt > 0 ||
    room.fenceLF > 0 ||
    room.doors > 0 ||
    room.windows > 0;

  const [dimsExpanded, setDimsExpanded] = useState(!hasAnyDims);
  const [editServicesOpen, setEditServicesOpen] = useState(room.services.length === 0);
  const [activeService, setActiveService] = useState<string | null>(() =>
    hasAnyDims && room.services.length > 0 ? room.services[0] : null
  );

  // Keep activeService valid if services list changes
  useEffect(() => {
    if (activeService && !room.services.includes(activeService)) {
      setActiveService(room.services[0] ?? null);
    }
  }, [activeService, room.services]);

  const dims = EstimatorEngine.computeDimensions(room);
  const isExterior = room.side === EstimateSide.EXTERIOR;
  const displayName =
    room.name.trim() ||
    (room.services.length === 1
      ? room.services[0]
      : isExterior
        ? 'Exterior Area'
        : 'Interior Area');
  const availableServices = useMemo(() => {
    const base = isExterior
      ? [...EstimateCatalog.EXTERIOR_SERVICES]
      : [...EstimateCatalog.INTERIOR_SERVICES];
    const seen = new Set(base.map((c) => c.toLowerCase()));
    for (const item of priceBook) {
      const cat = item.category.trim();
      if (!cat) continue;
      const itemIsExt =
        item.marketSection.toLowerCase().includes('exterior') ||
        EstimateCatalog.EXTERIOR_SERVICES.some((s) => s.toLowerCase() === cat.toLowerCase());
      if (itemIsExt === isExterior && !seen.has(cat.toLowerCase())) {
        seen.add(cat.toLowerCase());
        base.push(cat);
      }
    }
    return base;
  }, [isExterior, priceBook]);

  const roomTotal = room.services.reduce((sum, svc) => {
    const sel = room.serviceSelections[svc];
    return sum + (sel ? sel.quantity * sel.rate : 0);
  }, 0);

  const handleHeaderClick = () => {
    if (!room.expanded) {
      onRoomFocus?.();
    }
    toggleRoomExpanded(room.id);
  };

  const handleFinishMeasurements = () => {
    setDimsExpanded(false);
    setEditServicesOpen(false);
    if (room.services.length > 0) {
      setActiveService(room.services[0]);
    } else {
      setEditServicesOpen(true);
    }
  };

  const handleFinishServiceSelection = () => {
    setEditServicesOpen(false);
    setDimsExpanded(false);
    if (room.services.length > 0 && !activeService) {
      setActiveService(room.services[0]);
    }
  };

  const handleSelectServiceCard = (svc: string) => {
    if (activeService === svc) {
      setActiveService(null);
      return;
    }
    // Moving forward into Service Pricing auto-collapses Measurements & Service picker
    setDimsExpanded(false);
    setEditServicesOpen(false);
    setActiveService(svc);
  };

  const handleAdvanceFromService = (idx: number) => {
    const nextSvc = room.services[idx + 1] ?? null;
    setDimsExpanded(false);
    setEditServicesOpen(false);
    setActiveService(nextSvc);
    if (!nextSvc) {
      onRoomCompleted?.();
    }
  };

  const measurementSummaryLine = [
    room.lengthFt > 0 || room.widthFt > 0 || room.heightFt > 0
      ? `${EstimatorEngine.formatQty(room.lengthFt)} × ${EstimatorEngine.formatQty(room.widthFt)} × ${EstimatorEngine.formatQty(room.heightFt)} FT`
      : null,
    dims.floor > 0 ? `${isExterior ? 'Footprint' : 'Floor'} ${dims.floor.toFixed(1)} SF` : null,
    dims.wall > 0 ? `Walls ${dims.wall.toFixed(1)} SF` : null,
    room.fenceLF > 0 ? `Fence ${EstimatorEngine.formatQty(room.fenceLF)} LF` : null,
    room.condition ? `Condition: ${room.condition}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div id={`room-card-${room.id}`} className="scroll-mt-20">
      <ThdrCard>
        {/* Room Header */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleHeaderClick}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                color: palette.brandHighlight,
              }}
            >
              {room.expanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-base font-extrabold">{displayName}</span>
                <span
                  className="text-[11px] font-extrabold tracking-wider uppercase"
                  style={{ color: isExterior ? palette.accent : palette.brandHighlight }}
                >
                  {estimateSideLabel(room.side)}
                </span>
              </div>
              <div className="text-xs font-mono-num truncate" style={{ color: palette.textMuted }}>
                {room.services.length > 0
                  ? `${room.services.join(', ')} · `
                  : '0 services · '}
                {isExterior ? 'Footprint' : 'Floor'} {dims.floor.toFixed(0)} SF · Walls{' '}
                {dims.wall.toFixed(0)} SF
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="text-base sm:text-lg font-extrabold font-mono-num"
              style={{ color: palette.accent }}
            >
              {EstimatorEngine.formatMoney(roomTotal, settings.currencySymbol)}
            </div>
          </div>
        </div>

        {room.expanded && (
          <div className="mt-4 flex flex-col gap-3">
            {/* Step A inside Room: Collapsible Measurements & Condition */}
            <ThdrSubCard>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDimsExpanded((prev) => !prev)}
                  className="min-w-0 flex-1 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: hasAnyDims && !dimsExpanded
                        ? ColorHexCodec.hexWithAlpha(palette.accent, 0.2)
                        : ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                      color: hasAnyDims && !dimsExpanded ? palette.accent : palette.brandHighlight,
                    }}
                  >
                    {hasAnyDims && !dimsExpanded ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : dimsExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold">
                      Area Name, Measurements &amp; Condition
                    </div>
                    <div className="truncate text-xs font-mono-num" style={{ color: palette.textMuted }}>
                      {measurementSummaryLine || 'Enter room dimensions and existing condition'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setDimsExpanded((prev) => !prev)}
                  className="text-xs font-bold cursor-pointer hover:underline shrink-0"
                  style={{ color: palette.brandHighlight }}
                >
                  {dimsExpanded ? 'Collapse' : 'Edit'}
                </button>
              </div>

              {dimsExpanded && (
                <div className="mt-3.5 flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <ThdrTextField
                      label={isExterior ? 'Exterior Area Name' : 'Interior Area Name'}
                      value={room.name}
                      onChange={(v) => updateRoom(room.id, (r) => ({ ...r, name: v }))}
                      placeholder={
                        isExterior
                          ? 'e.g. Back Deck, Siding, Roof...'
                          : 'e.g. Kitchen, Master Bath, Living Room...'
                      }
                    />
                    <ThdrNumberField
                      label="Length (FT)"
                      value={room.lengthFt}
                      onChange={(v) => updateRoom(room.id, (r) => ({ ...r, lengthFt: v }))}
                    />
                    <ThdrNumberField
                      label="Width (FT)"
                      value={room.widthFt}
                      onChange={(v) => updateRoom(room.id, (r) => ({ ...r, widthFt: v }))}
                    />
                    <ThdrNumberField
                      label="Height (FT)"
                      value={room.heightFt}
                      onChange={(v) => updateRoom(room.id, (r) => ({ ...r, heightFt: v }))}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <ThdrNumberField
                      label="Doors (EA)"
                      value={room.doors}
                      allowDecimal={false}
                      step="1"
                      onChange={(v) =>
                        updateRoom(room.id, (r) => ({ ...r, doors: Math.floor(v) }))
                      }
                    />
                    <ThdrNumberField
                      label="Windows (EA)"
                      value={room.windows}
                      allowDecimal={false}
                      step="1"
                      onChange={(v) =>
                        updateRoom(room.id, (r) => ({ ...r, windows: Math.floor(v) }))
                      }
                    />
                    {isExterior && (
                      <ThdrNumberField
                        label="Fence Length (LF)"
                        value={room.fenceLF}
                        onChange={(v) => updateRoom(room.id, (r) => ({ ...r, fenceLF: v }))}
                      />
                    )}
                  </div>

                  {/* Live Measurements Summary Strip */}
                  <div
                    className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-xl border p-2.5 text-center"
                    style={{
                      backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.85),
                      borderColor: palette.outline,
                    }}
                  >
                    {[
                      {
                        label: isExterior ? 'Footprint' : 'Floor Area',
                        val: `${dims.floor.toFixed(1)} SF`,
                        highlight: true,
                      },
                      { label: 'Walls', val: `${dims.wall.toFixed(1)} SF`, highlight: false },
                      { label: 'Ceiling', val: `${dims.ceiling.toFixed(1)} SF`, highlight: false },
                      { label: 'Perimeter', val: `${dims.perim.toFixed(1)} LF`, highlight: false },
                      { label: 'Squares', val: `${dims.squares.toFixed(2)} SQ`, highlight: false },
                    ].map((m) => (
                      <div
                        key={m.label}
                        className="rounded-lg px-2 py-1.5"
                        style={
                          m.highlight
                            ? {
                                backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.28),
                                border: `1px solid ${palette.brandHighlight}`,
                              }
                            : undefined
                        }
                      >
                        <div
                          className="text-[10px] font-bold uppercase"
                          style={{ color: m.highlight ? '#FFFFFF' : palette.headerMuted }}
                        >
                          {m.label}
                        </div>
                        <div
                          className="text-xs font-extrabold font-mono-num"
                          style={{ color: m.highlight ? '#FFFFFF' : palette.brandHighlight }}
                        >
                          {m.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Condition Pills */}
                  <div>
                    <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
                      Existing Condition
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {EstimateCatalog.ROOM_CONDITIONS.map((cond) => (
                        <SelectablePill
                          key={cond}
                          text={cond}
                          selected={room.condition === cond}
                          onClick={() =>
                            updateRoom(room.id, (r) => ({
                              ...r,
                              condition: r.condition === cond ? '' : cond,
                            }))
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <div
                    className="flex justify-end pt-2 border-t"
                    style={{ borderColor: palette.outlineSubtle }}
                  >
                    <ThdrPrimaryButton orangeAccent onClick={handleFinishMeasurements}>
                      <span>
                        {room.services.length > 0
                          ? `Continue to ${room.services[0]} Pricing`
                          : 'Continue to Services'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </ThdrPrimaryButton>
                  </div>
                </div>
              )}
            </ThdrSubCard>

            {/* Step B inside Room: Active Service Categories & Adjust Toggle */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="text-xs font-bold" style={{ color: palette.textMuted }}>
                  Selected {isExterior ? 'Exterior' : 'Interior'} Services ({room.services.length})
                </div>
                <button
                  type="button"
                  onClick={() => setEditServicesOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline"
                  style={{ color: palette.brandHighlight }}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{editServicesOpen ? 'Hide Category List' : 'Add / Change Services'}</span>
                </button>
              </div>

              {editServicesOpen && (
                <div className="space-y-2 mb-2">
                  <div className="flex flex-wrap gap-1.5">
                    {availableServices.map((svc) => (
                      <SelectablePill
                        key={svc}
                        text={svc}
                        selected={room.services.includes(svc)}
                        accentWhenSelected
                        onClick={() => toggleRoomService(room.id, svc)}
                      />
                    ))}
                  </div>
                  {room.services.length > 0 && (
                    <div className="flex justify-end">
                      <ThdrPrimaryButton
                        onClick={handleFinishServiceSelection}
                        className="!min-h-[36px] !px-3.5 !py-1.5 !text-xs"
                      >
                        <span>Done · Price Services</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </ThdrPrimaryButton>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step C inside Room: Accordion Service Pricing Cards */}
            {room.services.length > 0 && (
              <div className="flex flex-col gap-2.5">
                {room.services.map((svc, idx) => (
                  <ServicePricingCard
                    key={svc}
                    room={room}
                    service={svc}
                    expanded={activeService === svc}
                    onToggleExpand={() => handleSelectServiceCard(svc)}
                    onDoneAdvance={() => handleAdvanceFromService(idx)}
                    doneButtonLabel={
                      idx + 1 < room.services.length
                        ? `Next: ${room.services[idx + 1]}`
                        : 'Finish Room'
                    }
                  />
                ))}
              </div>
            )}

            {/* Room Notes & Secondary Delete at Bottom of Card */}
            <div
              className="mt-1 pt-3.5 border-t flex flex-col gap-3"
              style={{ borderColor: palette.outlineSubtle }}
            >
              <ThdrTextField
                label="Room / Site Notes"
                value={room.roomNotes}
                onChange={(v) => updateRoom(room.id, (r) => ({ ...r, roomNotes: v }))}
                placeholder="Access notes, protection needed, observations..."
                multiline
                rows={2}
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => removeRoom(room.id)}
                  title={`Remove ${displayName}`}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer transition-all hover:brightness-110 active:scale-[0.99]"
                  style={{
                    backgroundColor: palette.dangerBg,
                    borderColor: ColorHexCodec.hexWithAlpha(palette.danger, 0.4),
                    color: palette.danger,
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete {isExterior ? 'Area' : 'Room'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </ThdrCard>
    </div>
  );
};
