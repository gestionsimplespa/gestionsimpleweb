"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowRight, FileSpreadsheet, FileText, FolderArchive, PenLine, Upload, Users, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingRow, Pill, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { describeActivity } from "@/lib/activity";
import { formatBytes } from "@/lib/files";
import { formatDateTime, formatNumber } from "@/lib/format";
import { formatRut } from "@/lib/rut";
import type { ActivityItem, DashboardStats, Finiquito, SignatureImport } from "@/lib/data/types";

type DashboardData = {
  stats: DashboardStats;
  finiquitos: Finiquito[];
  imports: SignatureImport[];
  activity: ActivityItem[];
};

function StatCard({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: number | null; hint: string }) {
  return (
    <div className="gs-card flex items-start gap-4 p-5">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
        <Icon className="size-6" strokeWidth={1.6} />
      </span>
      <div className="min-w-0">
        <p className="text-sm leading-snug text-muted-foreground">{label}</p>
        <p className="mt-1 font-serif text-[40px] leading-none font-semibold text-heading lining-nums tabular-nums">
          {value === null ? "—" : formatNumber(value)}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="gs-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
        <h3 className="font-serif text-[22px] leading-none font-semibold text-heading">{title}</h3>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

export function DashboardView() {
  const { repo, dataVersion } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([repo.getStats(), repo.recentFiniquitos(5), repo.listImports(), repo.listActivity(8)])
      .then(([stats, finiquitos, imports, activity]) => {
        if (!active) return;
        setData({ stats, finiquitos, imports: imports.slice(0, 5), activity });
        setFailed(false);
      })
      .catch((e) => {
        if (!active) return;
        setFailed(true);
        toast.error(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [repo, dataVersion]);

  const s = data?.stats;
  const isEmpty = s && s.finiquitos === 0 && s.imports === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-serif text-[30px] leading-tight font-semibold text-heading sm:text-[34px]">Resumen general</h2>
        <p className="text-[15px] text-muted-foreground">
          Indicadores calculados con la información almacenada en el sistema.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={FileText} label="Finiquitos registrados" value={s?.finiquitos ?? null} hint="Total de registros en el sistema" />
        <StatCard icon={Users} label="Trabajadores registrados" value={s?.workers ?? null} hint="RUT distintos con finiquito" />
        <StatCard
          icon={FolderArchive}
          label="Documentos escaneados almacenados"
          value={s?.documents ?? null}
          hint={s ? `${formatBytes(s.storageBytes)} en almacenamiento privado` : "Archivos PDF e imágenes"}
        />
        <StatCard
          icon={PenLine}
          label="Registros de firma importados"
          value={s?.signatureRows ?? null}
          hint={s ? `En ${formatNumber(s.imports)} ${s.imports === 1 ? "importación" : "importaciones"} de Excel` : "Filas importadas desde Excel"}
        />
      </div>

      {failed && !data && (
        <div className="gs-card p-6 text-sm text-destructive">No fue posible cargar la información del Dashboard.</div>
      )}

      {isEmpty && (
        <section className="gs-card p-6 sm:p-8">
          <Pill>Primeros pasos</Pill>
          <h3 className="mt-4 font-serif text-[34px] leading-tight font-semibold text-heading">Comience a usar GESIMPLE</h3>
          <p className="mt-2 max-w-2xl text-[15px] text-muted-foreground">
            Todavía no hay información registrada. Los indicadores se actualizarán automáticamente a medida que registre
            finiquitos e importe archivos de registro de firmas.
          </p>
          <ol className="mt-6 grid gap-4 md:grid-cols-2">
            <li className="rounded-xl border bg-white/60 p-5">
              <p className="text-sm font-semibold text-primary">Paso 1</p>
              <p className="mt-1 font-medium">Registre un finiquito</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Ingrese nombre y RUT del trabajador y adjunte el finiquito escaneado (PDF, JPG o PNG).
              </p>
              <Button className="mt-4" size="lg" render={<Link href="/finiquitos?nuevo=1" />} nativeButton={false}>
                <FileText /> Registrar finiquito
              </Button>
            </li>
            <li className="rounded-xl border bg-white/60 p-5">
              <p className="text-sm font-semibold text-primary">Paso 2</p>
              <p className="mt-1 font-medium">Importe un registro de firmas</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Cargue un Excel (.xlsx o .xls), revise la vista previa y confirme la importación.
              </p>
              <Button className="mt-4" size="lg" render={<Link href="/firmas?importar=1" />} nativeButton={false}>
                <Upload /> Importar Excel
              </Button>
            </li>
          </ol>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          title="Últimos finiquitos y documentos"
          action={
            <Link href="/finiquitos" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Ver todos <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!data ? (
            <LoadingRow />
          ) : data.finiquitos.length === 0 ? (
            <EmptyState icon={FileText} title="Sin finiquitos" description="Los documentos que registre aparecerán aquí." />
          ) : (
            <ul className="divide-y">
              {data.finiquitos.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                    <FileText className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{f.worker_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatRut(f.worker_rut)} · {f.file_name}
                    </p>
                  </div>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={f.created_at}>
                    {formatDateTime(f.created_at)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Últimas importaciones de Excel"
          action={
            <Link href="/firmas" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Ver historial <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!data ? (
            <LoadingRow />
          ) : data.imports.length === 0 ? (
            <EmptyState icon={FileSpreadsheet} title="Sin importaciones" description="Las importaciones de registros de firma aparecerán aquí." />
          ) : (
            <ul className="divide-y">
              {data.imports.map((i) => (
                <li key={i.id}>
                  <Link href={`/firmas/${i.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-[#f6f1ec]">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <FileSpreadsheet className="size-[18px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.file_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        Hoja “{i.sheet_name}” · {formatNumber(i.row_count)} registros · {i.imported_by_name}
                      </p>
                    </div>
                    <time className="shrink-0 text-xs text-muted-foreground" dateTime={i.created_at}>
                      {formatDateTime(i.created_at)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Actividad reciente">
        {!data ? (
          <LoadingRow />
        ) : data.activity.length === 0 ? (
          <EmptyState icon={Activity} title="Sin actividad" description="Aquí verá las últimas operaciones realizadas en el sistema y su fecha." />
        ) : (
          <ul className="divide-y">
            {data.activity.map((a) => {
              const { label, icon: Icon } = describeActivity(a);
              return (
                <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{label}</p>
                    <p className="truncate text-sm text-muted-foreground">{a.description}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-muted-foreground">
                    <time dateTime={a.created_at}>{formatDateTime(a.created_at)}</time>
                    {a.user_name && <p>{a.user_name}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
