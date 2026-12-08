"use client";

import type { ApexOptions } from "apexcharts";
import { Chart } from "./chart/chart";
import { CHART, chartOptions } from "./chart/options";

/**
 * App charts, drawn with ApexCharts using the Minimal UI kit's defaults (see ./chart).
 * Colors are passed in by the pages (level colors from LevelCard.tsx, or brand blue).
 */

interface Point {
  /** Axis label. */
  label: string;
  value: number | null;
  /** Tooltip / axis name for the point (defaults to the label). */
  title?: string;
}

/**
 * Area chart on a 0-100 scale. Days without a value stay as gaps (never drawn as 0).
 * `pointColor` colors each dot (e.g. by level); `dots` turns the dots off for long series.
 */
export function TrendChart({
  data,
  color = CHART.brand,
  pointColor,
  label,
  dots = true,
  height = 260,
}: {
  data: Point[];
  color?: string;
  pointColor?: (value: number) => string;
  label: string;
  dots?: boolean;
  height?: number;
}) {
  const long = data.length > 12;
  const discrete: NonNullable<NonNullable<ApexOptions["markers"]>["discrete"]> =
    dots && pointColor
      ? data.flatMap((d, i) => (d.value === null ? [] : [{ seriesIndex: 0, dataPointIndex: i, fillColor: pointColor(d.value), strokeColor: "#ffffff", size: 5 }]))
      : [];

  const options: ApexOptions = chartOptions({
    colors: [color],
    fill: { type: "gradient", gradient: { opacityFrom: 0.32, opacityTo: 0 } },
    xaxis: {
      categories: data.map((d) => d.title ?? d.label),
      tickAmount: long ? 6 : undefined,
      labels: { rotate: 0, hideOverlappingLabels: true, style: { fontSize: "12px" } },
      tooltip: { enabled: false },
    },
    yaxis: { min: 0, max: 100, tickAmount: 4, labels: { formatter: (v: number) => `${Math.round(v)}` } },
    markers: { size: dots ? 5 : 0, strokeWidth: 2, hover: { size: 7 }, discrete },
    tooltip: { y: { formatter: (v: number | null) => (v === null || v === undefined ? "No check-in" : `${Math.round(v)}/100`) } },
  });

  return <Chart type="area" series={[{ name: label, data: data.map((d) => d.value) }]} options={options} height={height} label={label} />;
}

/**
 * Semicircle gauge (Consistency / Resistency on the dashboard): the kit's radial bar from -90° to 90°,
 * a gradient arc from `from` to `to` with "value / 100" underneath.
 */
export function Gauge({ value, from, to }: { value: number; from: string; to: string }) {
  const options = chartOptions({
    chart: { sparkline: { enabled: true } },
    stroke: { lineCap: "round" },
    fill: {
      type: "gradient",
      gradient: {
        colorStops: [
          { offset: 0, color: from, opacity: 1 },
          { offset: 100, color: to, opacity: 1 },
        ],
      },
    },
    plotOptions: {
      radialBar: {
        startAngle: -90,
        endAngle: 90,
        hollow: { size: "64%", margin: 0 },
        track: { margin: 0, strokeWidth: "100%" },
        dataLabels: { name: { show: false }, value: { show: false } },
      },
    },
  });

  return (
    <div className="relative mx-auto w-full max-w-55">
      <Chart type="radialBar" series={[value]} options={options} height={200} label={`${value} out of 100`} className="-mb-20" />
      <p className="relative text-center text-3xl font-bold text-navy-900" aria-hidden>
        {value} <span className="text-xl text-muted">/ 100</span>
      </p>
    </div>
  );
}

/**
 * Score ring (Forecast overview), the kit's radial bar: a gradient arc from `from` to `to` with the
 * percentage inside, then the label and a level badge underneath.
 */
export function RadialScore({
  value,
  label,
  level,
  from,
  to,
  onColor = "#ffffff",
}: {
  value: number;
  label: string;
  level: string;
  from: string;
  to: string;
  /** Badge text color: white on dark levels, navy on the light Medium color. */
  onColor?: string;
}) {
  const options = chartOptions({
    chart: { sparkline: { enabled: true } },
    stroke: { lineCap: "round" },
    fill: {
      type: "gradient",
      gradient: {
        colorStops: [
          { offset: 0, color: from, opacity: 1 },
          { offset: 100, color: to, opacity: 1 },
        ],
      },
    },
    plotOptions: {
      radialBar: {
        hollow: { size: "62%", margin: 0 },
        track: { margin: 0, strokeWidth: "100%" },
        dataLabels: {
          name: { show: false },
          value: { offsetY: 8, fontSize: "22px", fontWeight: 700, color: CHART.navy, formatter: (v: number) => `${Math.round(Number(v))}%` },
        },
      },
    },
  });

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <Chart type="radialBar" series={[value]} options={options} width={128} height={128} label={`${label}: ${value}%, ${level}`} />
      {/* Fixed two-line height so the level badges line up even when some labels wrap. */}
      <span className="flex min-h-10 items-center justify-center text-sm leading-5 font-medium text-navy-800">{label}</span>
      <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: `linear-gradient(135deg, ${from}, ${to})`, color: onColor }}>
        {level}
      </span>
    </div>
  );
}
