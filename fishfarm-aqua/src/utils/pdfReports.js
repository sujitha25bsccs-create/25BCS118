import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatWeight,
} from './formatters';
import { getOxygenCondition } from '../components/ui/OxygenStatusIndicator';

const OCEAN_DARK = [6, 56, 88];     // #063858
const OCEAN_BLUE = [2, 123, 189];   // #027bbd
const MINT_GREEN = [34, 197, 103];  // #22c567
const MINT_SOFT = [236, 253, 243];  // #ecfdf3
const OCEAN_SOFT = [240, 249, 255]; // #f0f9ff
const TEXT_DARK = [15, 36, 51];
const TEXT_MUTED = [100, 116, 139];

function estimateSatPct(doMgL, tempC) {
  const maxSat = Math.max(
    4,
    14.62 - 0.3898 * tempC + 0.006969 * tempC * tempC - 0.00005897 * tempC ** 3
  );
  return Math.min(150, Math.round((doMgL / maxSat) * 100));
}

function drawBrandedHeader(doc, title, subtitle, settings, scopeLabel) {
  const pageW = doc.internal.pageSize.getWidth();

  // Top ocean blue banner
  doc.setFillColor(...OCEAN_DARK);
  doc.rect(0, 0, pageW, 34, 'F');

  // Subtle mint accent stripe along bottom of header
  doc.setFillColor(...MINT_GREEN);
  doc.rect(0, 34, pageW, 2.2, 'F');

  // Brand label
  doc.setTextColor(134, 239, 178);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('AQUAFLOW  ·  FISHFARM AQUA MANAGEMENT', 14, 11);

  // Main title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 21);

  // Subtitle
  doc.setTextColor(219, 234, 254);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(subtitle, 14, 28);

  // Right metadata block
  const generated = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  doc.setFontSize(8);
  doc.setTextColor(224, 242, 254);
  doc.text(settings.farmName || 'BlueTide Aquaculture', pageW - 14, 13, { align: 'right' });
  doc.text(`Scope: ${scopeLabel}`, pageW - 14, 19.5, { align: 'right' });
  doc.text(`Generated: ${generated}`, pageW - 14, 26, { align: 'right' });

  return 44;
}

function drawKpiRow(doc, y, cards) {
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const gap = 4;
  const cardW = (pageW - margin * 2 - gap * (cards.length - 1)) / cards.length;
  const cardH = 20;

  cards.forEach((card, idx) => {
    const x = margin + idx * (cardW + gap);
    doc.setFillColor(...(card.tint === 'mint' ? MINT_SOFT : OCEAN_SOFT));
    doc.setDrawColor(186, 230, 253);
    doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'FD');

    // Accent top dot/bar
    doc.setFillColor(...(card.tint === 'mint' ? MINT_GREEN : card.tint === 'rose' ? [244, 63, 94] : card.tint === 'amber' ? [245, 158, 11] : OCEAN_BLUE));
    doc.roundedRect(x, y, cardW, 2, 1, 1, 'F');

    doc.setTextColor(...TEXT_MUTED);
    doc.setFontSize(7.2);
    doc.setFont('helvetica', 'bold');
    doc.text(card.label.toUpperCase(), x + 3.5, y + 7.5);

    doc.setTextColor(...TEXT_DARK);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(String(card.value), x + 3.5, y + 14.2);

    if (card.sub) {
      doc.setTextColor(...TEXT_MUTED);
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'normal');
      doc.text(String(card.sub), x + 3.5, y + 18);
    }
  });

  return y + cardH + 8;
}

function drawSectionHeading(doc, y, text) {
  if (y > 260) {
    doc.addPage();
    y = 18;
  }
  doc.setFillColor(...OCEAN_BLUE);
  doc.rect(14, y - 3.5, 2.5, 6.2, 'F');
  doc.setTextColor(...OCEAN_DARK);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(text, 19, y + 1.2);
  return y + 6;
}

function finalizeWithFooters(doc, settings, filename) {
  const pageCount = doc.internal.getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.line(14, pageH - 12, pageW - 14, pageH - 12);
    doc.setFontSize(7.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${settings.farmName || 'BlueTide Aquaculture'}  ·  ${settings.location || ''}  ·  Prepared by ${settings.manager || 'Manager'}`,
      14,
      pageH - 7.5
    );
    doc.text(`Page ${i} of ${pageCount}`, pageW - 14, pageH - 7.5, { align: 'right' });
  }

  doc.save(filename);
}

function tableDefaults(startY) {
  return {
    startY,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.6,
      textColor: TEXT_DARK,
      lineColor: [219, 234, 254],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: OCEAN_BLUE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: [248, 252, 255],
    },
  };
}

function filterByPond(list, pondId, key = 'pondId') {
  if (!pondId || pondId === 'all') return list;
  return list.filter((item) => item[key] === pondId);
}

function getPondName(state, pondId) {
  const p = state.ponds.find((x) => x.id === pondId);
  return p ? `${p.code} — ${p.species}` : pondId || '—';
}

function appendHealthSection(doc, startY, state, pondId) {
  let y = startY;
  const records = filterByPond(state.healthRecords || [], pondId);
  const active = records.filter((r) => r.status === 'active').length;
  const monitoring = records.filter((r) => r.status === 'monitoring').length;
  const resolved = records.filter((r) => r.status === 'resolved').length;
  const txCount = records.reduce((s, r) => s + (r.treatments?.length || 0), 0);

  y = drawKpiRow(doc, y, [
    { label: 'Active Cases', value: active, sub: 'Needs treatment', tint: active > 0 ? 'rose' : 'mint' },
    { label: 'Monitoring', value: monitoring, sub: 'Under follow-up', tint: 'amber' },
    { label: 'Resolved Cases', value: resolved, sub: 'Fully recovered', tint: 'mint' },
    { label: 'Treatments Logged', value: txCount, sub: `${records.length} total cases`, tint: 'ocean' },
  ]);

  y = drawSectionHeading(doc, y, 'Disease Cases & Observed Symptoms');
  autoTable(doc, {
    ...tableDefaults(y),
    head: [['Date', 'Pond', 'Disease / Condition', 'Category', 'Severity', 'Status', 'Symptoms']],
    body: records.length
      ? records.map((r) => [
          formatDate(r.dateObserved),
          getPondName(state, r.pondId),
          r.disease,
          r.category,
          r.severity.toUpperCase(),
          r.status.toUpperCase(),
          (r.symptoms || []).join(', '),
        ])
      : [['—', '—', 'No health cases recorded in selected scope', '', '', '', '']],
    columnStyles: { 6: { cellWidth: 42 } },
  });
  y = (doc.lastAutoTable?.finalY || y) + 10;

  // Flatten treatment history
  const treatments = [];
  records.forEach((r) => {
    (r.treatments || []).forEach((tx) => {
      treatments.push([
        formatDate(tx.date),
        getPondName(state, r.pondId),
        r.disease,
        tx.medication,
        tx.dosage,
        tx.method,
        tx.outcome || '—',
      ]);
    });
  });

  y = drawSectionHeading(doc, y, 'Treatment History');
  autoTable(doc, {
    ...tableDefaults(y),
    head: [['Date', 'Pond', 'Case', 'Medication / Action', 'Dosage', 'Method', 'Outcome']],
    body: treatments.length
      ? treatments
      : [['—', '—', 'No treatments logged in selected scope', '', '', '', '']],
    headStyles: { ...tableDefaults(y).headStyles, fillColor: [22, 163, 82] },
  });

  return (doc.lastAutoTable?.finalY || y) + 10;
}

function appendOxygenSection(doc, startY, state, pondId) {
  let y = startY;
  const th = state.settings.thresholds;
  const ponds = filterByPond(
    state.ponds.filter((p) => p.status !== 'maintenance'),
    pondId,
    'id'
  );
  const dos = ponds.map((p) => p.waterParams.dissolvedOxygen);
  const avgDO = dos.length ? (dos.reduce((s, v) => s + v, 0) / dos.length).toFixed(2) : '0.00';
  const minDO = dos.length ? Math.min(...dos).toFixed(1) : '0.0';
  const maxDO = dos.length ? Math.max(...dos).toFixed(1) : '0.0';
  const belowCount = ponds.filter((p) => getOxygenCondition(p.waterParams.dissolvedOxygen, th) !== 'normal').length;

  y = drawKpiRow(doc, y, [
    { label: 'Avg Dissolved O2', value: `${avgDO} mg/L`, sub: `Safe min >= ${th.doMin}`, tint: 'ocean' },
    { label: 'Lowest DO', value: `${minDO} mg/L`, sub: `Critical < ${th.doCritical}`, tint: Number(minDO) < th.doMin ? 'amber' : 'mint' },
    { label: 'Highest DO', value: `${maxDO} mg/L`, sub: 'Peak saturation', tint: 'mint' },
    { label: 'Below Safe Limit', value: belowCount, sub: `${ponds.length} monitored units`, tint: belowCount > 0 ? 'rose' : 'mint' },
  ]);

  y = drawSectionHeading(doc, y, 'Current Pond Oxygen Levels & Status');
  autoTable(doc, {
    ...tableDefaults(y),
    head: [['Code', 'Pond Name', 'Species', 'DO (mg/L)', 'O2 Sat %', 'Temp (°C)', 'pH', 'Status']],
    body: ponds.map((p) => {
      const wp = p.waterParams;
      const cond = getOxygenCondition(wp.dissolvedOxygen, th);
      return [
        p.code,
        p.name,
        p.species,
        wp.dissolvedOxygen.toFixed(1),
        `${estimateSatPct(wp.dissolvedOxygen, wp.temperature)}%`,
        wp.temperature.toFixed(1),
        wp.ph,
        cond.toUpperCase(),
      ];
    }),
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const val = String(data.cell.raw);
        if (val === 'CRITICAL') data.cell.styles.textColor = [225, 29, 72];
        else if (val === 'LOW') data.cell.styles.textColor = [217, 119, 6];
        else data.cell.styles.textColor = [22, 163, 82];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });
  y = (doc.lastAutoTable?.finalY || y) + 10;

  const oxygenAlerts = filterByPond(state.oxygenAlerts || [], pondId);
  if (oxygenAlerts.length > 0) {
    y = drawSectionHeading(doc, y, 'Automatic Low-Oxygen Alert History');
    autoTable(doc, {
      ...tableDefaults(y),
      head: [['Pond', 'Condition', 'DO (mg/L)', 'Safe Limit', 'Source', 'Alert Status']],
      body: oxygenAlerts.slice(0, 15).map((a) => [
        a.pondName,
        a.condition.toUpperCase(),
        Number(a.doValue).toFixed(1),
        `${a.safeLimit} mg/L`,
        a.source,
        a.status.toUpperCase(),
      ]),
      headStyles: { ...tableDefaults(y).headStyles, fillColor: [217, 119, 6] },
    });
    y = (doc.lastAutoTable?.finalY || y) + 10;
  }

  const logs = filterByPond([...state.waterLogs], pondId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 20);

  y = drawSectionHeading(doc, y, 'Recent Daily Dissolved Oxygen Logs');
  autoTable(doc, {
    ...tableDefaults(y),
    head: [['Date', 'Pond', 'DO (mg/L)', 'Status', 'Temp (°C)', 'pH', 'Ammonia', 'Note']],
    body: logs.map((l) => [
      formatDate(l.date),
      getPondName(state, l.pondId),
      l.dissolvedOxygen,
      getOxygenCondition(l.dissolvedOxygen, th).toUpperCase(),
      l.temperature,
      l.ph,
      l.ammonia,
      l.note || '—',
    ]),
  });

  return (doc.lastAutoTable?.finalY || y) + 10;
}

function appendProductionSection(doc, startY, state, pondId) {
  let y = startY;
  const currency = state.settings.currency || 'USD';
  const ponds = filterByPond(state.ponds, pondId, 'id');
  const harvests = filterByPond(state.harvests || [], pondId);
  const growth = filterByPond(state.growthSamples || [], pondId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 15);
  const costs = pondId && pondId !== 'all'
    ? (state.farmCosts || []).filter((c) => c.pondId === pondId)
    : state.farmCosts || [];

  const totalPop = ponds.reduce((s, p) => s + (p.fishCount || 0), 0);
  const totalBiomass = ponds.reduce((s, p) => s + (p.biomassKg || 0), 0);
  const harvestWeight = harvests.reduce((s, h) => s + Number(h.weightKg || 0), 0);
  const revenue = harvests.reduce((s, h) => s + Number(h.revenue || 0), 0);
  const expenses = costs.reduce((s, c) => s + Number(c.amount || 0), 0);

  y = drawKpiRow(doc, y, [
    { label: 'Live Population', value: formatNumber(totalPop), sub: `${ponds.length} units`, tint: 'ocean' },
    { label: 'Standing Biomass', value: formatWeight(totalBiomass), sub: 'Current stock', tint: 'mint' },
    { label: 'Total Harvested', value: formatWeight(harvestWeight), sub: `${harvests.length} batches`, tint: 'ocean' },
    { label: 'Harvest Revenue', value: formatCurrency(revenue, currency), sub: `Net: ${formatCurrency(revenue - expenses, currency)}`, tint: revenue >= expenses ? 'mint' : 'rose' },
  ]);

  y = drawSectionHeading(doc, y, 'Pond Stock & Biomass Summary');
  autoTable(doc, {
    ...tableDefaults(y),
    head: [['Code', 'Pond Name', 'Species', 'Size (m2)', 'Population', 'Avg Wt (g)', 'Biomass', 'Survival']],
    body: ponds.map((p) => [
      p.code,
      p.name,
      p.species,
      formatNumber(p.areaSqm),
      formatNumber(p.fishCount),
      p.avgWeightG,
      formatWeight(p.biomassKg),
      `${p.survivalRate}%`,
    ]),
  });
  y = (doc.lastAutoTable?.finalY || y) + 10;

  y = drawSectionHeading(doc, y, 'Harvest Production Records');
  autoTable(doc, {
    ...tableDefaults(y),
    head: [['Date', 'Pond', 'Species', 'Weight', 'Price/kg', 'Revenue', 'Buyer', 'Grade']],
    body: harvests.length
      ? harvests.map((h) => [
          formatDate(h.date),
          getPondName(state, h.pondId),
          h.species,
          formatWeight(h.weightKg),
          formatCurrency(h.pricePerKg, currency),
          formatCurrency(h.revenue, currency),
          h.buyer,
          h.grade,
        ])
      : [['—', '—', 'No harvest records found for selected scope', '', '', '', '', '']],
    headStyles: { ...tableDefaults(y).headStyles, fillColor: [22, 163, 82] },
  });
  y = (doc.lastAutoTable?.finalY || y) + 10;

  if (growth.length > 0) {
    y = drawSectionHeading(doc, y, 'Recent Growth Sampling (Weight & Size)');
    autoTable(doc, {
      ...tableDefaults(y),
      head: [['Date', 'Pond', 'Sample n', 'Avg Weight (g)', 'Avg Length (cm)', 'Range (cm)', 'Note']],
      body: growth.map((g) => [
        formatDate(g.date),
        getPondName(state, g.pondId),
        g.sampleSize,
        g.avgWeightG,
        g.avgLengthCm,
        `${g.minLengthCm}–${g.maxLengthCm}`,
        g.note || '—',
      ]),
    });
    y = (doc.lastAutoTable?.finalY || y) + 10;
  }

  // Operating cost summary line
  const byCat = { Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };
  costs.forEach((c) => {
    if (byCat[c.category] !== undefined) byCat[c.category] += Number(c.amount || 0);
  });
  y = drawSectionHeading(doc, y, 'Production Cost Summary');
  autoTable(doc, {
    ...tableDefaults(y),
    head: [['Feed', 'Electricity', 'Medicines', 'Maintenance', 'Total Cost', 'Realized Profit']],
    body: [
      [
        formatCurrency(byCat.Feed, currency),
        formatCurrency(byCat.Electricity, currency),
        formatCurrency(byCat.Medicines, currency),
        formatCurrency(byCat.Maintenance, currency),
        formatCurrency(expenses, currency),
        formatCurrency(revenue - expenses, currency),
      ],
    ],
  });

  return (doc.lastAutoTable?.finalY || y) + 10;
}

function getScopeLabel(state, pondId) {
  if (!pondId || pondId === 'all') return 'All Ponds';
  const p = state.ponds.find((x) => x.id === pondId);
  return p ? `${p.code} — ${p.name}` : 'Selected Pond';
}

function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

export function downloadHealthReportPDF(state, pondId = 'all') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const scope = getScopeLabel(state, pondId);
  const y = drawBrandedHeader(
    doc,
    'Fish Health Report',
    'Disease observations, symptoms breakdown, and treatment histories',
    state.settings,
    scope
  );
  appendHealthSection(doc, y, state, pondId);
  finalizeWithFooters(doc, state.settings, `aquaflow-health-report-${todayStamp()}.pdf`);
}

export function downloadOxygenReportPDF(state, pondId = 'all') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const scope = getScopeLabel(state, pondId);
  const y = drawBrandedHeader(
    doc,
    'Oxygen Levels Report',
    'Dissolved oxygen status (Normal / Low / Critical), alerts & history',
    state.settings,
    scope
  );
  appendOxygenSection(doc, y, state, pondId);
  finalizeWithFooters(doc, state.settings, `aquaflow-oxygen-report-${todayStamp()}.pdf`);
}

export function downloadProductionReportPDF(state, pondId = 'all') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const scope = getScopeLabel(state, pondId);
  const y = drawBrandedHeader(
    doc,
    'Fish Production Report',
    'Stock biomass, growth sampling, harvest output, revenue & costs',
    state.settings,
    scope
  );
  appendProductionSection(doc, y, state, pondId);
  finalizeWithFooters(doc, state.settings, `aquaflow-production-report-${todayStamp()}.pdf`);
}

export function downloadFullFarmReportPDF(state, pondId = 'all') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const scope = getScopeLabel(state, pondId);

  let y = drawBrandedHeader(
    doc,
    'Comprehensive Farm Report',
    'Combined Fish Health, Oxygen Levels & Fish Production Report',
    state.settings,
    scope
  );
  y = drawSectionHeading(doc, y, '1. Fish Production Overview');
  appendProductionSection(doc, y, state, pondId);

  doc.addPage();
  y = drawBrandedHeader(
    doc,
    'Oxygen Levels Summary',
    'Section 2 · Dissolved oxygen monitoring, statuses & threshold logs',
    state.settings,
    scope
  );
  appendOxygenSection(doc, y, state, pondId);

  doc.addPage();
  y = drawBrandedHeader(
    doc,
    'Fish Health Summary',
    'Section 3 · Diseases, observed symptoms & treatment histories',
    state.settings,
    scope
  );
  appendHealthSection(doc, y, state, pondId);

  finalizeWithFooters(doc, state.settings, `aquaflow-full-farm-report-${todayStamp()}.pdf`);
}
