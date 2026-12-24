'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useNavRouter } from '@/lib/nav/useNavRouter';
import { ArrowDown } from 'lucide-react';
import { toast } from 'sonner';
import { notifyError } from '@/lib/ui/toast';

import { isQueuedReply } from '@/lib/pwa/outbox';
import { FormSession } from '@/components/logs/FormSession';
import { UnitSelect, type UnitOption } from '@/components/logs/UnitSelect';
import { requestJson } from '@/lib/http/client';
import { IDEMPOTENCY_HEADER } from '@/lib/http/idempotencyKey';
import { useCatalogNames } from '@/lib/catalog/useCatalogNames';
import { filterToAllowedCanonical } from '@/lib/catalog/selectors';
import { labourDefaultTypes, materialDefaultTypes } from '@/lib/validation/schemas';
import { Button } from '@/components/ui/Button';
import { CountInput } from '@/components/ui/CountInput';
import { Field, TextArea } from '@/components/ui/Field';
import { PageHeading } from '@/components/ui/page-primitives';
import { Segmented } from '@/components/ui/Segmented';
import { Select } from '@/components/ui/Select';
import { Card, Tile } from '@/components/ui/Surface';
import type { Draft } from '@/lib/ui/draft';

export type TransferSiteOption = {
  siteId: string;
  name: string;
  location?: string;
};

type Props = {
  sites: TransferSiteOption[];
  defaultFromSiteId?: string;
};

type ResourceType = 'Labour' | 'Materials';

type Typed = {
  fromSiteId: string;
  toSiteId: string;
  resourceType: ResourceType;
  workTypeEnum: string;
  materialTypeEnum: string;
  unit: UnitOption | null;
  quantity: string;
  remarks: string;
};

export function TransferForm(props: Props) {
  return (
    <>
      <PageHeading title="Transfer" subtitle="Move stock or people" />
      <FormSession<Typed> draftKey={`transfer:${props.defaultFromSiteId ?? ''}`}>
        {({ draft, onKept }) => <FilledForm {...props} draft={draft} onKept={onKept} />}
      </FormSession>
    </>
  );
}

function FilledForm({ sites, defaultFromSiteId, draft, onKept }: Props & { draft: Draft<Typed>; onKept: (fromSiteId: string) => void }) {
  const router = useNavRouter();
  const [tried, setTried] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Live catalog instead of hardcoded option lists, so transfers stay in sync
  // with the admin-managed Labour/Materials types. Transfers still write pg-enum
  // columns, so filter to enum-accepted values until the enum→varchar migration.
  const { names: labourCatalog, loading: labourLoading } = useCatalogNames('Labour');
  const { names: materialCatalog, loading: materialLoading } = useCatalogNames('Materials');
  const labourWorkTypes = filterToAllowedCanonical(labourCatalog, labourDefaultTypes);
  const materialTypes = filterToAllowedCanonical(materialCatalog, materialDefaultTypes);

  const [fromSiteId, setFromSiteId] = useState(draft.value?.fromSiteId ?? defaultFromSiteId ?? '');
  const [toSiteId, setToSiteId] = useState(draft.value?.toSiteId ?? '');
  const [resourceType, setResourceType] = useState<ResourceType>(draft.value?.resourceType ?? 'Materials');
  const [workTypeEnum, setWorkTypeEnum] = useState(draft.value?.workTypeEnum ?? '');
  const [materialTypeEnum, setMaterialTypeEnum] = useState(draft.value?.materialTypeEnum ?? '');
  const [unit, setUnit] = useState<UnitOption | null>(draft.value?.unit ?? null);
  const [quantity, setQuantity] = useState(draft.value?.quantity ?? '');
  const [remarks, setRemarks] = useState(draft.value?.remarks ?? '');
  useEffect(() => {
    // The rest fills itself in, so on its own it is nothing to bring back.
    if (toSiteId || quantity || remarks)
      draft.save({ fromSiteId, toSiteId, resourceType, workTypeEnum, materialTypeEnum, unit, quantity, remarks });
  }, [draft, fromSiteId, toSiteId, resourceType, workTypeEnum, materialTypeEnum, unit, quantity, remarks]);

  // Default the selection to the first catalog option once it loads, without
  // clobbering a choice the user already made.
  useEffect(() => {
    if (!workTypeEnum && labourWorkTypes.length) setWorkTypeEnum(labourWorkTypes[0]);
  }, [labourWorkTypes, workTypeEnum]);
  useEffect(() => {
    if (!materialTypeEnum && materialTypes.length) setMaterialTypeEnum(materialTypes[0]);
  }, [materialTypes, materialTypeEnum]);

  const labour = resourceType === 'Labour';
  const qty = Number(quantity);
  const errors = {
    'from-site': fromSiteId ? null : 'Choose a site',
    'to-site': !toSiteId ? 'Choose a site' : toSiteId === fromSiteId ? 'Choose a different site' : null,
    'work-type': labour && !workTypeEnum ? 'Choose a work type' : null,
    'material-type': !labour && !materialTypeEnum ? 'Choose a material' : null,
    unit: !labour && !unit ? 'Choose a unit' : null,
    quantity: Number.isFinite(qty) && qty > 0 ? null : 'Enter how much to move',
  };
  const shown = (field: keyof typeof errors) => (tried ? errors[field] : null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    const first = Object.entries(errors).find(([, message]) => message)?.[0];
    if (first) {
      document.getElementById(`transfer-${first}`)?.focus();
      return;
    }

    const payload: Record<string, unknown> = {
      fromSiteId,
      toSiteId,
      resourceType,
      quantity: qty,
      remarks: remarks || undefined,
    };

    if (labour) {
      payload.workTypeMode = 'default_enum';
      payload.workTypeEnum = workTypeEnum;
    } else {
      payload.materialTypeMode = 'default_enum';
      payload.materialTypeEnum = materialTypeEnum;
      // The check above stops before this when no unit is picked.
      payload.unitMode = unit!.mode;
      if (unit!.mode === 'master') payload.unitMasterId = unit!.unitId;
      else payload.unitCustomId = unit!.unitId;
    }

    setIsLoading(true);
    const body = JSON.stringify(payload);
    const res = await requestJson<{ transferId: string }>('/api/transfers', {
      method: 'POST',
      headers: { 'content-type': 'application/json', [IDEMPOTENCY_HEADER]: draft.idemKeys.keyFor(body) },
      body,
    });
    setIsLoading(false);

    if (!res.ok) {
      notifyError(res);
      return;
    }
    draft.clear();
    if (isQueuedReply(res.data)) {
      onKept(fromSiteId);
      return;
    }

    toast.success('Transfer sent for approval');
    router.replace(`/app/sites/${fromSiteId}`);
  }

  const siteName = (id: string) => sites.find((site) => site.siteId === id)?.name;
  const what = labour ? workTypeEnum : materialTypeEnum;
  const counted = labour ? 'people' : (unit?.name ?? 'units');

  return (
    <form onSubmit={handleSubmit} noValidate className="cols">
      <div>
        <Card className="grid gap-card">
          <Field id="transfer-from-site" label="From" error={shown('from-site')}>
            <Select
              id="transfer-from-site"
              value={fromSiteId}
              onChange={(value) => {
                setFromSiteId(value);
                if (value === toSiteId) setToSiteId('');
              }}
              options={[
                { value: '', label: 'Choose a site' },
                ...sites.map((s) => ({ value: s.siteId, label: s.name })),
              ]}
            />
          </Field>
          <ArrowDown className="size-5 justify-self-center text-accent-text" strokeWidth={1.7} aria-hidden />
          <Field id="transfer-to-site" label="To" error={shown('to-site')}>
            <Select
              id="transfer-to-site"
              value={toSiteId}
              onChange={setToSiteId}
              options={[
                { value: '', label: 'Choose a site' },
                ...sites.filter((s) => s.siteId !== fromSiteId).map((s) => ({ value: s.siteId, label: s.name })),
              ]}
            />
          </Field>
        </Card>

        <Card className="grid gap-card">
          <Segmented<ResourceType>
            label="What to move"
            value={resourceType}
            onChange={setResourceType}
            options={[
              { value: 'Materials', label: 'Material' },
              { value: 'Labour', label: 'People' },
            ]}
          />
          {labour ? (
            <Field id="transfer-work-type" label="Work type" error={shown('work-type')}>
              <Select
                id="transfer-work-type"
                value={workTypeEnum}
                onChange={setWorkTypeEnum}
                disabled={labourLoading}
                options={[
                  { value: '', label: labourLoading ? 'Loading…' : labourWorkTypes.length ? 'Choose one' : 'No work types yet' },
                  ...labourWorkTypes.map((v) => ({ value: v, label: v })),
                ]}
              />
            </Field>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field id="transfer-material-type" label="Material type" error={shown('material-type')}>
                <Select
                  id="transfer-material-type"
                  value={materialTypeEnum}
                  onChange={setMaterialTypeEnum}
                  disabled={materialLoading}
                  options={[
                    { value: '', label: materialLoading ? 'Loading…' : materialTypes.length ? 'Choose one' : 'No material types yet' },
                    ...materialTypes.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </Field>
              {/* UnitSelect renders its own label. */}
              <UnitSelect id="transfer-unit" error={shown('unit')} label="Unit" value={unit} onChange={setUnit} />
            </div>
          )}
          <CountInput
            id="transfer-quantity"
            label={labour ? 'People' : (unit?.name ?? 'Quantity')}
            error={shown('quantity')}
            value={quantity}
            onChange={setQuantity}
            rules={{ min: 0, step: 0.01, required: true }}
            slider
            floor={labour ? 20 : 100}
          />
          <Field id="transfer-remarks" label="Remarks">
            <TextArea
              id="transfer-remarks"
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Loading or transport details"
            />
          </Field>
        </Card>
      </div>

      <div>
        <Tile>
          <p className="text-sm opacity-85 [overflow-wrap:anywhere]">
            {siteName(fromSiteId) ?? 'From site'} to {siteName(toSiteId) ?? 'another site'}
          </p>
          <p className="num my-2.5 text-[2.5rem] font-medium leading-none tracking-tight [overflow-wrap:anywhere]">
            {(Number(quantity) || 0).toLocaleString('en-IN')} {counted}
          </p>
          <p className="text-sm opacity-85">{what ? `${what}, needs approval` : 'Needs approval'}</p>
        </Tile>
        <Button type="submit" className="min-h-14" loading={isLoading}>
          Send transfer
        </Button>
      </div>
    </form>
  );
}
