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

function parseInteger(rawValue, kind) {
  const normalized = rawValue
    .normalize('NFKC')
    .trim()
    .replace(/^[¥￥]/, '')
    .replace(/−/g, '-');
  if (!normalized || !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(normalized)) return null;
  const value = Number(normalized.replace(/,/g, ''));
  return Number.isSafeInteger(value) && (kind !== 'count' || value >= 0) ? value : null;
}

function parseRate(rawValue) {
  const normalized = rawValue
    .normalize('NFKC')
    .trim()
    .replace(/[％%]$/, '')
    .replace(/−/g, '-');
  if (!normalized || !/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function createEntry(index) {
  const row = document.createElement('tr');
  // This fixed markup never contains user input. User values use textContent.
  row.innerHTML = '<td><strong class="year"></strong></td><td><input type="date" class="target" autocomplete="off" required><small class="weekday"></small></td><td><input class="numeric integer" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0" required></td><td><input class="numeric integer" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0" required></td><td><input class="numeric integer" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0" required></td><td><div class="rate-input"><input class="numeric rate" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0.00" required><span>%</span></div></td>';
  $('rows').append(row);

  const target = row.querySelector('.target');
  const integerInputs = [...row.querySelectorAll('.integer')];
  const rateInput = row.querySelector('.rate');
  const period = index === 0 ? '当年' : `${index}年前`;
  target.setAttribute('aria-label', `${period}の比較対象日`);
  target.disabled = index === 0;

  integerInputs.forEach((input, fieldIndex) => {
    input.setAttribute('aria-label', `${period} ${fieldNames[fieldIndex]}`);
    input.addEventListener('blur', () => {
      const value = parseInteger(input.value, fieldIndex === 0 ? 'count' : 'money');
      if (value !== null) input.value = formatNumber(value);
      render();
    });
  });

  rateInput.setAttribute('aria-label', `${period} 粗利率`);
  rateInput.addEventListener('blur', () => {
    const value = parseRate(rateInput.value);
    if (value !== null) rateInput.value = value.toFixed(2);
    render();
  });

  entries.push({row, target, integerInputs, rateInput});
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

function validateInput(input, parser) {
  const hasValue = input.value.trim() !== '';
  const value = parser(input.value);
  const isInvalid = hasValue && value === null;
  input.classList.toggle('is-missing', !hasValue);
  input.setAttribute('aria-invalid', String(isInvalid));
  return {value, hasValue, isInvalid};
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

    const integerResults = entry.integerInputs.map((input, fieldIndex) =>
      validateInput(input, value => parseInteger(value, fieldIndex === 0 ? 'count' : 'money'))
    );
    const rateResult = validateInput(entry.rateInput, parseRate);
    [...integerResults, rateResult].forEach(result => {
      if (result.value === null) {
        allFieldsValid = false;
        result.isInvalid ? invalidCount += 1 : missingCount += 1;
      }
    });

    const [count, sales, profit] = integerResults.map(result => result.value);
    const rate = rateResult.value;
    const money = value => value === null ? '' : `¥${formatNumber(value)}`;
    const targetText = targetDateIsValid ? entry.target.value.replace(/-/g, '/') : '';
    const rateText = rate === null ? '' : `${rate.toFixed(2)}%`;
    lines.push(
      `・${year ? `${year}年` : ''}　台数：${count === null ? '' : formatNumber(count)}台　`
      + `売上：${money(sales)}　粗利：${money(profit)}　粗利率：${rateText}`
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
    status.textContent = '入力完了';
    status.classList.add('ready');
  } else {
    const messages = [];
    if (missingCount) messages.push(`未入力 ${missingCount}件`);
    if (invalidCount) messages.push(`形式エラー ${invalidCount}件`);
    status.textContent = messages.join('・');
  }
}

function clearAll({showFeedback = false} = {}) {
  entries.forEach(entry => {
    entry.integerInputs.forEach(input => {
      input.value = '';
    });
    entry.rateInput.value = '';
  });
  $('loss').value = '';
  $('holiday').value = '';
  $('reportDate').value = iso(new Date());
  resetDates();
  if (showFeedback) {
    $('status').textContent = '入力をクリアしました';
    $('status').className = 'ready';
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
  const fields = entries
    .flatMap(entry => [...entry.integerInputs, entry.rateInput])
    .concat($('loss'));
  fields[fields.indexOf(event.target) + 1]?.focus();
});

$('clear').addEventListener('click', () => {
  clearAll({showFeedback: true});
  entries[0].integerInputs[0].focus();
});

$('openPreview').addEventListener('click', () => {
  render();
  $('feedback').textContent = '';
  $('feedback').className = '';
  $('previewDialog').showModal();
});

$('closePreview').addEventListener('click', () => {
  $('previewDialog').close();
  $('openPreview').focus();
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
