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
  const values = data.map((d) => d.value);
  // Series 0 is a "bridge" drawn under the real line: missed days between two check-ins are filled in
  // by straight-line interpolation and drawn dashed, so sparse weeks still read as one trend instead of
  // lone dots. Series 1 holds only real check-ins (solid line, dots, tooltip).
  const bridge = interpolateGaps(values);
  const discrete: NonNullable<NonNullable<ApexOptions["markers"]>["discrete"]> =
    dots && pointColor
      ? data.flatMap((d, i) => (d.value === null ? [] : [{ seriesIndex: 1, dataPointIndex: i, fillColor: pointColor(d.value), strokeColor: "#ffffff", size: 6 }]))
      : [];

  const options: ApexOptions = chartOptions({
    colors: [color, color],
    // monotoneCubic keeps the filled-in (collinear) stretches straight instead of wobbling like "smooth".
    stroke: { width: [2, 3], dashArray: [6, 0], curve: "monotoneCubic" },
    fill: { type: ["gradient", "solid"], opacity: [1, 0], gradient: { opacityFrom: 0.4, opacityTo: 0.02 } },
    xaxis: {
      categories: data.map((d) => d.title ?? d.label),
      tickAmount: long ? 6 : undefined,
      labels: { rotate: 0, hideOverlappingLabels: true, style: { fontSize: "12px" } },
      tooltip: { enabled: false },
    },
    yaxis: { min: 0, max: 100, tickAmount: 4, labels: { formatter: (v: number) => `${Math.round(v)}` } },
    markers: { size: dots ? [0, 5] : 0, strokeWidth: 2, hover: { size: 8 }, discrete },
    legend: { show: false },
    tooltip: {
      enabledOnSeries: [1],
      y: { formatter: (v: number | null) => (v === null || v === undefined ? "No check-in" : `${Math.round(v)}/100`) },
    },
  });

  return (
    <Chart
      type="area"
      series={[
        { name: "Between check-ins", data: bridge },
        { name: label, data: values },
      ]}
      options={options}
      height={height}
      label={label}
    />
  );
}

/**
 * Bars + trend line on a 0-100 scale (dashboard "Detailed … Trend", 7 days).
 * One bar per check-in, colored by `barColor` (the level color); missed days have no bar.
 * The line runs over the bars through every check-in, bridging missed days, so the direction reads at a glance.
 */
export function TrendBarChart({
  data,
  barColor,
  lineColor = CHART.navy,
  label,
  height = 280,
}: {
  data: Point[];
  barColor: (value: number) => string;
  lineColor?: string;
  label: string;
  height?: number;
}) {
  const values = data.map((d) => d.value);
  const line = interpolateGaps(values);
  const discrete: NonNullable<NonNullable<ApexOptions["markers"]>["discrete"]> = data.flatMap((d, i) =>
    d.value === null ? [] : [{ seriesIndex: 1, dataPointIndex: i, fillColor: lineColor, strokeColor: "#ffffff", size: 5 }],
  );

  const options: ApexOptions = chartOptions({
    // A function color lets each bar take its own level color; the second entry is the line.
    colors: [({ value }: { value: number }) => barColor(value), lineColor],
    stroke: { width: [0, 2.5], curve: "monotoneCubic" },
    fill: {
      type: ["gradient", "solid"],
      gradient: { type: "vertical", shadeIntensity: 0, opacityFrom: 1, opacityTo: 0.55, stops: [0, 100] },
    },
    plotOptions: { bar: { columnWidth: "42%", borderRadius: 8, borderRadiusApplication: "end" } },
    xaxis: {
      categories: data.map((d) => d.title ?? d.label),
      labels: { rotate: 0, style: { fontSize: "12px" } },
      tooltip: { enabled: false },
    },
    yaxis: { min: 0, max: 100, tickAmount: 4, labels: { formatter: (v: number) => `${Math.round(v)}` } },
    // Size 0 + discrete: dots only on real check-ins, none on the bridged (missed) days.
    markers: { size: 0, strokeWidth: 0, hover: { size: 0 }, discrete },
    legend: { show: false },
    tooltip: {
      shared: false,
      intersect: false,
      enabledOnSeries: [0],
      y: { formatter: (v: number | null) => (v === null || v === undefined ? "No check-in" : `${Math.round(v)}/100`) },
    },
  });

  return (
    <Chart
      type="line"
      series={[
        { name: "Score", type: "column", data: values },
        { name: "Trend", type: "line", data: line },
      ]}
      options={options}
      height={height}
      label={label}
    />
  );
}

/** Fills null runs that sit between two values by linear interpolation; leading/trailing nulls stay null. */
export function interpolateGaps(values: (number | null)[]): (number | null)[] {
  const out = [...values];
  let prev = -1;
  values.forEach((v, i) => {
    if (v === null) return;
    if (prev >= 0 && i - prev > 1) {
      const a = values[prev] as number;
      for (let j = prev + 1; j < i; j++) out[j] = a + ((v - a) * (j - prev)) / (i - prev);
    }
    prev = i;
  });
  return out;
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
