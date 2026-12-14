import React, { useRef, useEffect } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Filler,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

const MiniLineChart = ({ labels, datasets, height = 120, yMin, yMax, refLow, refHigh }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();

    const ctx = canvasRef.current.getContext("2d");

    const chartDatasets = datasets.map((ds) => ({
      label: ds.label,
      data: ds.data,
      borderColor: ds.color || "#6366f1",
      backgroundColor: (ds.color || "#6366f1") + "18",
      borderWidth: 1.5,
      pointRadius: 3,
      pointBackgroundColor: ds.data.map((v) => {
        if (refHigh != null && v > refHigh) return "#dc2626";
        if (refLow != null && v < refLow) return "#dc2626";
        return ds.color || "#6366f1";
      }),
      pointBorderColor: "#fff",
      pointBorderWidth: 1,
      tension: 0.3,
      fill: true,
    }));

    const annotations = [];
    if (refHigh != null) {
      chartDatasets.push({
        label: "Ref High",
        data: Array(labels.length).fill(refHigh),
        borderColor: "#dc262640",
        borderWidth: 1,
        borderDash: [4, 3],
        pointRadius: 0,
        fill: false,
      });
    }
    if (refLow != null) {
      chartDatasets.push({
        label: "Ref Low",
        data: Array(labels.length).fill(refLow),
        borderColor: "#dc262640",
        borderWidth: 1,
        borderDash: [4, 3],
        pointRadius: 0,
        fill: false,
      });
    }

    chartRef.current = new ChartJS(ctx, {
      type: "line",
      data: { labels, datasets: chartDatasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 400 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1a1a2e",
            titleFont: { size: 10, family: "Poppins" },
            bodyFont: { size: 10, family: "Poppins" },
            padding: 6,
            cornerRadius: 4,
            displayColors: false,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 9, family: "Poppins" }, color: "#a2a2a8", maxRotation: 0 },
            border: { display: false },
          },
          y: {
            min: yMin,
            max: yMax,
            grid: { color: "#f1f1f5", drawBorder: false },
            ticks: { font: { size: 9, family: "Poppins" }, color: "#a2a2a8", maxTicksLimit: 5 },
            border: { display: false },
          },
        },
        layout: { padding: { top: 4, right: 4, bottom: 0, left: 0 } },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [labels, datasets, height, yMin, yMax, refLow, refHigh]);

  return (
    <div style={{ width: "100%", height }}>
      <canvas ref={canvasRef} />
    </div>
  );
};

export default MiniLineChart;
