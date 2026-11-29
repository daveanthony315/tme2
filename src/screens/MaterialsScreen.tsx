import React, { useState } from 'react';
import { Package, Plus, Trash2 } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrNumberField,
  ThdrPrimaryButton,
  ThdrSubCard,
  ThdrTextField,
} from '../components/CommonComponents';
import { MaterialCalculatorsSection } from '../components/MaterialCalculatorsSection';
import { ColorHexCodec } from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const MaterialsScreen: React.FC = () => {
  const {
    draft,
    takeoff,
    palette,
    addManualMaterial,
    removeManualMaterial,
  } = useEstimator();

  const [customName, setCustomName] = useState('');
  const [customQty, setCustomQty] = useState(0);

  const matEntries = Object.entries(takeoff.materials);
  const manualKeys = new Set(Object.keys(draft.manualMaterials));

  const handleAdd = () => {
    if (!customName.trim() || customQty <= 0) return;
    addManualMaterial(customName, customQty);
    setCustomName('');
    setCustomQty(0);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 pb-24 md:pb-8">
      {/* Consolidated Project Materials */}
      <ThdrCard>
        <div className="flex items-center gap-2.5">
          <Package className="h-5 w-5" style={{ color: palette.brandHighlight }} />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              Materials Takeoff &amp; Calculators
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: palette.textMuted }}>
              Consolidated project materials from active rooms plus custom additions and 7
              field calculators.
            </p>
          </div>
        </div>

        <ThdrSubCard className="mt-4">
          <div className="text-xs font-extrabold uppercase tracking-wider mb-2" style={{ color: palette.accent }}>
            Add Custom Material to Active Project
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div className="sm:col-span-2">
              <ThdrTextField
                label="Material Description"
                value={customName}
                onChange={setCustomName}
                placeholder="e.g. 5/4×6 Pressure Treated Decking (LF)"
              />
            </div>
            <ThdrNumberField
              label="Quantity"
              value={customQty}
              onChange={setCustomQty}
            />
            <ThdrPrimaryButton
              orangeAccent
              disabled={!customName.trim() || customQty <= 0}
              onClick={handleAdd}
            >
              <Plus className="h-4 w-4" />
              <span>Add Material</span>
            </ThdrPrimaryButton>
          </div>
        </ThdrSubCard>

        {matEntries.length === 0 ? (
          <div className="mt-4 rounded-xl border p-6 text-center text-xs" style={{ borderColor: palette.outlineSubtle, color: palette.textMuted }}>
            No project materials yet. Add rooms &amp; services in Estimator, add a custom item
            above, or push results from any calculator below.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border" style={{ borderColor: palette.outlineSubtle }}>
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.14),
                  }}
                >
                  <th className="px-3 py-2 font-extrabold">Material Item</th>
                  <th className="px-3 py-2 text-right font-extrabold">Qty</th>
                  <th className="px-3 py-2 text-right font-extrabold w-20">Action</th>
                </tr>
              </thead>
              <tbody>
                {matEntries.map(([name, qty]) => {
                  const isManual = manualKeys.has(name);
                  return (
                    <tr
                      key={name}
                      className="border-t"
                      style={{ borderColor: palette.outlineSubtle }}
                    >
                      <td className="px-3 py-2">
                        <span>{name}</span>
                        {isManual && (
                          <span
                            className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.18),
                              color: palette.accent,
                            }}
                          >
                            Manual
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-extrabold font-mono-num">
                        {EstimatorEngine.formatQty(qty)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {isManual ? (
                          <button
                            type="button"
                            onClick={() => removeManualMaterial(name)}
                            title="Remove manual material"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer"
                            style={{ backgroundColor: palette.dangerBg, color: palette.danger }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="text-[11px]" style={{ color: palette.textMuted }}>
                            Auto
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ThdrCard>

      <MaterialCalculatorsSection />
    </div>
  );
};
