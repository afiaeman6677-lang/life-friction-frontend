"use client";

import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";

/**
 * ApexCharts wrapper, ported from the Minimal UI kit (`src/components/chart/chart.jsx`) without MUI.
 * ApexCharts needs `window`, so it is loaded on the client only, with a skeleton until it's ready.
 */

const CIRCULAR = new Set(["donut", "radialBar", "pie", "polarArea"]);

export type ChartType = "line" | "area" | "bar" | "donut" | "pie" | "radialBar";

function ChartLoading({ circular }: { circular: boolean }) {
  return <div className={`absolute inset-0 animate-pulse bg-brand-50 ${circular ? "rounded-full" : "rounded-xl"}`} aria-hidden />;
}

const ApexChart = dynamic(() => import("react-apexcharts").then((m) => m.default), {
  ssr: false,
  loading: () => <ChartLoading circular={false} />,
});

// Same component; only the loading skeleton's shape differs.
const ApexChartCircular = dynamic(() => import("react-apexcharts").then((m) => m.default), {
  ssr: false,
  loading: () => <ChartLoading circular />,
});

export function Chart({
  type,
  series,
  options,
  height,
  width = "100%",
  className = "",
  label,
}: {
  type: ChartType;
  series: ApexOptions["series"];
  options: ApexOptions;
  height: number | string;
  width?: number | string;
  className?: string;
  /** Accessible name: charts are drawn as SVG, so screen readers get this summary instead. */
  label: string;
}) {
  return (
    <div dir="ltr" role="img" aria-label={label} className={`relative shrink-0 ${className}`} style={{ width, height }}>
      {CIRCULAR.has(type) ? (
        <ApexChartCircular type={type} series={series} options={options} width="100%" height="100%" />
      ) : (
        <ApexChart type={type} series={series} options={options} width="100%" height="100%" />
      )}
    </div>
  );
}

/** Legend in the kit's style (dot + label), for charts that hide ApexCharts' own legend. */
export function ChartLegends({ labels, colors, className = "" }: { labels: string[]; colors: string[]; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-4 text-xs font-medium text-navy-800 ${className}`}>
      {labels.map((l, i) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[i] }} aria-hidden />
          {l}
        </span>
      ))}
    </div>
  );
}
