import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, Loader2, X } from 'lucide-react';
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  type SaleRecord,
  type Vehicle,
} from '../types/vehicle';
import {
  calculateVehiclePricing,
  formatBRL,
  formatPlateDisplay,
  roundBrl,
} from '../utils/pricing';
import { CurrencyInput } from './CurrencyInput';
import { MercosulPlate } from './MercosulPlate';

interface RegisterSaleModalProps {
  isOpen: boolean;
  availableVehicles: Vehicle[];
  initialVehicleId: string | null;
  editingVehicle?: Vehicle | null;
  knownSalespeople?: string[];
  onClose: () => void;
  onConfirmSale: (vehicleId: string, sale: SaleRecord) => Promise<void>;
}

export function RegisterSaleModal({
  isOpen,
  availableVehicles,
  initialVehicleId,
  editingVehicle = null,
  knownSalespeople = [],
  onClose,
  onConfirmSale,
}: RegisterSaleModalProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [salePrice, setSalePrice] = useState<number>(0);
  const [buyerName, setBuyerName] = useState('');
  const [salesperson, setSalesperson] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('financiamento');
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEditingSale = Boolean(editingVehicle && editingVehicle.status === 'vendido');
  const selectableVehicles =
    isEditingSale && editingVehicle ? [editingVehicle] : availableVehicles;

  useEffect(() => {
    if (!isOpen) return;
    setSaving(false);
    setSubmitError(null);
    setErrors({});

    if (editingVehicle && editingVehicle.status === 'vendido') {
      const pricing = calculateVehiclePricing(editingVehicle);
      setSelectedId(editingVehicle.id);
      setSalePrice(editingVehicle.sale?.salePrice ?? pricing.suggestedPrice);
      setBuyerName(editingVehicle.sale?.buyerName ?? '');
      setSalesperson(editingVehicle.sale?.salesperson ?? '');
      setPaymentMethod(editingVehicle.sale?.paymentMethod ?? 'financiamento');
      setSaleDate(
        editingVehicle.sale?.saleDate || new Date().toISOString().slice(0, 10)
      );
      return;
    }

    const defaultCar =
      availableVehicles.find((v) => v.id === initialVehicleId) ??
      availableVehicles[0] ??
      null;
    if (defaultCar) {
      const pricing = calculateVehiclePricing(defaultCar);
      setSelectedId(defaultCar.id);
      setSalePrice(pricing.suggestedPrice);
    } else {
      setSelectedId('');
      setSalePrice(0);
    }
    setBuyerName('');
    setSalesperson(knownSalespeople.length === 1 ? knownSalespeople[0] : '');
    setPaymentMethod('financiamento');
    setSaleDate(new Date().toISOString().slice(0, 10));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialVehicleId, editingVehicle, availableVehicles]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, saving]);

  if (!isOpen) return null;

  const selectedVehicle =
    selectableVehicles.find((v) => v.id === selectedId) ?? null;
  const pricing = selectedVehicle
    ? calculateVehiclePricing(selectedVehicle)
    : null;
  const realizedProfit = pricing
    ? roundBrl(salePrice - pricing.totalInvested)
    : 0;

  const handleVehicleChange = (newId: string) => {
    setSelectedId(newId);
    const car = selectableVehicles.find((v) => v.id === newId);
    if (car) {
      setSalePrice(calculateVehiclePricing(car).suggestedPrice);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const nextErrors: Record<string, string> = {};
    if (!selectedVehicle) {
      nextErrors.vehicle = 'Selecione um veículo disponível.';
    }
    if (salePrice <= 0) {
      nextErrors.salePrice = 'Informe um valor de venda válido.';
    }
    if (!salesperson.trim()) {
      nextErrors.salesperson = 'Selecione ou informe o vendedor.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setSubmitError(null);
    try {
      await onConfirmSale(selectedVehicle!.id, {
        salePrice: roundBrl(salePrice),
        saleDate,
        buyerName: buyerName.trim() || 'Cliente Balcão',
        salesperson: salesperson.trim(),
        paymentMethod,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível salvar a venda. Tente novamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-sale-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:max-h-[90vh] sm:rounded-2xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5 sm:px-6 sm:py-4">
          <h2
            id="register-sale-title"
            className="font-display text-base font-bold text-slate-900"
          >
            {isEditingSale ? 'Editar Venda' : 'Registrar Venda'}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fechar registro de venda"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {selectableVehicles.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm text-slate-600">
              Todos os veículos cadastrados já foram vendidos.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Fechar
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex-1 space-y-4 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}
            <div>
              <label
                htmlFor="sale-vehicle-select"
                className="block text-xs font-medium text-slate-600"
              >
                Veículo *
              </label>
              <select
                id="sale-vehicle-select"
                value={selectedId}
                disabled={isEditingSale || saving}
                onChange={(e) => handleVehicleChange(e.target.value)}
                className="mt-1 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600"
              >
                {selectableVehicles.map((car) => (
                  <option key={car.id} value={car.id}>
                    {formatPlateDisplay(car.plate)} — {car.brand} {car.model}
                  </option>
                ))}
              </select>
            </div>

            {selectedVehicle && pricing && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-3 text-xs tabular-nums">
                <MercosulPlate plate={selectedVehicle.plate} size="sm" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-500">
                    Investido{' '}
                    <strong className="font-mono text-slate-900">
                      {formatBRL(pricing.totalInvested)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSalePrice(pricing.minPrice)}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      salePrice === pricing.minPrice
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Mínimo {formatBRL(pricing.minPrice)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalePrice(pricing.suggestedPrice)}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      salePrice === pricing.suggestedPrice
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Sugerido {formatBRL(pricing.suggestedPrice)}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sale-final-price"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Valor Final da Venda (R$) *
                </label>
                <div className="mt-1.5">
                  <CurrencyInput
                    id="sale-final-price"
                    value={salePrice}
                    onChange={(val) => {
                      setSalePrice(val);
                      if (errors.salePrice) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.salePrice;
                          return next;
                        });
                      }
                    }}
                  />
                </div>
                {errors.salePrice && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.salePrice}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="sale-salesperson"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Vendedor Responsável *
                </label>
                <input
                  id="sale-salesperson"
                  type="text"
                  value={salesperson}
                  onChange={(e) => {
                    setSalesperson(e.target.value);
                    if (errors.salesperson) {
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.salesperson;
                        return next;
                      });
                    }
                  }}
                  placeholder="Ex: Rafael Mendes"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                {knownSalespeople.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {knownSalespeople.map((name) => {
                      const active = salesperson.trim() === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            setSalesperson(name);
                            if (errors.salesperson) {
                              setErrors((prev) => {
                                const next = { ...prev };
                                delete next.salesperson;
                                return next;
                              });
                            }
                          }}
                          className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.salesperson && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.salesperson}</p>
                )}
              </div>
            </div>

            {pricing && (
              <div
                className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
                  salePrice >= pricing.suggestedPrice
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : salePrice >= pricing.minPrice
                      ? 'border-blue-200 bg-blue-50 text-blue-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {salePrice >= pricing.minPrice ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {salePrice >= pricing.suggestedPrice
                      ? 'Meta ideal atingida'
                      : salePrice >= pricing.minPrice
                        ? 'Dentro do piso autorizado'
                        : 'Abaixo do piso mínimo'}
                  </span>
                </span>
                <span className="font-mono font-bold tabular-nums">
                  Lucro: {realizedProfit >= 0 ? '+' : ''}
                  {formatBRL(realizedProfit)}
                </span>
              </div>
            )}

            <div>
              <span className="block text-xs font-semibold text-slate-700">
                Forma de Pagamento
              </span>
              <div
                role="group"
                aria-label="Forma de pagamento"
                className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => {
                  const active = paymentMethod === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPaymentMethod(key as PaymentMethod)}
                      aria-pressed={active}
                      className={`cursor-pointer rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sale-buyer-name"
                  className="block text-xs font-medium text-slate-600"
                >
                  Comprador (opcional)
                </label>
                <input
                  id="sale-buyer-name"
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Cliente Balcão"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sale-date"
                  className="block text-xs font-medium text-slate-600"
                >
                  Data da Venda
                </label>
                <input
                  id="sale-date"
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="min-h-[44px] cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 sm:flex-initial"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{isEditingSale ? 'Salvar Alterações' : 'Confirmar Venda'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
