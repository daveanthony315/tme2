import React, { useState } from 'react';
import { Calculator, PlusCircle, Trash2 } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrDropdownField,
  ThdrNumberField,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
} from './CommonComponents';
import { ColorHexCodec, MATERIAL_CALC_TITLES, MaterialCalcKind } from '../types/models';

export const MaterialCalculatorsSection: React.FC = () => {
  const {
    palette,
    calcResults,
    runMaterialCalculator,
    addCalcResultsToMaterials,
    clearCalcResults,
  } = useEstimator();

  // Flooring (default 0% allowance per ME-CALC-001; optional contractor allowance selectable)
  const [floorArea, setFloorArea] = useState(0);
  const [floorFactor, setFloorFactor] = useState('1.00');

  // Paint
  const [paintArea, setPaintArea] = useState(0);
  const [paintWindows, setPaintWindows] = useState(0);
  const [paintDoors, setPaintDoors] = useState(0);
  const [paintCoats, setPaintCoats] = useState(2);

  // Roofing (Rise per 12 run + optional contractor allowance %)
  const [roofL, setRoofL] = useState(0);
  const [roofW, setRoofW] = useState(0);
  const [roofRise, setRoofRise] = useState('0');
  const [roofAllowancePct, setRoofAllowancePct] = useState(0);

  // Drywall
  const [dwWall, setDwWall] = useState(0);
  const [dwCeil, setDwCeil] = useState(0);
  const [dwSheet, setDwSheet] = useState('32');
  const [dwAllowancePct, setDwAllowancePct] = useState(0);

  // Framing
  const [frLen, setFrLen] = useState(0);
  const [frHt, setFrHt] = useState(8);
  const [frAllowancePct, setFrAllowancePct] = useState(0);

  // Concrete (Length FT, Width FT, Thickness IN, optional contractor allowance %)
  const [concL, setConcL] = useState(0);
  const [concW, setConcW] = useState(0);
  const [concT, setConcT] = useState(6);
  const [concAllowancePct, setConcAllowancePct] = useState(0);

  // CMU
  const [cmuL, setCmuL] = useState(0);
  const [cmuH, setCmuH] = useState(8);
  const [cmuAllowancePct, setCmuAllowancePct] = useState(0);

  // Siding (Wall L × H + Gable Base × H ÷ 2)
  const [sidWallL, setSidWallL] = useState(0);
  const [sidWallH, setSidWallH] = useState(0);
  const [sidGableB, setSidGableB] = useState(0);
  const [sidGableH, setSidGableH] = useState(0);

  // Excavation & Fill (L × W × Depth)
  const [excL, setExcL] = useState(0);
  const [excW, setExcW] = useState(0);
  const [excD, setExcD] = useState(0);

  return (
    <div className="flex flex-col gap-4">
      {/* Formula Reference (ME-CALC-001 v2.0) */}
      <ThdrCard>
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5" style={{ color: palette.brandHighlight }} />
            <h2 className="text-base font-extrabold">Measurement Formulas Reference</h2>
          </div>
          <span className="text-[11px] font-bold" style={{ color: palette.textMuted }}>
            Actual measured quantities · 0% automatic waste · Optional contractor allowances
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {[
            ['Floor / Ceiling Area', 'Length × Width (SF)'],
            ['Four-Wall Area', '2 × (Length + Width) × Height (SF)'],
            ['Volume', 'Length × Width × Height (CF)'],
            ['Roofing Squares', 'Horizontal × √[1+(Rise÷12)²] ÷ 100'],
            ['Siding Squares & Gables', '(Wall SF + Base×H÷2) ÷ 100'],
            ['Concrete / Excavation', '(L × W × Depth) ÷ 27 (CY)'],
          ].map(([k, v]) => (
            <div
              key={k}
              className="rounded-xl border px-3 py-2"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.8),
                borderColor: palette.outlineSubtle,
              }}
            >
              <div className="font-bold">{k}</div>
              <div className="font-mono-num mt-0.5" style={{ color: palette.brandHighlight }}>
                {v}
              </div>
            </div>
          ))}
        </div>
      </ThdrCard>

      {/* Standalone Calculators Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Flooring & Tile */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.FLOORING]}</h3>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ThdrNumberField label="Measured Floor Area (SF)" value={floorArea} onChange={setFloorArea} />
            <ThdrDropdownField
              label="Optional Contractor Allowance"
              value={floorFactor}
              options={[
                { value: '1.00', label: 'Exact measured area (0%)' },
                { value: '1.10', label: 'Optional allowance (+10%)' },
                { value: '1.15', label: 'Diagonal pattern (+15%)' },
                { value: '1.20', label: 'Herringbone / chevron (+20%)' },
              ]}
              onChange={setFloorFactor}
            />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() =>
              runMaterialCalculator(MaterialCalcKind.FLOORING, floorArea, parseFloat(floorFactor))
            }
          >
            Calculate Flooring
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 2. Paint */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.PAINT]}</h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <ThdrNumberField label="Gross Area (SF)" value={paintArea} onChange={setPaintArea} />
            <ThdrNumberField
              label="Coats"
              value={paintCoats}
              allowDecimal={false}
              step="1"
              onChange={setPaintCoats}
            />
            <ThdrNumberField
              label="Windows (EA)"
              value={paintWindows}
              allowDecimal={false}
              step="1"
              onChange={setPaintWindows}
            />
            <ThdrNumberField
              label="Doors (EA)"
              value={paintDoors}
              allowDecimal={false}
              step="1"
              onChange={setPaintDoors}
            />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() =>
              runMaterialCalculator(
                MaterialCalcKind.PAINT,
                paintArea,
                paintWindows,
                paintDoors,
                paintCoats
              )
            }
          >
            Calculate Paint
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 3. Roofing */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.ROOFING]}</h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <ThdrNumberField label="Length (FT)" value={roofL} onChange={setRoofL} />
            <ThdrNumberField label="Width (FT)" value={roofW} onChange={setRoofW} />
            <ThdrDropdownField
              label="Pitch (Rise/12)"
              value={roofRise}
              options={[
                { value: '0', label: 'Flat (0/12)' },
                { value: '4', label: '4/12' },
                { value: '6', label: '6/12' },
                { value: '8', label: '8/12' },
                { value: '10', label: '10/12' },
                { value: '12', label: '12/12' },
              ]}
              onChange={setRoofRise}
            />
            <ThdrNumberField
              label="Allowance %"
              value={roofAllowancePct}
              allowDecimal={false}
              step="1"
              onChange={setRoofAllowancePct}
            />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() =>
              runMaterialCalculator(
                MaterialCalcKind.ROOFING,
                roofL,
                roofW,
                parseFloat(roofRise),
                roofAllowancePct
              )
            }
          >
            Calculate Roofing
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 4. Drywall */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.DRYWALL]}</h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <ThdrNumberField label="Wall Area (SF)" value={dwWall} onChange={setDwWall} />
            <ThdrNumberField label="Ceiling (SF)" value={dwCeil} onChange={setDwCeil} />
            <ThdrDropdownField
              label="Sheet Size"
              value={dwSheet}
              options={[
                { value: '32', label: '4×8 (32 SF)' },
                { value: '48', label: '4×12 (48 SF)' },
              ]}
              onChange={setDwSheet}
            />
            <ThdrNumberField
              label="Allowance %"
              value={dwAllowancePct}
              allowDecimal={false}
              step="1"
              onChange={setDwAllowancePct}
            />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() =>
              runMaterialCalculator(
                MaterialCalcKind.DRYWALL,
                dwWall,
                dwCeil,
                parseFloat(dwSheet),
                dwAllowancePct
              )
            }
          >
            Calculate Drywall
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 5. Framing */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.FRAMING]}</h3>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <ThdrNumberField label="Wall Length (LF)" value={frLen} onChange={setFrLen} />
            <ThdrNumberField label="Wall Height (FT)" value={frHt} onChange={setFrHt} />
            <ThdrNumberField
              label="Allowance %"
              value={frAllowancePct}
              allowDecimal={false}
              step="1"
              onChange={setFrAllowancePct}
            />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() =>
              runMaterialCalculator(MaterialCalcKind.FRAMING, frLen, frHt, frAllowancePct)
            }
          >
            Calculate Framing
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 6. Concrete */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.CONCRETE]}</h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <ThdrNumberField label="Length (FT)" value={concL} onChange={setConcL} />
            <ThdrNumberField label="Width (FT)" value={concW} onChange={setConcW} />
            <ThdrNumberField label="Thick (IN)" value={concT} onChange={setConcT} />
            <ThdrNumberField
              label="Allowance %"
              value={concAllowancePct}
              allowDecimal={false}
              step="1"
              onChange={setConcAllowancePct}
            />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() =>
              runMaterialCalculator(
                MaterialCalcKind.CONCRETE,
                concL,
                concW,
                concT,
                concAllowancePct
              )
            }
          >
            Calculate Concrete
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 7. Siding */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.SIDING]}</h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <ThdrNumberField label="Wall L (FT)" value={sidWallL} onChange={setSidWallL} />
            <ThdrNumberField label="Wall H (FT)" value={sidWallH} onChange={setSidWallH} />
            <ThdrNumberField label="Gable Base" value={sidGableB} onChange={setSidGableB} />
            <ThdrNumberField label="Gable H" value={sidGableH} onChange={setSidGableH} />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() =>
              runMaterialCalculator(
                MaterialCalcKind.SIDING,
                sidWallL,
                sidWallH,
                sidGableB,
                sidGableH
              )
            }
          >
            Calculate Siding Squares
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 8. Excavation & Fill */}
        <ThdrCard>
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.EXCAVATION]}</h3>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <ThdrNumberField label="Length (FT)" value={excL} onChange={setExcL} />
            <ThdrNumberField label="Width (FT)" value={excW} onChange={setExcW} />
            <ThdrNumberField label="Depth (FT)" value={excD} onChange={setExcD} />
          </div>
          <ThdrPrimaryButton
            className="mt-3 w-full"
            onClick={() => runMaterialCalculator(MaterialCalcKind.EXCAVATION, excL, excW, excD)}
          >
            Calculate Volume (CF / CY)
          </ThdrPrimaryButton>
        </ThdrCard>

        {/* 9. CMU */}
        <ThdrCard className="md:col-span-2">
          <h3 className="text-sm font-extrabold">{MATERIAL_CALC_TITLES[MaterialCalcKind.CMU]}</h3>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <ThdrNumberField label="Wall Length (FT)" value={cmuL} onChange={setCmuL} />
            <ThdrNumberField label="Wall Height (FT)" value={cmuH} onChange={setCmuH} />
            <ThdrNumberField
              label="Allowance %"
              value={cmuAllowancePct}
              allowDecimal={false}
              step="1"
              onChange={setCmuAllowancePct}
            />
            <ThdrPrimaryButton
              onClick={() =>
                runMaterialCalculator(MaterialCalcKind.CMU, cmuL, cmuH, cmuAllowancePct)
              }
            >
              Calculate CMU Blocks
            </ThdrPrimaryButton>
          </div>
        </ThdrCard>
      </div>

      {/* Calculator Results Table */}
      {calcResults.length > 0 && (
        <ThdrCard accentBorder>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-extrabold">Calculator Results</h3>
              <p className="text-xs" style={{ color: palette.textMuted }}>
                Push these results straight into your active estimate&apos;s project materials.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ThdrPrimaryButton orangeAccent onClick={addCalcResultsToMaterials}>
                <PlusCircle className="h-4 w-4" />
                <span>Add to Project Materials</span>
              </ThdrPrimaryButton>
              <ThdrSecondaryButton onClick={clearCalcResults}>
                <Trash2 className="h-4 w-4" />
                <span>Clear Results</span>
              </ThdrSecondaryButton>
            </div>
          </div>

          <ThdrSubCard className="!p-0 overflow-hidden">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.14),
                  }}
                >
                  <th className="px-3 py-2 font-extrabold">Calculated Material / Measurement</th>
                  <th className="px-3 py-2 text-right font-extrabold">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {calcResults.map((row) => (
                  <tr
                    key={row.key}
                    className="border-t"
                    style={{ borderColor: palette.outlineSubtle }}
                  >
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2 text-right font-extrabold font-mono-num">
                      {row.displayQty} {row.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ThdrSubCard>
        </ThdrCard>
      )}
    </div>
  );
};
