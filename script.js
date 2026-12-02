'use strict';

const $ = id => document.getElementById(id);
const weekdays = '日月火水木金土';
const fieldNames = ['台数', '売上', '粗利'];
const entries = [];

const iso = date => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0')
].join('-');
const fromISO = value => new Date(`${value}T12:00:00`);
const isValidDate = value => Boolean(value) && !Number.isNaN(+fromISO(value));
const formatNumber = value => value.toLocaleString('ja-JP');

function comparisonDate(value, yearsAgo) {
  const date = fromISO(value);
  date.setDate(date.getDate() - (364 * yearsAgo));
  return iso(date);
}

function parseNumber(rawValue, kind) {
  const normalized = rawValue
    .normalize('NFKC')
    .trim()
    .replace(/^[¥￥]/, '')
    .replace(/−/g, '-');
  if (!normalized || !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(normalized)) return null;
  const value = Number(normalized.replace(/,/g, ''));
  return Number.isSafeInteger(value) && (kind !== 'count' || value >= 0) ? value : null;
}

function grossRate(sales, profit) {
  return sales === 0 ? null : (profit / sales * 100).toFixed(2);
}

function createEntry(index) {
  const row = document.createElement('tr');
  // This fixed markup never contains user input. User values use textContent.
  row.innerHTML = '<td><strong class="year"></strong></td><td><input type="date" class="target" autocomplete="off" required><small class="weekday"></small></td><td><input class="numeric" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0" required></td><td><input class="numeric" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0" required></td><td><input class="numeric" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0" required></td><td class="rate">—</td>';
  $('rows').append(row);

  const target = row.querySelector('.target');
  const numericInputs = [...row.querySelectorAll('.numeric')];
  const period = index === 0 ? '当年' : `${index}年前`;
  target.setAttribute('aria-label', `${period}の比較対象日`);
  target.disabled = index === 0;

  numericInputs.forEach((input, fieldIndex) => {
    const kind = fieldIndex === 0 ? 'count' : 'money';
    input.setAttribute('aria-label', `${period} ${fieldNames[fieldIndex]}`);
    input.addEventListener('blur', () => {
      const value = parseNumber(input.value, kind);
      if (value !== null) input.value = formatNumber(value);
      render();
    });
  });
  entries.push({row, target, numericInputs});
}

for (let index = 0; index < 3; index += 1) createEntry(index);

function resetDates() {
  const reportDate = $('reportDate').value;
  if (!isValidDate(reportDate)) {
    render();
    return;
  }
  entries.forEach((entry, index) => {
    entry.target.value = comparisonDate(reportDate, index);
  });
  render();
}

function render() {
  const reportDate = $('reportDate').value;
  const reportDateIsValid = isValidDate(reportDate);
  const date = fromISO(reportDate);
  let missingCount = reportDateIsValid ? 0 : 1;
  let invalidCount = 0;
  let comparisonWarning = false;
  let allFieldsValid = reportDateIsValid;
  const lines = [
    reportDateIsValid
      ? `${date.getMonth() + 1}/${date.getDate()}（${weekdays[date.getDay()]}）名古屋`
      : '／（ ）名古屋',
    ''
  ];

  $('reportDate').classList.toggle('is-missing', !reportDate);
  $('reportDate').setAttribute('aria-invalid', String(Boolean(reportDate) && !reportDateIsValid));

  entries.forEach((entry, index) => {
    const year = reportDateIsValid ? date.getFullYear() - index : '';
    const targetDateIsValid = isValidDate(entry.target.value);
    const targetDate = fromISO(entry.target.value);
    entry.row.querySelector('.year').textContent = year ? `${year}年` : '—';
    entry.target.classList.toggle('is-missing', !entry.target.value);
    entry.target.setAttribute('aria-invalid', String(Boolean(entry.target.value) && !targetDateIsValid));

    if (!targetDateIsValid) {
      allFieldsValid = false;
      entry.target.value ? invalidCount += 1 : missingCount += 1;
    }

    const dateMismatch = reportDateIsValid
      && targetDateIsValid
      && (targetDate.getDay() !== date.getDay() || targetDate.getFullYear() !== year);
    comparisonWarning ||= dateMismatch;
    const weekday = entry.row.querySelector('.weekday');
    weekday.textContent = targetDateIsValid
      ? `${weekdays[targetDate.getDay()]}曜日${dateMismatch ? '・年度または曜日を確認' : ''}`
      : '';
    weekday.classList.toggle('warning', dateMismatch);

    const values = entry.numericInputs.map((input, fieldIndex) => {
      const hasValue = input.value.trim() !== '';
      const value = parseNumber(input.value, fieldIndex === 0 ? 'count' : 'money');
      const isInvalid = hasValue && value === null;
      input.classList.toggle('is-missing', !hasValue);
      input.setAttribute('aria-invalid', String(isInvalid));
      if (value === null) {
        allFieldsValid = false;
        isInvalid ? invalidCount += 1 : missingCount += 1;
      }
      return value;
    });

    const [count, sales, profit] = values;
    const rate = sales === null || profit === null ? null : grossRate(sales, profit);
    const rateText = rate === null
      ? (sales === 0 && profit !== null ? '算出不可' : '—')
      : `${rate}%`;
    entry.row.querySelector('.rate').textContent = rateText;

    const money = value => value === null ? '' : `¥${formatNumber(value)}`;
    const targetText = targetDateIsValid ? entry.target.value.replace(/-/g, '/') : '';
    lines.push(
      `・${year ? `${year}年` : ''}　台数：${count === null ? '' : formatNumber(count)}台　`
      + `売上：${money(sales)}　粗利：${money(profit)}　粗利率：${rateText === '—' ? '' : rateText}`
      + `（${targetText}）`
    );
  });

  lines.push('', '【赤字】', $('loss').value, '', '【翌日休暇取得者】', $('holiday').value);
  $('preview').textContent = lines.join('\n');
  $('copy').disabled = !allFieldsValid;

  const status = $('status');
  status.className = '';
  if (allFieldsValid && comparisonWarning) {
    status.textContent = '入力完了・比較対象日を確認してください';
    status.classList.add('warning');
  } else if (allFieldsValid) {
    status.textContent = '入力完了・コピーできます';
    status.classList.add('ready');
  } else {
    const messages = [];
    if (missingCount) messages.push(`未入力 ${missingCount}件`);
    if (invalidCount) messages.push(`形式エラー ${invalidCount}件`);
    status.textContent = messages.join('・');
  }
}

function clearAll({showFeedback = false} = {}) {
  entries.forEach(entry => entry.numericInputs.forEach(input => {
    input.value = '';
  }));
  $('loss').value = '';
  $('holiday').value = '';
  $('reportDate').value = iso(new Date());
  resetDates();
  if (showFeedback) {
    $('feedback').textContent = '入力をクリアしました';
    $('feedback').className = 'success';
  }
}

$('reportDate').addEventListener('change', resetDates);
document.addEventListener('input', () => {
  $('feedback').textContent = '';
  $('feedback').className = '';
  render();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || !event.target.matches('input.numeric') || event.isComposing) return;
  event.preventDefault();
  const fields = entries.flatMap(entry => entry.numericInputs).concat($('loss'));
  fields[fields.indexOf(event.target) + 1]?.focus();
});

$('clear').addEventListener('click', () => {
  clearAll({showFeedback: true});
  entries[0].numericInputs[0].focus();
});

$('copy').addEventListener('click', async () => {
  if ($('copy').disabled) return;
  try {
    await navigator.clipboard.writeText($('preview').textContent);
    $('feedback').textContent = 'コピーしました';
    $('feedback').className = 'success';
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('preview'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $('feedback').textContent = '自動コピー不可：選択済みの文章をCtrl+Cでコピーしてください';
    $('feedback').className = 'warning';
  }
});

window.addEventListener('pagehide', () => clearAll());
window.addEventListener('pageshow', event => {
  if (event.persisted) clearAll();
});
clearAll();
