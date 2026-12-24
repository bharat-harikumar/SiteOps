'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useNavRouter } from '@/lib/nav/useNavRouter';
import { AlertCircle, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { notifyError } from '@/lib/ui/toast';

import { UnitSelect, type UnitOption } from '@/components/logs/UnitSelect';
import { requestJson } from '@/lib/http/client';
import { createIdempotencyKeys, IDEMPOTENCY_HEADER } from '@/lib/http/idempotencyKey';
import { useCatalogNames } from '@/lib/catalog/useCatalogNames';
import { filterToAllowedCanonical } from '@/lib/catalog/selectors';
import { labourDefaultTypes, materialDefaultTypes } from '@/lib/validation/schemas';
import { Button } from '@/components/ui/Button';
import { CountInput } from '@/components/ui/CountInput';
import { Field, TextInput } from '@/components/ui/Field';
import { PageHeading, PageStack } from '@/components/ui/page-primitives';
import { Segmented } from '@/components/ui/Segmented';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Surface';

export type TransferSiteOption = {
  siteId: string;
  name: string;
  location?: string;
};

type Props = {
  sites: TransferSiteOption[];
  defaultFromSiteId?: string;
  onSuccess?: () => void;
};

type ResourceType = 'Labour' | 'Materials';

export function TransferForm({ sites, defaultFromSiteId, onSuccess }: Props) {
  const router = useNavRouter();
  // One Idempotency-Key per submission: a retry of the same data cannot save twice.
  const [idemKeys] = useState(createIdempotencyKeys);
  const [isLoading, setIsLoading] = useState(false);

  // Live catalog instead of hardcoded option lists, so transfers stay in sync
  // with the admin-managed Labour/Materials types. Transfers still write pg-enum
  // columns, so filter to enum-accepted values until the enum→varchar migration.
  const { names: labourCatalog, loading: labourLoading } = useCatalogNames('Labour');
  const { names: materialCatalog, loading: materialLoading } = useCatalogNames('Materials');
  const labourWorkTypes = filterToAllowedCanonical(labourCatalog, labourDefaultTypes);
  const materialTypes = filterToAllowedCanonical(materialCatalog, materialDefaultTypes);

  const [fromSiteId, setFromSiteId] = useState(defaultFromSiteId || '');
  const [toSiteId, setToSiteId] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('Materials');
  const [workTypeEnum, setWorkTypeEnum] = useState<string>('');
  const [materialTypeEnum, setMaterialTypeEnum] = useState<string>('');
  const [unit, setUnit] = useState<UnitOption | null>(null);
  const [quantity, setQuantity] = useState('');
  const [remarks, setRemarks] = useState('');

  // Default the selection to the first catalog option once it loads, without
  // clobbering a choice the user already made.
  useEffect(() => {
    if (!workTypeEnum && labourWorkTypes.length) setWorkTypeEnum(labourWorkTypes[0]);
  }, [labourWorkTypes, workTypeEnum]);
  useEffect(() => {
    if (!materialTypeEnum && materialTypes.length) setMaterialTypeEnum(materialTypes[0]);
  }, [materialTypes, materialTypeEnum]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!fromSiteId || !toSiteId) {
      toast.error('Select both sites');
      return;
    }
    if (fromSiteId === toSiteId) {
      toast.error('Source and destination sites must differ');
      return;
    }

    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error('Quantity must be positive');
      return;
    }

    if (resourceType === 'Labour' && !workTypeEnum) {
      toast.error('Select a work type');
      return;
    }
    if (resourceType === 'Materials' && !materialTypeEnum) {
      toast.error('Select a material type');
      return;
    }

    if (resourceType === 'Materials' && !unit) {
      toast.error('Select a unit for material transfers');
      return;
    }

    const payload: Record<string, unknown> = {
      fromSiteId,
      toSiteId,
      resourceType,
      quantity: qty,
      remarks: remarks || undefined,
    };

    if (resourceType === 'Labour') {
      payload.workTypeMode = 'default_enum';
      payload.workTypeEnum = workTypeEnum;
    } else {
      payload.materialTypeMode = 'default_enum';
      payload.materialTypeEnum = materialTypeEnum;
      // The guard above returns before this branch when no unit is picked.
      payload.unitMode = unit!.mode;
      if (unit!.mode === 'master') payload.unitMasterId = unit!.unitId;
      else payload.unitCustomId = unit!.unitId;
    }

    setIsLoading(true);
    const body = JSON.stringify(payload);
    const res = await requestJson<{ transferId: string }>('/api/transfers', {
      method: 'POST',
      headers: { 'content-type': 'application/json', [IDEMPOTENCY_HEADER]: idemKeys.keyFor(body) },
      body,
    });
    setIsLoading(false);

    if (!res.ok) {
      notifyError(res);
      return;
    }
    idemKeys.clear();

    toast.success('Transfer request submitted');
    if (onSuccess) onSuccess();
    else router.replace(`/app/sites/${fromSiteId}`);
  }

  return (
    <PageStack className="mx-auto w-full max-w-2xl">
      <PageHeading title="Transfer resources" subtitle="Move labour or materials from one site to another" />

      <form onSubmit={handleSubmit} className="grid gap-card">
        <Card className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="transfer-from-site" label="From site">
              <Select
                id="transfer-from-site"
                required
                value={fromSiteId}
                onChange={setFromSiteId}
                options={[
                  { value: "", label: "Select site" },
                  ...sites.map((s) => ({ value: s.siteId, label: s.name })),
                ]}
              />
            </Field>
            <Field id="transfer-to-site" label="To site">
              <Select
                id="transfer-to-site"
                required
                value={toSiteId}
                onChange={setToSiteId}
                options={[
                  { value: "", label: "Select site" },
                  ...sites.filter((s) => s.siteId !== fromSiteId).map((s) => ({ value: s.siteId, label: s.name })),
                ]}
              />
            </Field>
          </div>

          <div className="grid gap-1.5">
            {/* This names a pair of toggle buttons, not a form control. */}
            <p className="text-sm font-medium text-ink-muted" aria-hidden="true">Resource Type</p>
            <Segmented<ResourceType>
              label="Resource Type"
              value={resourceType}
              onChange={setResourceType}
              options={[
                { value: 'Materials', label: 'Material' },
                { value: 'Labour', label: 'Workforce' },
              ]}
            />
          </div>

          {resourceType === 'Labour' ? (
            <Field id="transfer-work-type" label="Work Type">
              <Select
                id="transfer-work-type"
                value={workTypeEnum}
                onChange={setWorkTypeEnum}
                disabled={labourLoading}
                options={[
                  { value: "", label: labourLoading ? 'Loading…' : labourWorkTypes.length ? 'Select…' : 'No work types available' },
                  ...labourWorkTypes.map((v) => ({ value: v, label: v })),
                ]}
              />
            </Field>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="transfer-material-type" label="Material Type">
                <Select
                  id="transfer-material-type"
                  value={materialTypeEnum}
                  onChange={setMaterialTypeEnum}
                  disabled={materialLoading}
                  options={[
                    { value: "", label: materialLoading ? 'Loading…' : materialTypes.length ? 'Select…' : 'No material types available' },
                    ...materialTypes.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </Field>
              {/* UnitSelect renders its own label. */}
              <UnitSelect label="Unit" value={unit} onChange={setUnit} required />
            </div>
          )}

          <Field id="transfer-quantity" label="Quantity">
            {resourceType === 'Labour' ? (
              <CountInput
                id="transfer-quantity"
                label="Quantity"
                value={quantity}
                onChange={setQuantity}
                rules={{ min: 0, step: 0.01, required: true }}
                slider
                floor={20}
              />
            ) : (
              <TextInput id="transfer-quantity" type="number" inputMode="decimal" min="0" step="0.01" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            )}
          </Field>

          <Field id="transfer-remarks" label="Transfer Remarks">
            <textarea id="transfer-remarks" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="field-box w-full resize-none px-4 py-3 text-base" placeholder="Add loading/transport details..." />
          </Field>
        </Card>

        <p className="flex items-start gap-3 rounded-card bg-warning-soft px-4 py-3 text-sm text-warning">
          <AlertCircle className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />
          The transfer stays pending until an admin approves it
        </p>

        <Button type="submit" icon={Truck} loading={isLoading}>
          Request transfer
        </Button>
      </form>
    </PageStack>
  );
}
