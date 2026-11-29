import { useState } from 'react';
import { Calendar, Download } from 'lucide-react';
import { BusinessWorkspaceData } from '../types/ledger';
import {
  BusinessKPIs,
  computeReportSeries,
  formatBDT,
  generateReportCsv,
} from '../accounting/ledgerEngine';

interface ReportsViewProps {
  workspace: BusinessWorkspaceData;
  kpis: BusinessKPIs;
  decimalEnabled: boolean;
  initialTab?: 'sales_purchase' | 'expense' | 'due' | 'cash';
}

export function ReportsView({
  workspace,
  kpis,
  decimalEnabled,
  initialTab = 'sales_purchase',
}: ReportsViewProps) {
  const [tab, setTab] = useState<'sales_purchase' | 'expense' | 'due' | 'cash'>(initialTab);
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');

  const series = computeReportSeries(workspace, 6, true);
  const rangeLabel =
    range === 'daily'
      ? 'আজকের হিসাব'
      : range === 'weekly'
      ? 'সাপ্তাহিক রিপোর্ট'
      : range === 'monthly'
      ? '01 Nov - 30 Nov 2025'
      : 'বাৎসরিক রিপোর্ট';

  const handleDownloadCsv = () => {
    const csv = generateReportCsv(workspace);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NijerTally_Report_${workspace.business.businessId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Compute SVG chart coordinates
  const maxVal = Math.max(
    75000,
    ...series.map((p) => Math.max(p.salesTaka, p.purchasesTaka, p.expensesTaka, Math.abs(p.cashNetTaka)))
  );
  const width = 340;
  const height = 160;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getPoints = (vals: number[]) =>
    vals.map((v, i) => {
      const x = padL + (vals.length === 1 ? plotW / 2 : (i / (vals.length - 1)) * plotW);
      const y = padT + plotH - (Math.max(0, v) / maxVal) * plotH;
      return { x, y, val: v };
    });

  const primarySeries =
    tab === 'expense'
      ? series.map((s) => s.expensesTaka)
      : tab === 'cash'
      ? series.map((s) => Math.max(0, s.cashNetTaka))
      : series.map((s) => s.salesTaka);

  const secondarySeries =
    tab === 'sales_purchase' ? series.map((s) => s.purchasesTaka) : [];

  const primaryPts = getPoints(primarySeries);
  const secondaryPts = getPoints(secondarySeries);

  const toPolyline = (pts: { x: number; y: number }[]) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="space-y-4">
      {/* 4 Filter Tabs */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { id: 'sales_purchase', label: 'বেচা-কেনা' },
          { id: 'expense', label: 'খরচ' },
          { id: 'due', label: 'বাকি' },
          { id: 'cash', label: 'ক্যাশ' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as any)}
            className={`py-2 px-2 rounded-full text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#0E8A44] text-white shadow-xs'
                : 'bg-[#EEF4F1] text-[#0B2545] hover:bg-emerald-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Date Range Selector */}
      <div className="bg-white rounded-2xl p-2.5 border border-slate-200 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0B2545] pl-1">
          <Calendar className="w-4 h-4 text-[#1565C0]" />
          <span>{rangeLabel}</span>
        </div>
        <div className="flex items-center gap-1">
          {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                range === r ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {r === 'daily' ? 'দিন' : r === 'weekly' ? 'সপ্তাহ' : r === 'monthly' ? 'মাস' : 'বছর'}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Metric Summary Cards */}
      {tab === 'sales_purchase' && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#DCF5E6] rounded-2xl p-3 text-center">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mb-0.5">মোট বিক্রি</p>
              <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
                {formatBDT(kpis.periodSalesPaisa, decimalEnabled)}
              </p>
            </div>
            <div className="bg-[#DCEBFB] rounded-2xl p-3 text-center">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mb-0.5">মোট কেনা</p>
              <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
                {formatBDT(kpis.periodPurchasesPaisa, decimalEnabled)}
              </p>
            </div>
            <div className="bg-[#EBE2FC] rounded-2xl p-3 text-center">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mb-0.5">মোট লাভ</p>
              <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
                {formatBDT(kpis.periodNetProfitPaisa, decimalEnabled)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            লাভ হিসাব: মোট বিক্রি − বিক্রিত পণ্যের ক্রয়মূল্য (COGS) − অপারেটিং খরচ
          </p>
        </div>
      )}

      {tab === 'expense' && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#FDEEE1] rounded-2xl p-3 text-center">
              <p className="text-[11px] font-semibold text-slate-700">মোট খরচ</p>
              <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
                {formatBDT(kpis.periodExpensesPaisa, decimalEnabled)}
              </p>
            </div>
            <div className="bg-[#DCF5E6] rounded-2xl p-3 text-center">
              <p className="text-[11px] font-semibold text-slate-700">মোট গ্রস লাভ</p>
              <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
                {formatBDT(kpis.periodGrossProfitPaisa, decimalEnabled)}
              </p>
            </div>
            <div className="bg-[#EBE2FC] rounded-2xl p-3 text-center">
              <p className="text-[11px] font-semibold text-slate-700">নিট লাভ</p>
              <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
                {formatBDT(kpis.periodNetProfitPaisa, decimalEnabled)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            লাভ হিসাব: মোট বিক্রি − বিক্রিত পণ্যের ক্রয়মূল্য (COGS) − অপারেটিং খরচ
          </p>
        </div>
      )}

      {tab === 'due' && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-[#FDECEC] rounded-2xl p-3 text-center">
            <p className="text-[11px] font-semibold text-slate-700">মোট পাবো</p>
            <p className="text-sm sm:text-lg font-extrabold text-[#DC2626] tabular-nums">
              {formatBDT(kpis.totalReceivablePaisa, decimalEnabled)}
            </p>
          </div>
          <div className="bg-[#FEF9C3] rounded-2xl p-3 text-center">
            <p className="text-[11px] font-semibold text-slate-700">মোট দিবো</p>
            <p className="text-sm sm:text-lg font-extrabold text-[#CA8A04] tabular-nums">
              {formatBDT(kpis.totalPayablePaisa, decimalEnabled)}
            </p>
          </div>
          <div className="bg-[#DCEBFB] rounded-2xl p-3 text-center">
            <p className="text-[11px] font-semibold text-slate-700">নিট অবস্থান</p>
            <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
              {formatBDT(kpis.totalReceivablePaisa - kpis.totalPayablePaisa, decimalEnabled)}
            </p>
          </div>
        </div>
      )}

      {tab === 'cash' && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-[#DCF5E6] rounded-2xl p-3 text-center">
            <p className="text-[11px] font-semibold text-slate-700">আজ ক্যাশ ইন</p>
            <p className="text-sm sm:text-lg font-extrabold text-[#0E8A44] tabular-nums">
              {formatBDT(kpis.todayCashInPaisa, decimalEnabled)}
            </p>
          </div>
          <div className="bg-[#FDECEC] rounded-2xl p-3 text-center">
            <p className="text-[11px] font-semibold text-slate-700">আজ ক্যাশ আউট</p>
            <p className="text-sm sm:text-lg font-extrabold text-[#DC2626] tabular-nums">
              {formatBDT(kpis.todayCashOutPaisa, decimalEnabled)}
            </p>
          </div>
          <div className="bg-[#DCEBFB] rounded-2xl p-3 text-center">
            <p className="text-[11px] font-semibold text-slate-700">বর্তমান ক্যাশ</p>
            <p className="text-sm sm:text-lg font-extrabold text-[#0B2545] tabular-nums">
              {formatBDT(kpis.currentCashPaisa, decimalEnabled)}
            </p>
          </div>
        </div>
      )}

      {/* Interactive SVG Dual-Line Chart */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs">
        <div className="flex items-center justify-center gap-6 mb-3 text-xs font-bold">
          <span className="flex items-center gap-1.5 text-[#0B2545]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" />
            {tab === 'expense' ? 'খরচ' : tab === 'cash' ? 'নিট ক্যাশ' : 'বিক্রি'}
          </span>
          {tab === 'sales_purchase' && (
            <span className="flex items-center gap-1.5 text-[#0B2545]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0E8A44]" />
              কেনা
            </span>
          )}
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 sm:h-60 overflow-visible">
          {[0, 0.33, 0.66, 1].map((ratio, idx) => {
            const y = padT + plotH - ratio * plotH;
            const labelVal = Math.round((maxVal * ratio) / 1000);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 6}
                  y={y + 4}
                  textAnchor="end"
                  className="text-[9px] fill-slate-500 font-medium"
                >
                  {labelVal === 0 ? '0' : `${labelVal}k`}
                </text>
              </g>
            );
          })}

          {primaryPts.length > 1 && (
            <polyline
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={toPolyline(primaryPts)}
            />
          )}

          {secondaryPts.length > 1 && (
            <polyline
              fill="none"
              stroke="#0E8A44"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={toPolyline(secondaryPts)}
            />
          )}

          {primaryPts.map((pt, i) => (
            <circle key={`p-${i}`} cx={pt.x} cy={pt.y} r="4" fill="#1D4ED8" stroke="#fff" strokeWidth="1.5" />
          ))}
          {secondaryPts.map((pt, i) => (
            <circle key={`s-${i}`} cx={pt.x} cy={pt.y} r="4" fill="#0E8A44" stroke="#fff" strokeWidth="1.5" />
          ))}

          {series.map((item, i) => {
            const x = padL + (series.length === 1 ? plotW / 2 : (i / (series.length - 1)) * plotW);
            return (
              <text
                key={item.label}
                x={x}
                y={height - 6}
                textAnchor="middle"
                className="text-[9px] fill-slate-600 font-semibold"
              >
                {item.label}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Download Report CTA */}
      <button
        type="button"
        onClick={handleDownloadCsv}
        className="w-full py-3.5 px-5 rounded-full bg-[#0B3052] hover:bg-[#0E3C66] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
      >
        <Download className="w-5 h-5" />
        <span>রিপোর্ট ডাউনলোড করুন (CSV)</span>
      </button>
    </div>
  );
}
