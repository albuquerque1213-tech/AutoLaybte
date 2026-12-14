import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
  type Vehicle,
  type VehicleExpense,
  type VehicleStatus,
} from '../types/vehicle';
import {
  calculateMarginPercent,
  calculateVehiclePricing,
  formatBRL,
  formatDateBR,
  formatMileage,
  formatPlateDisplay,
  isValidBrazilianPlate,
  normalizePlate,
  roundBrl,
  validateVehicleDraft,
} from '../utils/pricing';
import {
  applyPlateLookupToDraft,
  normalizePlateApiResponse,
  parseFipeDetailResponse,
  type FipeOption,
  type PlateLookupResult,
} from '../utils/plateLookup';
import { CurrencyInput } from './CurrencyInput';
import { MercosulPlate } from './MercosulPlate';
import { VehiclePhoto } from './VehiclePhoto';

interface CostManagementViewProps {
  vehicles: Vehicle[];
  editingVehicleId: string | null;
  canDelete?: boolean;
  onSelectEditingVehicle: (id: string | null) => void;
  onSaveVehicle: (vehicle: Vehicle) => Promise<void>;
  onDeleteVehicle: (id: string) => Promise<void>;
  onCancel: () => void;
}

function createEmptyDraft(): Vehicle {
  const today = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();
  return {
    id: `veh-${Date.now()}`,
    plate: '',
    brand: '',
    model: '',
    yearFab: currentYear - 2,
    yearModel: currentYear - 1,
    color: '',
    mileage: 0,
    entryDate: today,
    status: 'em_preparacao',
    purchaseCost: 0,
    expenses: [],
    minProfit: 5000,
    idealProfit: 10000,
  };
}

const QUICK_EXPENSE_PRESETS: {
  label: string;
  category: ExpenseCategory;
  description: string;
}[] = [
  { label: 'Revisão', category: 'mecanica', description: 'Revisão mecânica' },
  { label: 'Higienização', category: 'estetica', description: 'Higienização e polimento' },
  { label: 'Pneus', category: 'pneus_pecas', description: 'Pneus / peças' },
  { label: 'Funilaria', category: 'funilaria', description: 'Funilaria e pintura' },
  { label: 'Documentação', category: 'documentacao', description: 'Documentação e laudo' },
];

const MARGIN_PRESETS: { label: string; min: number; ideal: number }[] = [
  { label: 'R$ 5k / 10k', min: 5000, ideal: 10000 },
  { label: 'R$ 8k / 15k', min: 8000, ideal: 15000 },
  { label: 'R$ 12k / 20k', min: 12000, ideal: 20000 },
];

export function CostManagementView({
  vehicles,
  editingVehicleId,
  canDelete = false,
  onSelectEditingVehicle,
  onSaveVehicle,
  onDeleteVehicle,
  onCancel,
}: CostManagementViewProps) {
  const existingVehicle = editingVehicleId
    ? vehicles.find((v) => v.id === editingVehicleId) ?? null
    : null;

  const [draft, setDraft] = useState<Vehicle>(() =>
    existingVehicle ? structuredClone(existingVehicle) : createEmptyDraft()
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [pendingFocusExpense, setPendingFocusExpense] = useState<{
    id: string;
    target: 'description' | 'amount';
  } | null>(null);
  const expenseDescRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const expenseAmountRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Plate & FIPE auto-fill states
  const [plateLookupStatus, setPlateLookupStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle');
  const [plateLookupMessage, setPlateLookupMessage] = useState<string | null>(null);
  const [plateLookupData, setPlateLookupData] = useState<PlateLookupResult | null>(null);
  const [selectedFipeIndex, setSelectedFipeIndex] = useState(0);
  const [fipeRefPrice, setFipeRefPrice] = useState<number | null>(() =>
    existingVehicle?.fipePrice && existingVehicle.fipePrice > 0
      ? existingVehicle.fipePrice
      : null
  );
  const [fipeRefLabel, setFipeRefLabel] = useState<string | null>(null);

  const [fipePanelOpen, setFipePanelOpen] = useState(false);
  const [fipeBrands, setFipeBrands] = useState<FipeOption[]>([]);
  const [fipeModels, setFipeModels] = useState<FipeOption[]>([]);
  const [fipeYears, setFipeYears] = useState<FipeOption[]>([]);
  const [selectedBrandCode, setSelectedBrandCode] = useState('');
  const [selectedModelCode, setSelectedModelCode] = useState('');
  const [selectedYearCode, setSelectedYearCode] = useState('');
  const [fipeLoading, setFipeLoading] = useState(false);
  const lastLookedUpPlateRef = useRef<string | null>(null);
  const populatedFromPlateRef = useRef<boolean>(false);

  useEffect(() => {
    const found = editingVehicleId
      ? vehicles.find((v) => v.id === editingVehicleId) ?? null
      : null;
    setDraft(found ? structuredClone(found) : createEmptyDraft());
    setErrors({});
    setSaving(false);
    setDeleting(false);
    setSaveError(null);
    setConfirmingDelete(false);
    setShowMoreDetails(false);
    setPendingFocusExpense(null);
    setPlateLookupStatus('idle');
    setPlateLookupMessage(null);
    setPlateLookupData(null);
    setSelectedFipeIndex(0);
    setFipeRefPrice(found?.fipePrice && found.fipePrice > 0 ? found.fipePrice : null);
    setFipeRefLabel(null);
    setFipePanelOpen(false);
    setSelectedBrandCode('');
    setSelectedModelCode('');
    setSelectedYearCode('');
    setFipeModels([]);
    setFipeYears([]);
    lastLookedUpPlateRef.current = found ? normalizePlate(found.plate) : null;
    populatedFromPlateRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingVehicleId]);

  useEffect(() => {
    if (!pendingFocusExpense) return;
    const targetInput =
      pendingFocusExpense.target === 'amount'
        ? expenseAmountRefs.current[pendingFocusExpense.id]
        : expenseDescRefs.current[pendingFocusExpense.id];
    if (targetInput) {
      targetInput.focus();
      setPendingFocusExpense(null);
    }
  }, [pendingFocusExpense, draft.expenses.length]);

  const pricing = calculateVehiclePricing(draft);
  const isEditing = Boolean(existingVehicle);
  const isSold = draft.status === 'vendido' && Boolean(draft.sale);
  const activeVehicles = vehicles.filter((v) => v.status !== 'vendido');
  const soldVehicles = vehicles.filter((v) => v.status === 'vendido');

  const realizedProfit =
    isSold && draft.sale
      ? roundBrl(draft.sale.salePrice - pricing.totalInvested)
      : 0;
  const realizedMargin =
    isSold && draft.sale
      ? calculateMarginPercent(realizedProfit, draft.sale.salePrice)
      : 0;

  const duplicateVehicleByPlate =
    !isEditing && isValidBrazilianPlate(draft.plate)
      ? vehicles.find(
          (v) => normalizePlate(v.plate) === normalizePlate(draft.plate) && v.id !== draft.id
        ) ?? null
      : null;

  const clearErrorKey = (key: string) => {
    if (!errors[key]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleFieldChange = <K extends keyof Vehicle>(field: K, value: Vehicle[K]) => {
    if (field === 'brand' || field === 'model') {
      populatedFromPlateRef.current = false;
    }
    setDraft((prev) => ({ ...prev, [field]: value }));
    clearErrorKey(field);
    if (field === 'yearFab') clearErrorKey('yearModel');
    if (field === 'minProfit') clearErrorKey('idealProfit');
  };

  const ensureFipeBrandsLoaded = async () => {
    if (fipeBrands.length > 0) return;
    setFipeLoading(true);
    try {
      const res = await fetch('/api/fipe/brands');
      if (res.ok) {
        const data = (await res.json()) as FipeOption[];
        if (Array.isArray(data)) setFipeBrands(data);
      }
    } catch {
      // Ignore network errors cleanly
    } finally {
      setFipeLoading(false);
    }
  };

  const handleOpenFipePanel = (open?: boolean) => {
    const next = open ?? !fipePanelOpen;
    setFipePanelOpen(next);
    if (next) {
      void ensureFipeBrandsLoaded();
    }
  };

  const handleLookupPlate = async (overridePlate?: string) => {
    const clean = normalizePlate(overridePlate ?? draft.plate);
    if (!isValidBrazilianPlate(clean)) {
      setPlateLookupStatus('error');
      setPlateLookupMessage('Informe os 7 caracteres da placa (ex: BRA2E19 ou ABC-1234).');
      return;
    }

    const duplicate = vehicles.find(
      (v) => normalizePlate(v.plate) === clean && v.id !== draft.id
    );
    if (duplicate) {
      setPlateLookupStatus('error');
      setPlateLookupMessage(
        `Esta placa já está cadastrada (${duplicate.brand} ${duplicate.model}).`
      );
      return;
    }

    lastLookedUpPlateRef.current = clean;
    setPlateLookupStatus('loading');
    setPlateLookupMessage(null);

    try {
      const response = await fetch(`/api/plates/${encodeURIComponent(clean)}`);
      const json = (await response.json()) as Record<string, unknown>;

      if (!response.ok) {
        const msg =
          typeof json.message === 'string'
            ? json.message
            : 'Não foi possível puxar os dados pela placa.';
        setPlateLookupStatus('error');
        setPlateLookupMessage(msg);
        setPlateLookupData(null);
        return;
      }

      const normalized = normalizePlateApiResponse(json);
      setPlateLookupData(normalized);
      setSelectedFipeIndex(0);
      setDraft((prev) => applyPlateLookupToDraft(prev, normalized, 0));

      const firstMatch = normalized.fipeMatches[0] ?? null;
      setFipeRefPrice(firstMatch && firstMatch.priceNumeric > 0 ? firstMatch.priceNumeric : null);
      setFipeRefLabel(firstMatch?.model ?? null);
      populatedFromPlateRef.current = true;

      setErrors((prev) => {
        const next = { ...prev };
        delete next.plate;
        delete next.brand;
        delete next.model;
        delete next.yearFab;
        delete next.yearModel;
        return next;
      });

      setPlateLookupStatus('success');
      setPlateLookupMessage(null);
    } catch {
      setPlateLookupStatus('error');
      setPlateLookupMessage('Falha de conexão ao consultar a placa.');
    }
  };

  const handleSelectFipeMatch = (index: number) => {
    setSelectedFipeIndex(index);
    if (!plateLookupData) return;
    const match = plateLookupData.fipeMatches[index];
    if (!match) return;
    setDraft((prev) => applyPlateLookupToDraft(prev, plateLookupData, index));
    setFipeRefPrice(match.priceNumeric > 0 ? match.priceNumeric : null);
    setFipeRefLabel(match.model || null);
  };

  const handlePlateChange = (raw: string) => {
    const clean = normalizePlate(raw);
    handleFieldChange('plate', clean);

    if (plateLookupData && clean !== plateLookupData.plate) {
      setPlateLookupStatus('idle');
      setPlateLookupMessage(null);
    }

    const canAutoOverwrite =
      (draft.brand.trim() === '' && draft.model.trim() === '') ||
      populatedFromPlateRef.current;

    if (
      !isEditing &&
      isValidBrazilianPlate(clean) &&
      canAutoOverwrite &&
      lastLookedUpPlateRef.current !== clean
    ) {
      void handleLookupPlate(clean);
    }
  };

  const handleSelectFipeBrand = async (brandCode: string) => {
    setSelectedBrandCode(brandCode);
    setSelectedModelCode('');
    setSelectedYearCode('');
    setFipeModels([]);
    setFipeYears([]);
    if (!brandCode) return;

    setFipeLoading(true);
    try {
      const res = await fetch(`/api/fipe/brands/${encodeURIComponent(brandCode)}/models`);
      if (res.ok) {
        const data = (await res.json()) as FipeOption[];
        if (Array.isArray(data)) setFipeModels(data);
      }
    } catch {
      // Ignore network errors cleanly
    } finally {
      setFipeLoading(false);
    }
  };

  const handleSelectFipeModel = async (modelCode: string) => {
    setSelectedModelCode(modelCode);
    setSelectedYearCode('');
    setFipeYears([]);
    if (!selectedBrandCode || !modelCode) return;

    setFipeLoading(true);
    try {
      const res = await fetch(
        `/api/fipe/brands/${encodeURIComponent(selectedBrandCode)}/models/${encodeURIComponent(modelCode)}/years`
      );
      if (res.ok) {
        const data = (await res.json()) as FipeOption[];
        if (Array.isArray(data)) setFipeYears(data);
      }
    } catch {
      // Ignore network errors cleanly
    } finally {
      setFipeLoading(false);
    }
  };

  const handleSelectFipeYear = async (yearCode: string) => {
    setSelectedYearCode(yearCode);
    if (!selectedBrandCode || !selectedModelCode || !yearCode) return;

    setFipeLoading(true);
    try {
      const res = await fetch(
        `/api/fipe/brands/${encodeURIComponent(selectedBrandCode)}/models/${encodeURIComponent(selectedModelCode)}/years/${encodeURIComponent(yearCode)}`
      );
      if (res.ok) {
        const raw = await res.json();
        const detail = parseFipeDetailResponse(raw);
        if (detail) {
          populatedFromPlateRef.current = false;
          setDraft((prev) => ({
            ...prev,
            brand: detail.brand || prev.brand,
            model: detail.model || prev.model,
            yearFab: detail.modelYear > 1950 ? detail.modelYear : prev.yearFab,
            yearModel: detail.modelYear > 1950 ? detail.modelYear : prev.yearModel,
            ...(detail.priceNumeric > 0 ? { fipePrice: detail.priceNumeric } : {}),
          }));
          setFipeRefPrice(detail.priceNumeric > 0 ? detail.priceNumeric : null);
          setFipeRefLabel(`${detail.model} · ${detail.modelYear}`);
          setErrors((prev) => {
            const next = { ...prev };
            delete next.brand;
            delete next.model;
            delete next.yearFab;
            delete next.yearModel;
            return next;
          });
        }
      }
    } catch {
      // Ignore network errors cleanly
    } finally {
      setFipeLoading(false);
    }
  };

  const handleAddExpense = (preset?: {
    category: ExpenseCategory;
    description: string;
  }) => {
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newExpense: VehicleExpense = {
      id,
      category: preset?.category ?? 'mecanica',
      description: preset?.description ?? '',
      amount: 0,
    };
    setDraft((prev) => ({
      ...prev,
      expenses: [...prev.expenses, newExpense],
    }));
    setPendingFocusExpense({
      id,
      target: preset ? 'amount' : 'description',
    });
  };

  const handleUpdateExpense = <K extends keyof VehicleExpense>(
    expenseId: string,
    field: K,
    value: VehicleExpense[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      expenses: prev.expenses.map((item) =>
        item.id === expenseId ? { ...item, [field]: value } : item
      ),
    }));
    clearErrorKey(`exp_${expenseId}`);
  };

  const handleRemoveExpense = (expenseId: string) => {
    setDraft((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((item) => item.id !== expenseId),
    }));
    clearErrorKey(`exp_${expenseId}`);
  };

  const validateAndSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || deleting) return;
    setSaveError(null);

    const preparedExpenses = draft.expenses
      .filter((exp) => exp.description.trim() !== '' || exp.amount > 0)
      .map((exp) => ({
        ...exp,
        description: exp.description.trim() || EXPENSE_CATEGORY_LABELS[exp.category],
      }));

    const cleanImageUrl = draft.imageUrl?.trim() || '';
    const normalizedDraft: Vehicle = {
      ...draft,
      plate: normalizePlate(draft.plate),
      brand: draft.brand.trim(),
      model: draft.model.trim(),
      color: draft.color.trim() || 'Não informada',
      imageUrl: cleanImageUrl || undefined,
      expenses: preparedExpenses,
    };

    const nextErrors = validateVehicleDraft(normalizedDraft, vehicles);
    if (cleanImageUrl.length > 500) {
      nextErrors.imageUrl = 'O link da foto deve ter no máximo 500 caracteres.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.yearFab || nextErrors.yearModel || nextErrors.imageUrl) {
        setShowMoreDetails(true);
      }
      return;
    }

    setSaving(true);
    try {
      await onSaveVehicle(normalizedDraft);
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar no Firebase. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Voltar para estoque"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
            {isEditing
              ? `${existingVehicle?.brand} ${existingVehicle?.model}`
              : 'Novo Veículo'}
          </h1>
        </div>

        <select
          id="select-editing-vehicle"
          aria-label="Selecionar veículo para edição"
          value={editingVehicleId ?? '__new__'}
          onChange={(e) => {
            const val = e.target.value;
            onSelectEditingVehicle(val === '__new__' ? null : val);
          }}
          className="w-full max-w-full min-w-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-slate-900 focus:outline-none sm:w-auto"
        >
          <option value="__new__">+ Cadastrar Novo Veículo</option>
          {activeVehicles.length > 0 && (
            <optgroup label="Em Estoque">
              {activeVehicles.map((car) => (
                <option key={car.id} value={car.id}>
                  {formatPlateDisplay(car.plate)} — {car.brand} {car.model}
                </option>
              ))}
            </optgroup>
          )}
          {soldVehicles.length > 0 && (
            <optgroup label="Vendidos">
              {soldVehicles.map((car) => (
                <option key={car.id} value={car.id}>
                  {formatPlateDisplay(car.plate)} — {car.brand} {car.model}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      <form
        onSubmit={validateAndSubmit}
        noValidate
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
      >
        {/* Left 8 Columns: Single Minimalist Form Sheet */}
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white lg:col-span-8">
          {/* 1. Veículo */}
          <section className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-xs font-semibold text-slate-500">
                  Veículo
                </h2>
                {!isSold && (
                  <button
                    type="button"
                    onClick={() => handleOpenFipePanel()}
                    className="cursor-pointer text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    {fipePanelOpen ? 'Ocultar FIPE' : 'Buscar via Tabela FIPE'}
                  </button>
                )}
              </div>
              {draft.plate && <MercosulPlate plate={draft.plate} size="sm" />}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-6">
              <div className="sm:col-span-2">
                <label htmlFor="veh-plate" className="block text-xs font-medium text-slate-600">
                  Placa *
                </label>
                <div className="mt-1 flex items-center rounded-lg border border-slate-200 bg-white focus-within:border-slate-900">
                  <input
                    id="veh-plate"
                    type="text"
                    maxLength={8}
                    value={formatPlateDisplay(draft.plate)}
                    onChange={(e) => handlePlateChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleLookupPlate();
                      }
                    }}
                    placeholder="BRA2E19"
                    className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-sm font-bold text-slate-900 uppercase placeholder:font-normal placeholder:text-slate-300 focus:outline-none"
                  />
                  {!isSold && (
                    <button
                      type="button"
                      onClick={() => void handleLookupPlate()}
                      disabled={plateLookupStatus === 'loading' || !isValidBrazilianPlate(draft.plate)}
                      aria-label="Consultar dados pela placa"
                      className="mr-1.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {plateLookupStatus === 'loading' ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Search className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>Puxar</span>
                    </button>
                  )}
                </div>
                {errors.plate && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.plate}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="veh-brand" className="block text-xs font-medium text-slate-600">
                  Marca *
                </label>
                <input
                  id="veh-brand"
                  type="text"
                  value={draft.brand}
                  onChange={(e) => handleFieldChange('brand', e.target.value)}
                  placeholder="Volkswagen"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
                />
                {errors.brand && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.brand}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="veh-model" className="block text-xs font-medium text-slate-600">
                  Modelo *
                </label>
                <input
                  id="veh-model"
                  type="text"
                  value={draft.model}
                  onChange={(e) => handleFieldChange('model', e.target.value)}
                  placeholder="T-Cross Highline"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
                />
                {errors.model && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.model}</p>
                )}
              </div>

              <div className="sm:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  {isSold ? (
                    <span className="text-xs font-semibold text-slate-600">
                      Status: <strong className="text-slate-900">Vendido</strong>
                    </span>
                  ) : (
                    <div
                      role="group"
                      aria-label="Status do veículo"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/70 p-0.5"
                    >
                      {(
                        [
                          { id: 'em_preparacao', label: 'Em Preparação' },
                          { id: 'disponivel', label: 'Disponível para Venda' },
                        ] as const
                      ).map((opt) => {
                        const active = draft.status === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleFieldChange('status', opt.id)}
                            aria-pressed={active}
                            className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowMoreDetails((prev) => !prev)}
                    aria-expanded={showMoreDetails}
                    className="cursor-pointer text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
                  >
                    {showMoreDetails
                      ? 'Ocultar detalhes'
                      : `Detalhes (${draft.yearFab}/${draft.yearModel}${draft.color ? ` · ${draft.color}` : ''}${draft.mileage > 0 ? ` · ${formatMileage(draft.mileage)}` : ''}${draft.imageUrl?.trim() ? ' · Com foto' : ''})`}
                  </button>
                </div>
              </div>

              {showMoreDetails && (
                <>
                  <div className="sm:col-span-1">
                    <label htmlFor="veh-year-fab" className="block text-xs font-medium text-slate-600">
                      Fab.
                    </label>
                    <input
                      id="veh-year-fab"
                      type="number"
                      min={1980}
                      max={2030}
                      value={draft.yearFab || ''}
                      onChange={(e) =>
                        handleFieldChange('yearFab', Number.parseInt(e.target.value || '0', 10))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                    />
                    {errors.yearFab && (
                      <p className="mt-1 text-xs font-medium text-red-600">{errors.yearFab}</p>
                    )}
                  </div>

                  <div className="sm:col-span-1">
                    <label htmlFor="veh-year-model" className="block text-xs font-medium text-slate-600">
                      Mod.
                    </label>
                    <input
                      id="veh-year-model"
                      type="number"
                      min={1980}
                      max={2031}
                      value={draft.yearModel || ''}
                      onChange={(e) =>
                        handleFieldChange('yearModel', Number.parseInt(e.target.value || '0', 10))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                    />
                    {errors.yearModel && (
                      <p className="mt-1 text-xs font-medium text-red-600">{errors.yearModel}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="veh-color" className="block text-xs font-medium text-slate-600">
                      Cor
                    </label>
                    <input
                      id="veh-color"
                      type="text"
                      value={draft.color}
                      onChange={(e) => handleFieldChange('color', e.target.value)}
                      placeholder="Branco"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label htmlFor="veh-mileage" className="block text-xs font-medium text-slate-600">
                      KM
                    </label>
                    <input
                      id="veh-mileage"
                      type="number"
                      min={0}
                      step={100}
                      value={draft.mileage > 0 ? draft.mileage : ''}
                      placeholder="42000"
                      onChange={(e) =>
                        handleFieldChange(
                          'mileage',
                          Math.max(0, Number.parseInt(e.target.value || '0', 10))
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm text-slate-900 tabular-nums placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label htmlFor="veh-entry-date" className="block text-xs font-medium text-slate-600">
                      Entrada
                    </label>
                    <input
                      id="veh-entry-date"
                      type="date"
                      value={draft.entryDate}
                      onChange={(e) => handleFieldChange('entryDate', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label htmlFor="veh-image-url" className="block text-xs font-medium text-slate-600">
                      Foto do veículo (URL opcional)
                    </label>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        <VehiclePhoto
                          key={draft.imageUrl || 'empty'}
                          imageUrl={draft.imageUrl?.trim() || undefined}
                          brand={draft.brand || 'Veículo'}
                          model={draft.model}
                          color={draft.color}
                        />
                      </div>
                      <input
                        id="veh-image-url"
                        type="url"
                        maxLength={500}
                        value={draft.imageUrl ?? ''}
                        onChange={(e) => handleFieldChange('imageUrl', e.target.value)}
                        placeholder="https://exemplo.com/foto-do-carro.jpg"
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
                      />
                      {draft.imageUrl && (
                        <button
                          type="button"
                          onClick={() => handleFieldChange('imageUrl', '')}
                          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                    {errors.imageUrl && (
                      <p className="mt-1 text-xs font-medium text-red-600">{errors.imageUrl}</p>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Duplicate plate quick-open notice */}
            {duplicateVehicleByPlate && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                <span>
                  Placa já cadastrada no estoque ({duplicateVehicleByPlate.brand}{' '}
                  {duplicateVehicleByPlate.model}).
                </span>
                <button
                  type="button"
                  onClick={() => onSelectEditingVehicle(duplicateVehicleByPlate.id)}
                  className="cursor-pointer font-semibold text-amber-950 underline underline-offset-2"
                >
                  Abrir ficha existente
                </button>
              </div>
            )}

            {/* Plate Lookup Result Strip */}
            {plateLookupStatus === 'success' && plateLookupData && (
              <div
                data-testid="plate-lookup-summary"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-900"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold">Dados preenchidos pela placa</span>
                  {(plateLookupData.fuel || plateLookupData.city) && (
                    <span className="text-emerald-700">
                      ·{' '}
                      {[
                        plateLookupData.fuel,
                        plateLookupData.city
                          ? `${plateLookupData.city}${plateLookupData.state ? `/${plateLookupData.state}` : ''}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {plateLookupData.fipeMatches.length > 1 && (
                    <select
                      aria-label="Selecionar versão FIPE correspondente"
                      value={selectedFipeIndex}
                      onChange={(e) => handleSelectFipeMatch(Number.parseInt(e.target.value, 10))}
                      className="max-w-full cursor-pointer rounded border border-emerald-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                    >
                      {plateLookupData.fipeMatches.map((item, idx) => (
                        <option key={`${item.codeFipe}-${idx}`} value={idx}>
                          {item.model} ({item.price})
                        </option>
                      ))}
                    </select>
                  )}

                  {fipeRefPrice !== null && fipeRefPrice > 0 ? (
                    <span
                      data-testid="plate-fipe-price"
                      className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-emerald-950 tabular-nums"
                      title={fipeRefLabel ?? undefined}
                    >
                      <span className="font-sans text-[11px] font-medium text-emerald-700">
                        FIPE
                      </span>
                      {formatBRL(fipeRefPrice)}
                    </span>
                  ) : (
                    !fipePanelOpen && (
                      <button
                        type="button"
                        onClick={() => handleOpenFipePanel(true)}
                        className="cursor-pointer font-semibold text-emerald-900 underline underline-offset-2"
                      >
                        FIPE não localizada · Buscar manual
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {/* Plate Lookup Error Notice */}
            {plateLookupStatus === 'error' && plateLookupMessage && !duplicateVehicleByPlate && (
              <div
                role="status"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"
              >
                <span>{plateLookupMessage}</span>
                {!fipePanelOpen && (
                  <button
                    type="button"
                    onClick={() => handleOpenFipePanel(true)}
                    className="cursor-pointer font-semibold text-blue-700 hover:underline"
                  >
                    Buscar na FIPE
                  </button>
                )}
              </div>
            )}

            {/* FIPE Cascade Fallback / Quick Picker */}
            {fipePanelOpen && !isSold && (
              <div
                data-testid="fipe-cascade-panel"
                className="mt-3 grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3"
              >
                <div>
                  <label htmlFor="fipe-brand" className="block text-[11px] font-medium text-slate-500">
                    Marca FIPE
                  </label>
                  <select
                    id="fipe-brand"
                    value={selectedBrandCode}
                    onChange={(e) => void handleSelectFipeBrand(e.target.value)}
                    disabled={fipeLoading && fipeBrands.length === 0}
                    className="mt-1 w-full cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">
                      {fipeBrands.length === 0 ? 'Carregando marcas...' : 'Selecione a marca'}
                    </option>
                    {fipeBrands.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="fipe-model" className="block text-[11px] font-medium text-slate-500">
                    Modelo FIPE
                  </label>
                  <select
                    id="fipe-model"
                    value={selectedModelCode}
                    onChange={(e) => void handleSelectFipeModel(e.target.value)}
                    disabled={!selectedBrandCode || fipeModels.length === 0}
                    className="mt-1 w-full cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="">Selecione o modelo</option>
                    {fipeModels.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="fipe-year" className="block text-[11px] font-medium text-slate-500">
                    Ano FIPE
                  </label>
                  <select
                    id="fipe-year"
                    value={selectedYearCode}
                    onChange={(e) => void handleSelectFipeYear(e.target.value)}
                    disabled={!selectedModelCode || fipeYears.length === 0}
                    className="mt-1 w-full cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="">Selecione o ano</option>
                    {fipeYears.map((y) => (
                      <option key={y.code} value={y.code}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </section>

          {/* 2. Compra & Margens (or Venda Registrada for sold vehicles) */}
          <section className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-500">
                {isSold ? 'Aquisição e Venda' : 'Compra e Margens'}
              </h2>
              {!isSold && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {MARGIN_PRESETS.map((preset) => {
                    const active =
                      draft.minProfit === preset.min && draft.idealProfit === preset.ideal;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({
                            ...prev,
                            minProfit: preset.min,
                            idealProfit: preset.ideal,
                          }));
                          clearErrorKey('idealProfit');
                        }}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="veh-purchase-cost" className="block text-xs font-medium text-slate-600">
                  Aquisição (R$) *
                </label>
                <div className="mt-1">
                  <CurrencyInput
                    id="veh-purchase-cost"
                    value={draft.purchaseCost}
                    onChange={(val) => handleFieldChange('purchaseCost', val)}
                    placeholder="68.000,00"
                  />
                </div>
                {fipeRefPrice !== null && fipeRefPrice > 0 ? (
                  <div
                    data-testid="fipe-ref-hint"
                    className="mt-1.5 flex items-center justify-between gap-2"
                    title={fipeRefLabel ?? undefined}
                  >
                    <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                      Tabela FIPE: {formatBRL(fipeRefPrice)}
                    </span>
                    {!isSold && draft.purchaseCost !== fipeRefPrice && (
                      <button
                        type="button"
                        onClick={() => handleFieldChange('purchaseCost', fipeRefPrice)}
                        className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                      >
                        Aplicar FIPE
                      </button>
                    )}
                  </div>
                ) : (
                  isEditing &&
                  !isSold &&
                  isValidBrazilianPlate(draft.plate) && (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">Sem FIPE salva</span>
                      <button
                        type="button"
                        disabled={plateLookupStatus === 'loading'}
                        onClick={() => void handleLookupPlate()}
                        className="cursor-pointer text-[11px] font-medium text-blue-700 hover:underline disabled:opacity-50"
                      >
                        {plateLookupStatus === 'loading' ? 'Consultando...' : 'Atualizar FIPE'}
                      </button>
                    </div>
                  )
                )}
                {errors.purchaseCost && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.purchaseCost}</p>
                )}
              </div>

              {isSold && draft.sale ? (
                <div className="sm:col-span-2">
                  <span className="block text-xs font-medium text-slate-600">
                    Venda Registrada
                  </span>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatBRL(draft.sale.salePrice)}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatDateBR(draft.sale.saleDate)} · {draft.sale.buyerName}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label htmlFor="veh-min-profit" className="block text-xs font-medium text-slate-600">
                      Lucro Mínimo (R$)
                    </label>
                    <div className="mt-1">
                      <CurrencyInput
                        id="veh-min-profit"
                        value={draft.minProfit}
                        onChange={(val) => handleFieldChange('minProfit', val)}
                        placeholder="5.000,00"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="veh-ideal-profit" className="block text-xs font-medium text-slate-600">
                      Lucro Ideal (R$)
                    </label>
                    <div className="mt-1">
                      <CurrencyInput
                        id="veh-ideal-profit"
                        value={draft.idealProfit}
                        onChange={(val) => handleFieldChange('idealProfit', val)}
                        placeholder="10.000,00"
                      />
                    </div>
                    {errors.idealProfit && (
                      <p className="mt-1 text-xs font-medium text-red-600">{errors.idealProfit}</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 3. Despesas (clean flat rows with 1-click presets) */}
          <section className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-xs font-semibold text-slate-500">
                  Despesas ({draft.expenses.length})
                </h2>
                {pricing.expensesTotal > 0 && (
                  <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    · {formatBRL(pricing.expensesTotal)}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleAddExpense()}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-900 hover:text-blue-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Outra despesa</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {QUICK_EXPENSE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleAddExpense(preset)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Plus className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {draft.expenses.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                Toque em um atalho acima para lançar rápido (ou adicione uma despesa personalizada).
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {draft.expenses.map((expense, index) => {
                  const rowError = errors[`exp_${expense.id}`];
                  return (
                    <div key={expense.id} className="py-2.5">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-center">
                        <div className="sm:col-span-3">
                          <select
                            id={`exp-cat-${expense.id}`}
                            aria-label={`Categoria da despesa ${index + 1}`}
                            value={expense.category}
                            onChange={(e) =>
                              handleUpdateExpense(
                                expense.id,
                                'category',
                                e.target.value as ExpenseCategory
                              )
                            }
                            className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                          >
                            {Object.entries(EXPENSE_CATEGORY_LABELS).map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-5">
                          <input
                            ref={(el) => {
                              expenseDescRefs.current[expense.id] = el;
                            }}
                            id={`exp-desc-${expense.id}`}
                            type="text"
                            aria-label={`Descrição da despesa ${index + 1}`}
                            value={expense.description}
                            onChange={(e) =>
                              handleUpdateExpense(expense.id, 'description', e.target.value)
                            }
                            placeholder={EXPENSE_CATEGORY_LABELS[expense.category]}
                            className={`w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-300 focus:border-slate-900 focus:outline-none ${
                              rowError ? 'border-red-300' : 'border-slate-200'
                            }`}
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <CurrencyInput
                            inputRef={(el) => {
                              expenseAmountRefs.current[expense.id] = el;
                            }}
                            id={`exp-val-${expense.id}`}
                            aria-label={`Valor da despesa ${index + 1}`}
                            value={expense.amount}
                            onChange={(val) => handleUpdateExpense(expense.id, 'amount', val)}
                          />
                        </div>

                        <div className="flex justify-end sm:col-span-1">
                          <button
                            type="button"
                            onClick={() => handleRemoveExpense(expense.id)}
                            aria-label={`Remover despesa ${expense.description || index + 1}`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      {rowError && (
                        <p className="mt-1 text-xs font-medium text-red-600">{rowError}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Minimalist Live Summary */}
        <aside
          aria-label="Motor de Cálculo Automático"
          className="lg:sticky lg:top-20 lg:col-span-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-semibold text-slate-500">
              Resumo Automático
            </h2>

            <dl className="mt-4 space-y-2.5 text-sm">
              {fipeRefPrice !== null && fipeRefPrice > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Tabela FIPE</dt>
                  <dd
                    data-testid="summary-fipe-price"
                    className="font-mono font-semibold text-slate-900 tabular-nums"
                  >
                    {formatBRL(fipeRefPrice)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Aquisição</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {formatBRL(draft.purchaseCost)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Despesas</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {formatBRL(pricing.expensesTotal)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                <dt className="font-medium text-slate-900">Investido</dt>
                <dd
                  data-testid="calc-total-invested"
                  className="font-mono font-bold text-slate-900 tabular-nums"
                >
                  {formatBRL(pricing.totalInvested)}
                </dd>
              </div>
            </dl>

            {isSold && draft.sale ? (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">Valor Vendido</span>
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatBRL(draft.sale.salePrice)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-xs font-medium text-slate-600">
                      Lucro Realizado
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      Margem {realizedMargin.toFixed(1).replace('.', ',')}%
                    </span>
                  </div>
                  <span
                    data-testid="calc-realized-profit"
                    className={`font-mono text-xl font-bold tabular-nums ${
                      realizedProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {realizedProfit >= 0 ? '+' : ''}
                    {formatBRL(realizedProfit)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-xs font-medium text-slate-600">
                      Preço Sugerido
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {draft.purchaseCost > 0
                        ? `+${formatBRL(draft.idealProfit)} · ${calculateMarginPercent(draft.idealProfit, pricing.suggestedPrice).toFixed(1).replace('.', ',')}%`
                        : 'Informe a aquisição'}
                    </span>
                  </div>
                  <span
                    data-testid="calc-suggested-price"
                    className={`font-mono text-xl font-bold tabular-nums ${
                      draft.purchaseCost > 0 ? 'text-emerald-700' : 'text-slate-300'
                    }`}
                  >
                    {draft.purchaseCost > 0 ? formatBRL(pricing.suggestedPrice) : '—'}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-xs font-medium text-slate-600">
                      Preço Mínimo
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {draft.purchaseCost > 0
                        ? `+${formatBRL(draft.minProfit)} · ${calculateMarginPercent(draft.minProfit, pricing.minPrice).toFixed(1).replace('.', ',')}%`
                        : 'Informe a aquisição'}
                    </span>
                  </div>
                  <span
                    data-testid="calc-min-price"
                    className={`font-mono text-lg font-bold tabular-nums ${
                      draft.purchaseCost > 0 ? 'text-amber-700' : 'text-slate-300'
                    }`}
                  >
                    {draft.purchaseCost > 0 ? formatBRL(pricing.minPrice) : '—'}
                  </span>
                </div>

                {draft.purchaseCost > 0 && (
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    <span className="text-slate-500">Folga de negociação</span>
                    <span className="font-mono font-medium text-slate-700 tabular-nums">
                      {formatBRL(pricing.negotiationMargin)}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 space-y-2 border-t border-slate-100 pt-4">
              {saveError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {saveError}
                </p>
              )}

              {isSold ? (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs text-slate-600">
                  Veículo vendido — registro finalizado para edição (você pode excluir abaixo se necessário).
                </p>
              ) : (
                <button
                  type="submit"
                  disabled={saving || deleting}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {saving
                      ? 'Salvando...'
                      : isEditing
                        ? 'Salvar Alterações'
                        : 'Cadastrar Veículo'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={saving || deleting}
                onClick={onCancel}
                className="w-full cursor-pointer rounded-lg py-2 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-50"
              >
                {isSold ? 'Voltar' : 'Cancelar'}
              </button>
            </div>

            {isEditing && existingVehicle && canDelete && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                {confirmingDelete ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-red-700">Excluir veículo?</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deleting || saving}
                        onClick={async () => {
                          setDeleting(true);
                          setSaveError(null);
                          try {
                            await onDeleteVehicle(existingVehicle.id);
                          } catch (error) {
                            setSaveError(
                              error instanceof Error
                                ? error.message
                                : 'Não foi possível excluir o veículo.'
                            );
                          } finally {
                            setDeleting(false);
                          }
                        }}
                        className="cursor-pointer rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {deleting ? 'Excluindo...' : 'Confirmar'}
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => setConfirmingDelete(false)}
                        className="cursor-pointer text-xs text-slate-500 hover:text-slate-900"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 py-1 text-xs font-medium text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Excluir Veículo</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}
