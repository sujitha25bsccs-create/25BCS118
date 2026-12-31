export function formatCurrency(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: amount >= 1000 ? 0 : 2,
  }).format(amount || 0);
}

export function formatNumber(num, decimals = 0) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num || 0);
}

export function formatWeight(kg) {
  if (kg >= 1000) {
    return `${(kg / 1000).toFixed(2)} t`;
  }
  return `${formatNumber(kg, kg < 10 ? 1 : 0)} kg`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getDaysSince(dateStr) {
  if (!dateStr) return null;
  const start = new Date(dateStr);
  if (Number.isNaN(start.getTime())) return null;
  const diffDays = Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 ? diffDays : 0;
}

export function getDaysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

export function formatTimeAgo(dateStr) {
  if (!dateStr) return '';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function evaluateWaterReading(reading, thresholds) {
  const issues = [];
  let severity = 'optimal';

  const flag = (level, msg) => {
    issues.push({ level, msg });
    if (level === 'critical') severity = 'critical';
    else if (level === 'warning' && severity !== 'critical') severity = 'warning';
  };

  if (reading.dissolvedOxygen < thresholds.doCritical) {
    flag('critical', `Critical DO (${reading.dissolvedOxygen} mg/L)`);
  } else if (reading.dissolvedOxygen < thresholds.doMin) {
    flag('warning', `Low DO (${reading.dissolvedOxygen} mg/L)`);
  }

  if (reading.ph < thresholds.phMin - 0.4 || reading.ph > thresholds.phMax + 0.4) {
    flag('critical', `Critical pH (${reading.ph})`);
  } else if (reading.ph < thresholds.phMin || reading.ph > thresholds.phMax) {
    flag('warning', `pH out of range (${reading.ph})`);
  }

  if (reading.temperature < thresholds.tempMin - 2 || reading.temperature > thresholds.tempMax + 2) {
    flag('critical', `Extreme temp (${reading.temperature}°C)`);
  } else if (reading.temperature < thresholds.tempMin || reading.temperature > thresholds.tempMax) {
    flag('warning', `Temp drift (${reading.temperature}°C)`);
  }

  if (reading.ammonia > thresholds.ammoniaCritical) {
    flag('critical', `Toxic ammonia (${reading.ammonia} mg/L)`);
  } else if (reading.ammonia > thresholds.ammoniaMax) {
    flag('warning', `Elevated ammonia (${reading.ammonia} mg/L)`);
  }

  return { severity, issues };
}

export function calculateFCR(totalFeedKg, biomassGainKg) {
  if (!biomassGainKg || biomassGainKg <= 0) return 0;
  return Number((totalFeedKg / biomassGainKg).toFixed(2));
}

export function exportToCSV(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          const escaped = String(val).replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
