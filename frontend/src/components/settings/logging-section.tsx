import { ShieldAlert } from 'lucide-react'
import { CodeBlock } from '@/components/app/code-block'
import { Spec, SpecGrid, StatusText } from '@/components/app/figure'
import { MigrationSettingsBlock } from '@/components/app/migration'
import { parseBackend } from '@/components/logs/history-bits'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useI18n } from '@/lib/i18n'
import { useStorageInfo, useUpdateLogging } from '@/lib/queries.history'
import type { LoggingSettings } from '@/lib/types'
import { SectionCard, SettingRow, SettingRows, describedBy, runSave, useDraft } from './section-card'

const BODY_SIZES = [0, 16, 64, 256, 1024]
const DEFAULT_RETENTION = 30

/** Storage backend and recorder health; explains how to enable PostgreSQL otherwise. */
export function StorageCard() {
  const { t } = useI18n()
  const q = useStorageInfo(10_000)
  const s = q.data
  const backend = s ? parseBackend(s.backend) : null
  const rec = s?.recorder
  const unhealthy = !!rec && (rec.dropped > 0 || rec.failed > 0)

  return (
    <SectionCard title={t('settings.storage')} description={t('settings.storageDesc')} loading={!s}>
      {s && backend && (
        <SettingRows>
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-2 sm:flex-nowrap">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {backend.kind === 'postgres' ? 'PostgreSQL' : backend.kind === 'json' ? t('settings.storageJson') : s.backend}
                </p>
                {backend.path ? (
                  <p className="mt-1 font-mono text-xs break-all text-muted-foreground">{backend.path}</p>
                ) : (
                  <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted-foreground">{t('settings.storagePgHint')}</p>
                )}
              </div>
              <StatusText tone={s.database ? 'success' : 'muted'}>
                {s.database ? t('settings.storageHistoryOn') : t('settings.storageHistoryOff')}
              </StatusText>
            </div>
            {s.database && <MigrationSettingsBlock />}
          </div>

          {s.database && rec && (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-2 sm:flex-nowrap">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{t('settings.recorder')}</p>
                  <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted-foreground">
                    {unhealthy ? t('settings.recUnhealthy') : t('settings.recHealthy')}
                  </p>
                </div>
                <StatusText tone={unhealthy ? 'warning' : 'success'}>{unhealthy ? t('settings.recLosing') : t('settings.recOk')}</StatusText>
              </div>
              <SpecGrid className="mt-4 sm:grid-cols-4">
                <Spec label={t('settings.recWritten')}>{rec.written.toLocaleString()}</Spec>
                <Spec label={t('settings.recQueued')}>{rec.queued.toLocaleString()}</Spec>
                <Spec label={t('settings.recDropped')} tone={rec.dropped > 0 ? 'warning' : 'default'}>
                  {rec.dropped.toLocaleString()}
                </Spec>
                <Spec label={t('settings.recFailed')} tone={rec.failed > 0 ? 'warning' : 'default'}>
                  {rec.failed.toLocaleString()}
                </Spec>
              </SpecGrid>
            </div>
          )}

          {!s.database && (
            <div className="space-y-3">
              <p className="text-sm font-medium">{t('settings.enablePgTitle')}</p>
              <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-muted-foreground">
                <li>{t('settings.enablePgStep1')}</li>
                <li>{t('settings.enablePgStep2')}</li>
                <li>{t('settings.enablePgStep3')}</li>
              </ol>
              <CodeBlock
                code={`DATABASE_URL="postgres://kiro:kiro@localhost:5432/kiro?sslmode=disable"\n\n# ${t('settings.enablePgMigrate')}\nkiro-gateway migrate --from data/config.json --to "$DATABASE_URL"`}
              />
            </div>
          )}
        </SettingRows>
      )}
    </SectionCard>
  )
}

/** Body capture and retention (POST /logging). Only shown with the database backend. */
export function LoggingCard() {
  const { t } = useI18n()
  const q = useStorageInfo()
  const save = useUpdateLogging()
  const server: LoggingSettings | undefined = q.data
    ? { logBodiesKB: q.data.logBodiesKB, logRetentionDays: q.data.logRetentionDays || DEFAULT_RETENTION }
    : undefined
  const { draft, setDraft, dirty, reset, commit } = useDraft(server)
  if (q.data && !q.data.database) return null

  const sizes = draft && !BODY_SIZES.includes(draft.logBodiesKB) ? [...BODY_SIZES, draft.logBodiesKB].sort((a, b) => a - b) : BODY_SIZES
  const retentionInvalid = !!draft && (!Number.isInteger(draft.logRetentionDays) || draft.logRetentionDays < 1 || draft.logRetentionDays > 3650)

  return (
    <SectionCard
      title={t('settings.logging')}
      description={t('settings.loggingDesc')}
      loading={!draft}
      dirty={dirty}
      saving={save.isPending}
      saveDisabled={retentionInvalid}
      onReset={reset}
      onSave={async () => {
        if (draft && (await runSave(() => save.mutateAsync(draft), t('settings.loggingSaved')))) commit()
      }}
    >
      {draft && (
        <SettingRows>
          <div>
            <div className="flex flex-col gap-x-10 gap-y-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium" id="body-capture-label">
                  {t('settings.bodyCapture')}
                </p>
                <p id="body-capture-hint" className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted-foreground">
                  {t('settings.bodyCaptureHint')}
                </p>
              </div>
              <ToggleGroup
                type="single"
                value={String(draft.logBodiesKB)}
                onValueChange={(v) => v && setDraft((d) => ({ ...d, logBodiesKB: Number(v) }))}
                aria-labelledby="body-capture-label"
                aria-describedby="body-capture-hint"
                className="shrink-0 max-sm:w-full"
              >
                {sizes.map((kb) => (
                  <ToggleGroupItem key={kb} value={String(kb)} className="tabular max-sm:flex-1 max-sm:px-1">
                    {kb === 0 ? t('settings.bodyOff') : kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            {draft.logBodiesKB > 0 && (
              <Alert className="mt-4 border-transparent bg-warning-soft">
                <ShieldAlert className="!text-warning" />
                <AlertTitle className="line-clamp-none">{t('settings.bodyPrivacyTitle')}</AlertTitle>
                <AlertDescription className="text-foreground/85">{t('settings.bodyPrivacyBody', { kb: draft.logBodiesKB })}</AlertDescription>
              </Alert>
            )}
          </div>

          <SettingRow
            field="narrow"
            id="log-retention"
            label={t('settings.retention')}
            hint={t('settings.retentionHint')}
            error={retentionInvalid && t('settings.retentionInvalid')}
          >
            <div className="flex items-center gap-2">
              <Input
                id="log-retention"
                type="number"
                min={1}
                max={3650}
                className="w-24 text-right tabular"
                aria-invalid={retentionInvalid}
                aria-describedby={describedBy('log-retention', retentionInvalid)}
                value={Number.isNaN(draft.logRetentionDays) ? '' : draft.logRetentionDays}
                onChange={(e) => setDraft((d) => ({ ...d, logRetentionDays: e.target.value === '' ? NaN : Number(e.target.value) }))}
              />
              <span className="text-sm text-muted-foreground">{t('settings.days')}</span>
            </div>
          </SettingRow>
        </SettingRows>
      )}
    </SectionCard>
  )
}
