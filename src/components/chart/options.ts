import type { ApexOptions } from "apexcharts";

/**
 * Default ApexCharts options, ported from the Minimal UI kit's `useChart()` (src/components/chart/use-chart.js).
 * The kit reads its MUI theme; here the same values come from our Tailwind tokens (globals.css).
 * Pass only what a chart changes: nested keys are merged the same way the kit merges them.
 */

/** Token values ApexCharts needs as plain strings (it draws SVG attributes, so CSS classes don't reach it). */
export const CHART = {
  brand: "#2458d8", // brand-600
  brandLight: "#93b8fa", // brand-300
  navy: "#0f2440", // navy-900
  text: "#0f1c33", // ink
  muted: "#5b6b86", // muted
  axis: "#94a3b8", // the kit's "text.disabled" grey for axis labels
  grid: "#dce8fe", // brand-100 (the kit's "divider")
  track: "#eef4ff", // brand-50 (radial bar track)
} as const;

export function chartOptions(options: ApexOptions = {}): ApexOptions {
  const LABEL_TOTAL = { show: true, label: "Total", color: CHART.muted, fontSize: "14px", fontWeight: 600 };
  const LABEL_VALUE = { offsetY: 8, color: CHART.text, fontSize: "24px", fontWeight: 700 };

  return {
    ...options,

    chart: {
      toolbar: { show: false },
      zoom: { enabled: false },
      parentHeightOffset: 0,
      fontFamily: "inherit", // our app font (Manrope) from the page
      foreColor: CHART.axis,
      ...options.chart,
      animations: {
        enabled: true,
        speed: 360,
        animateGradually: { enabled: true, delay: 120 },
        dynamicAnimation: { enabled: true, speed: 360 },
        ...options.chart?.animations,
      },
    },

    colors: options.colors ?? [CHART.brand, CHART.brandLight],

    states: {
      ...options.states,
      hover: { ...options.states?.hover, filter: { type: "darken", ...options.states?.hover?.filter } },
      active: { ...options.states?.active, filter: { type: "darken", ...options.states?.active?.filter } },
    },

    fill: {
      opacity: 1,
      ...options.fill,
      gradient: { type: "vertical", shadeIntensity: 0, opacityFrom: 0.4, opacityTo: 0, stops: [0, 100], ...options.fill?.gradient },
    },

    dataLabels: { enabled: false, ...options.dataLabels },

    stroke: { width: 2.5, curve: "smooth", lineCap: "round", ...options.stroke },

    grid: {
      strokeDashArray: 3,
      borderColor: CHART.grid,
      ...options.grid,
      padding: { top: 0, right: 0, bottom: 0, ...options.grid?.padding },
      xaxis: { lines: { show: false }, ...options.grid?.xaxis },
    },

    xaxis: { axisBorder: { show: false }, axisTicks: { show: false }, ...options.xaxis },
    yaxis: { tickAmount: 5, ...(Array.isArray(options.yaxis) ? {} : options.yaxis) },

    markers: { size: 0, strokeColors: "#ffffff", ...options.markers },

    tooltip: { theme: "light", fillSeriesColor: false, x: { show: true }, ...options.tooltip },

    legend: {
      show: false,
      position: "top",
      fontWeight: 500,
      fontSize: "13px",
      horizontalAlign: "right",
      ...options.legend,
      markers: { shape: "circle", ...options.legend?.markers },
      labels: { colors: CHART.text, ...options.legend?.labels },
      itemMargin: { horizontal: 8, vertical: 8, ...options.legend?.itemMargin },
    },

    plotOptions: {
      ...options.plotOptions,
      bar: { borderRadius: 4, columnWidth: "48%", borderRadiusApplication: "end", ...options.plotOptions?.bar },
      radialBar: {
        ...options.plotOptions?.radialBar,
        hollow: { margin: -8, size: "100%", ...options.plotOptions?.radialBar?.hollow },
        track: { margin: -8, strokeWidth: "50%", background: CHART.track, ...options.plotOptions?.radialBar?.track },
        dataLabels: {
          ...options.plotOptions?.radialBar?.dataLabels,
          value: { ...LABEL_VALUE, ...options.plotOptions?.radialBar?.dataLabels?.value },
          total: { ...LABEL_TOTAL, ...options.plotOptions?.radialBar?.dataLabels?.total },
        },
      },
    },

    responsive: [
      { breakpoint: 640, options: { plotOptions: { bar: { borderRadius: 3, columnWidth: "80%" } } } },
      { breakpoint: 900, options: { plotOptions: { bar: { columnWidth: "60%" } } } },
      ...(options.responsive ?? []),
    ],
  };
}
