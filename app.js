(function () {
  'use strict';

  const Data = window.AttendanceData;
  const Calc = window.AttendanceCalc;

  // ==================== SVG ICONS ====================
  const ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    ban: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>',
    chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    calendarOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 4.2A2 2 0 0 0 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 1.8-1.2"/><path d="M21 15.6V6a2 2 0 0 0-2-2H9.4"/><path d="M16 2v4M3 10h7M21 10h-5.4M2 2l20 20"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/></svg>',
  };

  // ==================== APP STATE ====================
  let state = loadState();
  const todayKey = Calc.toDateKey(new Date());

  const ui = {
    activeTab: 'today',
    todayDate: todayKey,
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(),
    calSelectedDate: todayKey,
    dashFilter: 'all', // 'all' | 'risk' | 'safe'
    dashSort: 'pct-asc', // 'pct-asc' | 'pct-desc' | 'name'
    expandedSubjects: new Set(),
    ttEditorDay: getInitialWeekday(),
  };

  let toastTimer = null;
  let modalOnClose = null;

  function getInitialWeekday() {
    const dow = new Date().getDay();
    return dow >= 1 && dow <= 5 ? dow : 1;
  }

  // ==================== STORAGE ====================
  function normalizeState(raw) {
    const base = Data.createDefaultState();
    if (!raw || typeof raw !== 'object') return base;

    const merged = {
      schemaVersion: 1,
      setupComplete: Boolean(raw.setupComplete),
      settings: {
        batch: Data.BATCHES.includes(raw.settings?.batch) ? raw.settings.batch : base.settings.batch,
        elective: Data.ELECTIVES.includes(raw.settings?.elective) ? raw.settings.elective : base.settings.elective,
        semesterStart: isValidDateKey(raw.settings?.semesterStart) ? raw.settings.semesterStart : base.settings.semesterStart,
        semesterEnd: isValidDateKey(raw.settings?.semesterEnd) ? raw.settings.semesterEnd : base.settings.semesterEnd,
        targetPercent: sanitizeTarget(raw.settings?.targetPercent, base.settings.targetPercent),
        labWeight: raw.settings?.labWeight === 1 ? 1 : 2,
      },
      timetable: raw.timetable && typeof raw.timetable === 'object' ? sanitizeTimetable(raw.timetable) : base.timetable,
      days: raw.days && typeof raw.days === 'object' ? raw.days : {},
    };

    return merged;
  }

  function sanitizeTimetable(tt) {
    const out = {};
    for (let d = 0; d <= 6; d += 1) {
      out[d] = Array.isArray(tt[d]) ? tt[d].map((s) => JSON.parse(JSON.stringify(s))) : [];
    }
    return out;
  }

  function sanitizeTarget(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(100, Math.max(1, Math.round(n)));
  }

  function isValidDateKey(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(Data.STORAGE_KEY);
      if (!raw) return Data.createDefaultState();
      return normalizeState(JSON.parse(raw));
    } catch (err) {
      console.warn('Could not load saved state:', err);
      return Data.createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(Data.STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Storage full or blocked — export a backup', 'red');
    }
  }

  // ==================== HELPERS ====================
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTime12(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return hhmm || '';
    const [hStr, mStr] = hhmm.split(':');
    let h = Number(hStr);
    const suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${suffix}`;
  }

  function formatTimeRange(start, end) {
    const s = formatTime12(start);
    const e = formatTime12(end);
    if (!s || !e) return s || e;
    const sSuffix = s.slice(-2);
    const eSuffix = e.slice(-2);
    if (sSuffix === eSuffix) {
      return `${s.slice(0, -3)} – ${e}`;
    }
    return `${s} – ${e}`;
  }

  function formatDateDisplay(dateStr, opts) {
    const dt = Calc.parseDateKey(dateStr);
    const dow = opts?.shortDay ? Data.DAY_SHORT[dt.getDay()] : Data.DAY_NAMES[dt.getDay()];
    const mon = opts?.shortMonth ? Data.MONTH_SHORT[dt.getMonth()] : Data.MONTH_NAMES[dt.getMonth()];
    return `${dow}, ${dt.getDate()} ${mon}`;
  }

  function isOutsideSemester(dateStr) {
    return dateStr < state.settings.semesterStart || dateStr > state.settings.semesterEnd;
  }

  function makeId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function getActiveSubjectCodes() {
    const core = Data.getCoreSubjectCodes();
    const list = [...core];
    if (!list.includes(state.settings.elective)) {
      list.push(state.settings.elective);
    }
    // Also retain any subject that has recorded classes in past snapshots (e.g. after switching elective)
    Object.values(state.days || {}).forEach((day) => {
      if (!day || day.isHoliday || !Array.isArray(day.classes)) return;
      day.classes.forEach((cls) => {
        if (cls.subject && cls.status && !list.includes(cls.subject)) {
          list.push(cls.subject);
        }
      });
    });
    return list;
  }

  function getCurrentStats() {
    return Calc.computeStats(state.days, state.settings, getActiveSubjectCodes());
  }

  /**
   * Returns day data for display without mutating state.days.
   * If recorded in state.days, returns the frozen snapshot.
   */
  function getDayView(dateStr) {
    if (state.days[dateStr]) {
      return {
        isSnapshot: true,
        isHoliday: Boolean(state.days[dateStr].isHoliday),
        holidayName: state.days[dateStr].holidayName || '',
        classes: (state.days[dateStr].classes || []).slice().sort((a, b) => Calc.compareTimes(a.startTime, b.startTime)),
      };
    }
    const dt = Calc.parseDateKey(dateStr);
    const classes = Calc.buildDayClassesFromTimetable(
      state.timetable,
      dt.getDay(),
      state.settings.batch,
      state.settings.elective
    );
    return {
      isSnapshot: false,
      isHoliday: false,
      holidayName: '',
      classes,
    };
  }

  /**
   * Freezes the current resolved timetable for dateStr into state.days[dateStr]
   * if not already snapshotted. Guaranteeing future timetable edits never affect it.
   */
  function ensureDaySnapshot(dateStr) {
    if (!state.days[dateStr]) {
      const dt = Calc.parseDateKey(dateStr);
      state.days[dateStr] = {
        isHoliday: false,
        holidayName: '',
        classes: Calc.buildDayClassesFromTimetable(
          state.timetable,
          dt.getDay(),
          state.settings.batch,
          state.settings.elective
        ),
      };
    }
    return state.days[dateStr];
  }

  function showToast(msg, tone) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast${tone ? ' ' + tone : ''}`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 2400);
  }

  function vibrateLight() {
    if (navigator.vibrate) {
      try { navigator.vibrate(10); } catch (_) {}
    }
  }

  // ==================== MODAL SHEET ====================
  function openModal(title, bodyHtml, onMount, onClose) {
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');

    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    modalOnClose = typeof onClose === 'function' ? onClose : null;

    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    if (typeof onMount === 'function') {
      onMount(bodyEl);
    }
  }

  function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (modalOnClose) {
      const fn = modalOnClose;
      modalOnClose = null;
      fn();
    }
  }

  function confirmDialog({ title, message, confirmText = 'Confirm', confirmClass = 'btn-danger', onConfirm }) {
    openModal(
      title,
      `
        <p style="margin:0;color:var(--text-2);font-size:14.5px;line-height:1.5;">${escapeHtml(message)}</p>
        <div class="sheet-actions" style="margin-top:8px;">
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="button" class="btn ${confirmClass}" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>
      `,
      (body) => {
        body.querySelector('[data-action="cancel"]').addEventListener('click', closeModal);
        body.querySelector('[data-action="confirm"]').addEventListener('click', () => {
          closeModal();
          onConfirm();
        });
      }
    );
  }

  // ==================== MUTATIONS ====================
  function setClassStatus(dateStr, classId, nextStatus) {
    const day = ensureDaySnapshot(dateStr);
    if (day.isHoliday) {
      showToast('Remove holiday first to mark classes', 'red');
      return;
    }
    const cls = day.classes.find((c) => c.id === classId);
    if (!cls) return;

    // Tapping active status clears it back to unmarked
    cls.status = cls.status === nextStatus ? null : nextStatus;
    saveState();
    vibrateLight();
    renderCurrentAndHeader();
  }

  function markAllAttended(dateStr) {
    const day = ensureDaySnapshot(dateStr);
    if (day.isHoliday) {
      showToast('This date is marked as a holiday', 'red');
      return;
    }
    if (!day.classes.length) {
      showToast('No classes scheduled on this date');
      return;
    }

    let changed = 0;
    day.classes.forEach((cls) => {
      if (cls.status !== 'attended' && cls.status !== 'cancelled') {
        cls.status = 'attended';
        changed += 1;
      }
    });

    if (changed === 0) {
      // If all were already attended or cancelled, keep clean feedback
      showToast('All active classes are already attended', 'green');
    } else {
      saveState();
      vibrateLight();
      showToast(`Marked ${changed} ${changed === 1 ? 'class' : 'classes'} attended`, 'green');
      renderCurrentAndHeader();
    }
  }

  function openHolidayModal(dateStr) {
    const existing = state.days[dateStr];
    const isHoliday = Boolean(existing && existing.isHoliday);

    openModal(
      isHoliday ? 'Edit Holiday' : 'Mark as Holiday',
      `
        <p style="margin:0;color:var(--text-2);font-size:13.5px;">
          ${escapeHtml(formatDateDisplay(dateStr))} · Holiday classes are excluded from attendance totals.
        </p>
        <div class="field">
          <label for="holiday-name-input">Reason / Label (optional)</label>
          <input id="holiday-name-input" type="text" maxlength="50" placeholder="e.g., Republic Day, College Fest, Exam" value="${escapeHtml(existing?.holidayName || '')}" />
        </div>
        <div class="sheet-actions">
          ${isHoliday ? '<button type="button" class="btn btn-secondary" data-action="remove">Remove Holiday</button>' : '<button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>'}
          <button type="button" class="btn btn-indigo" data-action="save">${isHoliday ? 'Save Label' : 'Mark Holiday'}</button>
        </div>
      `,
      (body) => {
        const input = body.querySelector('#holiday-name-input');
        const cancelBtn = body.querySelector('[data-action="cancel"]');
        const removeBtn = body.querySelector('[data-action="remove"]');
        const saveBtn = body.querySelector('[data-action="save"]');

        if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
        if (removeBtn) {
          removeBtn.addEventListener('click', () => {
            const day = ensureDaySnapshot(dateStr);
            day.isHoliday = false;
            day.holidayName = '';
            // Restore classes from timetable if empty
            if (!day.classes || day.classes.length === 0) {
              const dt = Calc.parseDateKey(dateStr);
              day.classes = Calc.buildDayClassesFromTimetable(
                state.timetable,
                dt.getDay(),
                state.settings.batch,
                state.settings.elective
              );
            }
            saveState();
            closeModal();
            showToast('Holiday removed');
            renderCurrentAndHeader();
          });
        }

        saveBtn.addEventListener('click', () => {
          const day = ensureDaySnapshot(dateStr);
          day.isHoliday = true;
          day.holidayName = input.value.trim();
          saveState();
          closeModal();
          showToast(day.holidayName ? `Holiday: ${day.holidayName}` : 'Marked as holiday');
          renderCurrentAndHeader();
        });
      }
    );
  }

  function buildSubjectOptionsHtml(selectedCode, includeElectivePlaceholder) {
    const opts = [];
    if (includeElectivePlaceholder) {
      opts.push(`<option value="ELECTIVE" ${selectedCode === 'ELECTIVE' ? 'selected' : ''}>Elective (uses selected)</option>`);
    }
    Data.getAllSubjectCodes().forEach((code) => {
      const info = Data.SUBJECTS[code];
      opts.push(`<option value="${escapeHtml(code)}" ${selectedCode === code ? 'selected' : ''}>${escapeHtml(code)} — ${escapeHtml(info.name)}</option>`);
    });
    return opts.join('');
  }

  function openExtraClassModal(dateStr) {
    openModal(
      'Add Extra Class',
      `
        <p style="margin:0;color:var(--text-2);font-size:13px;">${escapeHtml(formatDateDisplay(dateStr))}</p>
        <div class="field">
          <label for="extra-subject">Subject</label>
          <select id="extra-subject">${buildSubjectOptionsHtml(state.settings.elective, false)}</select>
        </div>
        <div class="date-pair">
          <div class="field">
            <label for="extra-type">Type</label>
            <select id="extra-type">
              <option value="theory">Theory (1 hr)</option>
              <option value="lab">Lab (2 hrs)</option>
              <option value="tutorial">Tutorial (1 hr)</option>
            </select>
          </div>
          <div class="field">
            <label for="extra-room">Room (optional)</label>
            <input id="extra-room" type="text" placeholder="B-63" value="B-63" maxlength="20" />
          </div>
        </div>
        <div class="date-pair">
          <div class="field">
            <label for="extra-start">Start Time</label>
            <input id="extra-start" type="time" value="16:15" required />
          </div>
          <div class="field">
            <label for="extra-end">End Time</label>
            <input id="extra-end" type="time" value="17:15" required />
          </div>
        </div>
        <div class="field">
          <label for="extra-status">Initial Status</label>
          <select id="extra-status">
            <option value="">Unmarked</option>
            <option value="attended" selected>Attended</option>
            <option value="missed">Missed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div class="sheet-actions">
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="button" class="btn btn-primary" data-action="save">Add Class</button>
        </div>
      `,
      (body) => {
        const typeEl = body.querySelector('#extra-type');
        const startEl = body.querySelector('#extra-start');
        const endEl = body.querySelector('#extra-end');

        // Auto-adjust end time when switching between 1h and 2h lab
        typeEl.addEventListener('change', () => {
          const [h, m] = (startEl.value || '16:15').split(':').map(Number);
          const add = typeEl.value === 'lab' ? 2 : 1;
          const endH = Math.min(23, h + add);
          endEl.value = `${String(endH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        });

        body.querySelector('[data-action="cancel"]').addEventListener('click', closeModal);
        body.querySelector('[data-action="save"]').addEventListener('click', () => {
          const subject = body.querySelector('#extra-subject').value;
          const type = typeEl.value;
          const room = body.querySelector('#extra-room').value.trim();
          const startTime = startEl.value || '16:15';
          const endTime = endEl.value || '17:15';
          const status = body.querySelector('#extra-status').value || null;

          if (endTime <= startTime) {
            showToast('End time must be after start time', 'red');
            return;
          }

          const day = ensureDaySnapshot(dateStr);
          if (day.isHoliday) {
            day.isHoliday = false;
            day.holidayName = '';
          }

          day.classes.push({
            id: makeId('extra'),
            sourceSlotId: null,
            subject,
            type,
            startTime,
            endTime,
            durationHours: type === 'lab' ? 2 : 1,
            room,
            status,
            isExtra: true,
            substitutedFrom: null,
          });
          day.classes.sort((a, b) => Calc.compareTimes(a.startTime, b.startTime));

          saveState();
          closeModal();
          showToast(`Added extra ${subject} class`, 'green');
          renderCurrentAndHeader();
        });
      }
    );
  }

  function openSubstituteModal(dateStr, classId) {
    const view = getDayView(dateStr);
    const target = view.classes.find((c) => c.id === classId);
    if (!target) return;

    const hasSub = Boolean(target.substitutedFrom);

    openModal(
      'Substitute Class',
      `
        <p style="margin:0;color:var(--text-2);font-size:13px;">
          ${escapeHtml(formatTimeRange(target.startTime, target.endTime))} · Replacing <strong>${escapeHtml(target.substitutedFrom || target.subject)}</strong>
        </p>
        <div class="field">
          <label for="sub-subject">Replacement Subject</label>
          <select id="sub-subject">${buildSubjectOptionsHtml(target.subject, false)}</select>
        </div>
        <div class="date-pair">
          <div class="field">
            <label for="sub-type">Type</label>
            <select id="sub-type">
              <option value="theory" ${target.type === 'theory' ? 'selected' : ''}>Theory</option>
              <option value="lab" ${target.type === 'lab' ? 'selected' : ''}>Lab</option>
              <option value="tutorial" ${target.type === 'tutorial' ? 'selected' : ''}>Tutorial</option>
            </select>
          </div>
          <div class="field">
            <label for="sub-room">Room</label>
            <input id="sub-room" type="text" value="${escapeHtml(target.room || '')}" placeholder="B-63" maxlength="20" />
          </div>
        </div>
        <div class="sheet-actions">
          ${hasSub ? '<button type="button" class="btn btn-secondary" data-action="revert">Revert</button>' : '<button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>'}
          <button type="button" class="btn btn-primary" data-action="save">Save</button>
        </div>
      `,
      (body) => {
        const cancelBtn = body.querySelector('[data-action="cancel"]');
        const revertBtn = body.querySelector('[data-action="revert"]');

        if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
        if (revertBtn) {
          revertBtn.addEventListener('click', () => {
            const day = ensureDaySnapshot(dateStr);
            const cls = day.classes.find((c) => c.id === classId);
            if (cls && cls.substitutedFrom) {
              cls.subject = cls.substitutedFrom;
              cls.substitutedFrom = null;
              if (cls.originalType) cls.type = cls.originalType;
              if (cls.originalRoom !== undefined) cls.room = cls.originalRoom;
              delete cls.originalType;
              delete cls.originalRoom;
              saveState();
              closeModal();
              showToast(`Reverted back to ${cls.subject}`);
              renderCurrentAndHeader();
            }
          });
        }

        body.querySelector('[data-action="save"]').addEventListener('click', () => {
          const newSubj = body.querySelector('#sub-subject').value;
          const newType = body.querySelector('#sub-type').value;
          const newRoom = body.querySelector('#sub-room').value.trim();

          const day = ensureDaySnapshot(dateStr);
          const cls = day.classes.find((c) => c.id === classId);
          if (!cls) return;

          if (!cls.substitutedFrom && newSubj !== cls.subject) {
            cls.substitutedFrom = cls.subject;
            cls.originalType = cls.type;
            cls.originalRoom = cls.room;
          }
          cls.subject = newSubj;
          cls.type = newType;
          cls.room = newRoom;
          if (newType === 'lab' && cls.durationHours < 2) {
            cls.durationHours = 2;
          } else if (newType !== 'lab' && !cls.isExtra && cls.originalType !== 'lab') {
            cls.durationHours = 1;
          }

          saveState();
          closeModal();
          showToast(`Substituted with ${newSubj}`, 'green');
          renderCurrentAndHeader();
        });
      }
    );
  }

  function deleteExtraClass(dateStr, classId) {
    confirmDialog({
      title: 'Remove Extra Class?',
      message: 'This extra class will be removed from this date and excluded from your stats.',
      confirmText: 'Remove',
      onConfirm: () => {
        const day = ensureDaySnapshot(dateStr);
        day.classes = day.classes.filter((c) => c.id !== classId);
        saveState();
        showToast('Extra class removed');
        renderCurrentAndHeader();
      },
    });
  }

  function syncDayWithTimetable(dateStr) {
    confirmDialog({
      title: 'Sync This Date?',
      message: 'This replaces the scheduled classes on this date with your current timetable. Extra classes are kept; unmarked or changed slots reset.',
      confirmText: 'Sync Date',
      confirmClass: 'btn-primary',
      onConfirm: () => {
        const existing = state.days[dateStr];
        const extras = existing ? (existing.classes || []).filter((c) => c.isExtra) : [];
        const dt = Calc.parseDateKey(dateStr);
        const fresh = Calc.buildDayClassesFromTimetable(
          state.timetable,
          dt.getDay(),
          state.settings.batch,
          state.settings.elective
        );
        state.days[dateStr] = {
          isHoliday: false,
          holidayName: '',
          classes: [...fresh, ...extras].sort((a, b) => Calc.compareTimes(a.startTime, b.startTime)),
        };
        saveState();
        showToast('Date synced with current timetable');
        renderCurrentAndHeader();
      },
    });
  }

  // ==================== SHARED DAY CLASS RENDERER ====================
  function renderDayClassesHtml(dateStr, stats) {
    const view = getDayView(dateStr);
    const outSem = isOutsideSemester(dateStr);
    const diverged =
      view.isSnapshot &&
      !view.isHoliday &&
      Calc.isDaySnapshotDiverged(
        dateStr,
        state.days[dateStr],
        state.timetable,
        state.settings.batch,
        state.settings.elective
      );

    let html = '';

    if (outSem) {
      html += `
        <div class="status-banner amber">
          <span>Outside semester dates (${escapeHtml(state.settings.semesterStart)} to ${escapeHtml(state.settings.semesterEnd)})</span>
        </div>
      `;
    }

    if (diverged) {
      html += `
        <div class="status-banner">
          <span>Timetable snapshot preserved for this date.</span>
          <button type="button" class="btn btn-sm btn-secondary" data-action="sync-day" data-date="${dateStr}">Sync</button>
        </div>
      `;
    }

    if (view.isHoliday) {
      html += `
        <div class="empty-state">
          <div class="empty-icon indigo">${ICONS.calendarOff}</div>
          <h3>${view.holidayName ? escapeHtml(view.holidayName) : 'Holiday'}</h3>
          <p>Marked as a holiday · not counted in attendance.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-secondary" data-action="holiday" data-date="${dateStr}">Edit / Remove Holiday</button>
          </div>
        </div>
      `;
      return html;
    }

    const totalClasses = view.classes.length;
    const markedCount = view.classes.filter((c) => Boolean(c.status)).length;

    html += `
      <div class="action-strip">
        <button type="button" class="btn btn-primary btn-mark-all" data-action="mark-all" data-date="${dateStr}" ${totalClasses === 0 ? 'disabled' : ''}>
          ${ICONS.check}
          <span>Mark all attended${totalClasses ? ` (${markedCount}/${totalClasses})` : ''}</span>
        </button>
        <button type="button" class="btn btn-secondary" data-action="extra" data-date="${dateStr}">
          ${ICONS.plus}
          <span>Extra</span>
        </button>
        <button type="button" class="btn btn-indigo" data-action="holiday" data-date="${dateStr}">
          Holiday
        </button>
      </div>
    `;

    if (totalClasses === 0) {
      html += `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.sun}</div>
          <h3>No regular classes</h3>
          <p>Enjoy your day off, or add a make-up / extra lecture if needed.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-secondary" data-action="extra" data-date="${dateStr}">Add Extra Class</button>
            ${ui.activeTab === 'today' ? '<button type="button" class="btn btn-ghost" data-action="go-calendar">Open Calendar</button>' : ''}
          </div>
        </div>
      `;
      return html;
    }

    html += '<div class="class-list">';
    let breakInserted = false;

    view.classes.forEach((cls) => {
      if (!breakInserted && cls.startTime >= '13:15' && view.classes.some((c) => c.endTime <= '12:30')) {
        html += '<div class="break-divider">Lunch Break · 12:30 – 1:15 PM</div>';
        breakInserted = true;
      }

      const weight = Calc.getClassWeight(cls, state.settings.labWeight);
      const typeLabel =
        cls.type === 'lab'
          ? `Lab · ${weight} lec`
          : cls.type === 'tutorial'
            ? 'Tutorial'
            : 'Theory';
      const typeTagClass =
        cls.type === 'lab' ? 'tag-lab' : cls.type === 'tutorial' ? 'tag-tutorial' : 'tag-theory';

      const subjStat = stats.subjects[cls.subject]?.combined;
      const pctStr = subjStat ? Calc.formatPercent(subjStat.percent) : '—';
      const pctTone = !subjStat || subjStat.meetsTarget === null ? '' : subjStat.meetsTarget ? 'green' : 'red';

      const cardStateClass =
        cls.status === 'attended'
          ? 'is-attended'
          : cls.status === 'missed'
            ? 'is-missed'
            : cls.status === 'cancelled'
              ? 'is-cancelled'
              : '';

      html += `
        <article class="class-card ${cardStateClass}" data-class-id="${escapeHtml(cls.id)}">
          <div class="class-top">
            <div style="min-width:0;flex:1;">
              <div class="class-time-row">
                <span class="class-time">${escapeHtml(formatTimeRange(cls.startTime, cls.endTime))}</span>
                <span class="tag ${typeTagClass}">${typeLabel}</span>
                ${cls.room ? `<span class="tag tag-room">${escapeHtml(cls.room)}</span>` : ''}
                ${cls.isExtra ? '<span class="tag tag-extra">Extra</span>' : ''}
                ${cls.substitutedFrom ? `<span class="tag tag-sub">Sub for ${escapeHtml(cls.substitutedFrom)}</span>` : ''}
              </div>
              <h3 class="class-subject">${escapeHtml(cls.subject)}</h3>
              <p class="class-fullname">${escapeHtml(Data.getSubjectName(cls.subject))}</p>
            </div>
            <div class="class-actions-top">
              <span class="class-pct-mini ${pctTone}" title="Overall subject attendance">${pctStr}</span>
              <div class="class-mini-btns">
                ${cls.isExtra
                  ? `<button type="button" class="mini-action-btn" data-action="delete-extra" data-date="${dateStr}" data-class-id="${escapeHtml(cls.id)}" aria-label="Delete extra class">${ICONS.trash}</button>`
                  : `<button type="button" class="mini-action-btn" data-action="substitute" data-date="${dateStr}" data-class-id="${escapeHtml(cls.id)}" aria-label="Substitute class">${ICONS.swap}</button>`
                }
              </div>
            </div>
          </div>
          <div class="att-btn-group">
            <button type="button" class="att-btn ${cls.status === 'attended' ? 'active-attended' : ''}" data-action="status" data-status="attended" data-date="${dateStr}" data-class-id="${escapeHtml(cls.id)}" aria-pressed="${cls.status === 'attended'}">
              ${ICONS.check}
              <span>Attended</span>
            </button>
            <button type="button" class="att-btn ${cls.status === 'missed' ? 'active-missed' : ''}" data-action="status" data-status="missed" data-date="${dateStr}" data-class-id="${escapeHtml(cls.id)}" aria-pressed="${cls.status === 'missed'}">
              ${ICONS.x}
              <span>Missed</span>
            </button>
            <button type="button" class="att-btn ${cls.status === 'cancelled' ? 'active-cancelled' : ''}" data-action="status" data-status="cancelled" data-date="${dateStr}" data-class-id="${escapeHtml(cls.id)}" aria-pressed="${cls.status === 'cancelled'}">
              ${ICONS.ban}
              <span>Cancelled</span>
            </button>
          </div>
        </article>
      `;
    });

    html += '</div>';
    return html;
  }

  function bindDayActions(container) {
    container.querySelectorAll('[data-action="status"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setClassStatus(btn.dataset.date, btn.dataset.classId, btn.dataset.status);
      });
    });
    container.querySelectorAll('[data-action="mark-all"]').forEach((btn) => {
      btn.addEventListener('click', () => markAllAttended(btn.dataset.date));
    });
    container.querySelectorAll('[data-action="extra"]').forEach((btn) => {
      btn.addEventListener('click', () => openExtraClassModal(btn.dataset.date));
    });
    container.querySelectorAll('[data-action="holiday"]').forEach((btn) => {
      btn.addEventListener('click', () => openHolidayModal(btn.dataset.date));
    });
    container.querySelectorAll('[data-action="substitute"]').forEach((btn) => {
      btn.addEventListener('click', () => openSubstituteModal(btn.dataset.date, btn.dataset.classId));
    });
    container.querySelectorAll('[data-action="delete-extra"]').forEach((btn) => {
      btn.addEventListener('click', () => deleteExtraClass(btn.dataset.date, btn.dataset.classId));
    });
    container.querySelectorAll('[data-action="sync-day"]').forEach((btn) => {
      btn.addEventListener('click', () => syncDayWithTimetable(btn.dataset.date));
    });
    const goCalBtn = container.querySelector('[data-action="go-calendar"]');
    if (goCalBtn) {
      goCalBtn.addEventListener('click', () => switchTab('calendar'));
    }
  }

  // ==================== HEADER ====================
  function renderHeader(stats) {
    const titleEl = document.getElementById('header-title');
    const subEl = document.getElementById('header-subtitle');
    const rightEl = document.getElementById('header-right');

    const titles = {
      today: 'Today',
      calendar: 'Calendar',
      dashboard: 'Dashboard',
      settings: 'Settings',
    };

    titleEl.textContent = titles[ui.activeTab] || 'Attendance';
    subEl.textContent = `SE-B · Batch ${state.settings.batch} · ${state.settings.elective}`;

    const overall = stats.overall;
    const tone = overall.meetsTarget === null ? '' : overall.meetsTarget ? 'green' : 'red';
    rightEl.innerHTML = `<span class="badge-pill ${tone}">${Calc.formatPercent(overall.percent)}</span>`;
  }

  // ==================== TAB 1: TODAY ====================
  function renderToday(stats) {
    const el = document.getElementById('view-today');
    const isRealToday = ui.todayDate === todayKey;
    const dt = Calc.parseDateKey(ui.todayDate);

    el.innerHTML = `
      <div class="date-nav-bar">
        <button type="button" class="icon-btn" data-action="prev-day" aria-label="Previous day">${ICONS.chevronLeft}</button>
        <div class="date-nav-center">
          <div class="date-nav-title">${escapeHtml(formatDateDisplay(ui.todayDate))}</div>
          <div class="date-nav-sub">
            <span>${dt.getFullYear()}</span>
            ${isRealToday ? '<span style="color:var(--green-text);font-weight:600;">Today</span>' : '<button type="button" class="today-jump" data-action="jump-today">Back to Today</button>'}
          </div>
        </div>
        <button type="button" class="icon-btn" data-action="next-day" aria-label="Next day">${ICONS.chevronRight}</button>
      </div>
      ${renderDayClassesHtml(ui.todayDate, stats)}
    `;

    el.querySelector('[data-action="prev-day"]').addEventListener('click', () => {
      ui.todayDate = Calc.addDays(ui.todayDate, -1);
      renderToday(stats);
    });
    el.querySelector('[data-action="next-day"]').addEventListener('click', () => {
      ui.todayDate = Calc.addDays(ui.todayDate, 1);
      renderToday(stats);
    });
    const jump = el.querySelector('[data-action="jump-today"]');
    if (jump) {
      jump.addEventListener('click', () => {
        ui.todayDate = todayKey;
        renderToday(stats);
      });
    }

    bindDayActions(el);
  }

  // ==================== TAB 2: CALENDAR ====================
  function renderCalendar(stats) {
    const el = document.getElementById('view-calendar');
    const year = ui.calYear;
    const month = ui.calMonth;

    // Build Monday-first grid (6 rows max, 35 or 42 cells)
    const firstOfMonth = new Date(year, month, 1, 12);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Mon=0 ... Sun=6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    let gridHtml = '';
    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(year, month, 1 - startOffset + i, 12);
      const cellKey = Calc.toDateKey(cellDate);
      const inCurrentMonth = cellDate.getMonth() === month;
      const outSem = isOutsideSemester(cellKey);
      const summary = Calc.getDaySummary(cellKey, state);

      const classes = ['cal-day'];
      if (!inCurrentMonth) classes.push('other-month');
      if (outSem) classes.push('outside-sem');
      if (cellKey === todayKey) classes.push('is-today');
      if (cellKey === ui.calSelectedDate) classes.push('is-selected');
      if (summary.kind === 'holiday') classes.push('is-holiday');

      gridHtml += `
        <button type="button" class="${classes.join(' ')}" data-cal-date="${cellKey}" aria-label="${escapeHtml(formatDateDisplay(cellKey))}">
          <span>${cellDate.getDate()}</span>
          <span class="cal-dot ${summary.kind !== 'none' ? summary.kind : ''}"></span>
        </button>
      `;
    }

    el.innerHTML = `
      <div class="cal-card">
        <div class="cal-header">
          <div class="cal-month-title">${Data.MONTH_NAMES[month]} ${year}</div>
          <div class="cal-nav-group">
            <button type="button" class="btn btn-sm btn-secondary" data-action="cal-today">Today</button>
            <button type="button" class="icon-btn" data-action="cal-prev" aria-label="Previous month">${ICONS.chevronLeft}</button>
            <button type="button" class="icon-btn" data-action="cal-next" aria-label="Next month">${ICONS.chevronRight}</button>
          </div>
        </div>
        <div class="cal-weekdays">
          <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
        </div>
        <div class="cal-grid">${gridHtml}</div>
        <div class="cal-legend">
          <span class="legend-item"><span class="legend-dot" style="background:var(--green)"></span>Attended</span>
          <span class="legend-item"><span class="legend-dot" style="background:var(--red)"></span>Missed</span>
          <span class="legend-item"><span class="legend-dot" style="background:var(--amber)"></span>Mixed</span>
          <span class="legend-item"><span class="legend-dot" style="background:var(--indigo)"></span>Holiday</span>
          <span class="legend-item"><span class="legend-dot" style="background:#64748B"></span>Cancelled</span>
        </div>
      </div>

      <div id="cal-day-panel">
        <div class="cal-detail-header">
          <h2>${escapeHtml(formatDateDisplay(ui.calSelectedDate))}</h2>
          <span class="badge-pill">${ui.calSelectedDate === todayKey ? 'Today' : ui.calSelectedDate.slice(0, 4)}</span>
        </div>
        ${renderDayClassesHtml(ui.calSelectedDate, stats)}
      </div>
    `;

    el.querySelector('[data-action="cal-prev"]').addEventListener('click', () => {
      ui.calMonth -= 1;
      if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear -= 1; }
      renderCalendar(stats);
    });
    el.querySelector('[data-action="cal-next"]').addEventListener('click', () => {
      ui.calMonth += 1;
      if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear += 1; }
      renderCalendar(stats);
    });
    el.querySelector('[data-action="cal-today"]').addEventListener('click', () => {
      const now = new Date();
      ui.calYear = now.getFullYear();
      ui.calMonth = now.getMonth();
      ui.calSelectedDate = todayKey;
      renderCalendar(stats);
    });
    el.querySelectorAll('[data-cal-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.calDate;
        const dt = Calc.parseDateKey(picked);
        ui.calSelectedDate = picked;
        ui.calYear = dt.getFullYear();
        ui.calMonth = dt.getMonth();
        renderCalendar(stats);
      });
    });

    bindDayActions(el);
  }

  // ==================== TAB 3: DASHBOARD ====================
  function metricToneClass(metric) {
    if (!metric || metric.meetsTarget === null) return 'empty';
    return metric.meetsTarget ? 'green' : 'red';
  }

  function metricHintClass(metric) {
    if (!metric || metric.state === 'empty') return 'empty';
    if (metric.state === 'safe') return 'green';
    if (metric.state === 'tight') return 'amber';
    return 'red';
  }

  function renderTypeStatBox(label, metric) {
    const tone = metricToneClass(metric);
    return `
      <div class="type-stat-box">
        <div class="type-stat-label">${label}</div>
        <div class="type-stat-pct ${tone}">${Calc.formatPercent(metric.percent)}</div>
        <div class="type-stat-sub">${metric.attended}/${metric.total}${metric.cancelled ? ` · ${metric.cancelled} cxl` : ''}</div>
      </div>
    `;
  }

  function renderDashboard(stats) {
    const el = document.getElementById('view-dashboard');
    const overall = stats.overall;
    const tone = metricToneClass(overall);
    const hintTone = metricHintClass(overall);

    // SVG circle ring math
    const r = 46;
    const circ = 2 * Math.PI * r;
    const pctVal = overall.percent === null ? 0 : Math.min(100, Math.max(0, overall.percent));
    const offset = circ * (1 - pctVal / 100);

    // Collect & filter subjects
    let subjects = Object.values(stats.subjects);
    if (ui.dashFilter === 'risk') {
      subjects = subjects.filter((s) => s.combined.meetsTarget === false);
    } else if (ui.dashFilter === 'safe') {
      subjects = subjects.filter((s) => s.combined.meetsTarget === true);
    }

    subjects.sort((a, b) => {
      if (ui.dashSort === 'name') {
        return a.code.localeCompare(b.code);
      }
      const ap = a.combined.percent;
      const bp = b.combined.percent;
      if (ap === null && bp === null) return a.code.localeCompare(b.code);
      if (ap === null) return 1;
      if (bp === null) return -1;
      return ui.dashSort === 'pct-asc' ? ap - bp : bp - ap;
    });

    // Determine which component types appear in current timetable or history for each subject
    const timetableTypesBySubject = getTimetableTypesBySubject();

    let subjectsHtml = '';
    if (subjects.length === 0) {
      subjectsHtml = `
        <div class="empty-state">
          <h3>No subjects in this filter</h3>
          <p>${ui.dashFilter === 'risk' ? 'Great news — no subjects are below your target!' : 'Try switching to All subjects.'}</p>
          <button type="button" class="btn btn-secondary btn-sm" data-action="clear-filter">Show All Subjects</button>
        </div>
      `;
    } else {
      subjectsHtml = '<div class="subject-list">';
      subjects.forEach((subj) => {
        const c = subj.combined;
        const sTone = metricToneClass(c);
        const hTone = metricHintClass(c);
        const cardClass = c.meetsTarget === null ? '' : c.meetsTarget ? 'is-safe' : 'is-danger';
        const barW = c.percent === null ? 0 : Math.min(100, Math.max(0, c.percent));
        const isExpanded = ui.expandedSubjects.has(subj.code);

        const types = new Set(timetableTypesBySubject[subj.code] || []);
        ['theory', 'lab', 'tutorial'].forEach((t) => {
          if (subj[t].total > 0 || subj[t].cancelled > 0) types.add(t);
        });
        if (types.size === 0) types.add('theory');

        const orderedTypes = ['theory', 'lab', 'tutorial'].filter((t) => types.has(t));
        const breakdownHtml = orderedTypes
          .map((t) => {
            const m = subj[t];
            const tTone = metricToneClass(m);
            const thTone = metricHintClass(m);
            const label = t === 'theory' ? 'Theory' : t === 'lab' ? 'Lab' : 'Tutorial';
            return `
              <div class="breakdown-box">
                <div class="bd-top">
                  <span class="bd-type">${label}</span>
                  <span class="bd-pct ${tTone}">${Calc.formatPercent(m.percent)}</span>
                </div>
                <div class="bd-frac">${m.attended}/${m.total} lecture${m.total === 1 ? '' : 's'}${m.cancelled ? ` · ${m.cancelled} cxl` : ''}</div>
                ${m.total > 0 ? `<div class="bd-hint ${thTone}">${escapeHtml(m.message)}</div>` : ''}
              </div>
            `;
          })
          .join('');

        let historyHtml = '';
        if (isExpanded) {
          if (subj.sessions.length === 0) {
            historyHtml = '<div class="session-history"><p style="margin:0;color:var(--text-3);font-size:12.5px;">No classes marked yet.</p></div>';
          } else {
            const rows = subj.sessions
              .slice(0, 10)
              .map((sess) => {
                const badgeCls =
                  sess.status === 'attended' ? 'green' : sess.status === 'missed' ? 'red' : '';
                const label =
                  sess.type === 'lab' ? `Lab (${sess.weight})` : sess.type === 'tutorial' ? 'Tut' : 'Th';
                return `
                  <div class="session-row">
                    <span>${escapeHtml(formatDateDisplay(sess.date, { shortDay: true, shortMonth: true }))} · <span style="color:var(--text-3)">${label}</span></span>
                    <span class="badge-pill ${badgeCls}" style="padding:2px 8px;font-size:11px;text-transform:capitalize;">${sess.status}</span>
                  </div>
                `;
              })
              .join('');
            historyHtml = `<div class="session-history"><h4>Recent (${subj.sessions.length} total)</h4>${rows}</div>`;
          }
        }

        subjectsHtml += `
          <article class="subject-card ${cardClass}">
            <button type="button" class="subject-head" data-action="toggle-subj" data-subj="${escapeHtml(subj.code)}">
              <div style="min-width:0;">
                <div class="subject-code-row">
                  <span class="subject-code">${escapeHtml(subj.code)}</span>
                  ${Data.SUBJECTS[subj.code]?.isElective ? '<span class="tag tag-extra">Elective</span>' : ''}
                </div>
                <div class="subject-name">${escapeHtml(Data.getSubjectName(subj.code))}</div>
              </div>
              <div class="subject-pct-col">
                <div class="subject-pct ${sTone}">${Calc.formatPercent(c.percent)}</div>
                <div class="subject-frac">${c.attended}/${c.total}</div>
              </div>
            </button>

            <div class="bar-wrap">
              <div class="bar-fill ${sTone}" style="width:${barW}%;"></div>
              <div class="bar-target-tick" style="left:${state.settings.targetPercent}%;" title="Target ${state.settings.targetPercent}%"></div>
            </div>

            <div class="subject-hint-row">
              <span class="subject-hint ${hTone}">${escapeHtml(c.message)}</span>
              <span class="expand-label">${isExpanded ? 'Hide log' : 'History'}</span>
            </div>

            <div class="breakdown-grid">${breakdownHtml}</div>
            ${historyHtml}
          </article>
        `;
      });
      subjectsHtml += '</div>';
    }

    el.innerHTML = `
      <div class="hero-card">
        <div class="hero-top">
          <div class="ring-wrap">
            <svg class="ring-svg" viewBox="0 0 108 108" aria-hidden="true">
              <circle class="ring-track" cx="54" cy="54" r="${r}" />
              <circle class="ring-progress ${tone}" cx="54" cy="54" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
            </svg>
            <div class="ring-center">
              <span class="ring-pct ${tone}">${Calc.formatPercent(overall.percent)}</span>
              <span class="ring-label">Overall</span>
            </div>
          </div>
          <div class="hero-info">
            <p class="hero-title">Target: ${state.settings.targetPercent}%</p>
            <p class="hero-message ${hintTone}">${escapeHtml(overall.message)}</p>
            <div class="hero-counts">
              <span><strong>${overall.attended}</strong> attended</span>
              <span><strong>${overall.missed}</strong> missed</span>
              <span><strong>${overall.cancelled}</strong> cancelled</span>
              ${stats.holidayCount ? `<span><strong>${stats.holidayCount}</strong> holiday${stats.holidayCount === 1 ? '' : 's'}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="type-summary-grid">
          ${renderTypeStatBox('Theory', stats.byType.theory)}
          ${renderTypeStatBox('Lab', stats.byType.lab)}
          ${renderTypeStatBox('Tutorial', stats.byType.tutorial)}
        </div>
      </div>

      <div class="filter-toolbar">
        <div class="filter-pills">
          <button type="button" class="filter-pill ${ui.dashFilter === 'all' ? 'active' : ''}" data-filter="all">All</button>
          <button type="button" class="filter-pill ${ui.dashFilter === 'risk' ? 'active' : ''}" data-filter="risk">Below ${state.settings.targetPercent}%</button>
          <button type="button" class="filter-pill ${ui.dashFilter === 'safe' ? 'active' : ''}" data-filter="safe">Safe</button>
        </div>
        <select class="sort-select" id="dash-sort" aria-label="Sort subjects">
          <option value="pct-asc" ${ui.dashSort === 'pct-asc' ? 'selected' : ''}>Lowest %</option>
          <option value="pct-desc" ${ui.dashSort === 'pct-desc' ? 'selected' : ''}>Highest %</option>
          <option value="name" ${ui.dashSort === 'name' ? 'selected' : ''}>Name A–Z</option>
        </select>
      </div>

      ${subjectsHtml}

      <p class="dash-footnote">
        2-hour lab counts as ${state.settings.labWeight} lecture${state.settings.labWeight === 1 ? '' : 's'} · Cancelled, holidays &amp; unmarked ignored.
      </p>
    `;

    el.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.dashFilter = btn.dataset.filter;
        renderDashboard(stats);
      });
    });
    el.querySelector('#dash-sort').addEventListener('change', (e) => {
      ui.dashSort = e.target.value;
      renderDashboard(stats);
    });
    el.querySelectorAll('[data-action="toggle-subj"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.subj;
        if (ui.expandedSubjects.has(code)) ui.expandedSubjects.delete(code);
        else ui.expandedSubjects.add(code);
        renderDashboard(stats);
      });
    });
    const clearBtn = el.querySelector('[data-action="clear-filter"]');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        ui.dashFilter = 'all';
        renderDashboard(stats);
      });
    }
  }

  function getTimetableTypesBySubject() {
    const map = {};
    for (let d = 0; d <= 6; d += 1) {
      const classes = Calc.buildDayClassesFromTimetable(
        state.timetable,
        d,
        state.settings.batch,
        state.settings.elective
      );
      classes.forEach((cls) => {
        if (!map[cls.subject]) map[cls.subject] = new Set();
        map[cls.subject].add(cls.type || 'theory');
      });
    }
    return map;
  }

  // ==================== TAB 4: SETTINGS ====================
  function renderSettings(stats) {
    const el = document.getElementById('view-settings');
    const totalMarked = Object.values(state.days).reduce((acc, day) => {
      if (!day || day.isHoliday || !Array.isArray(day.classes)) return acc;
      return acc + day.classes.filter((c) => Boolean(c.status)).length;
    }, 0);
    const totalRecordedDays = Object.keys(state.days).length;
    const isOnline = navigator.onLine;

    el.innerHTML = `
      <div class="settings-group">
        <h2 class="settings-group-title">Student Profile &amp; Semester</h2>
        <div class="settings-card">
          <div class="settings-row">
            <div class="settings-inline-label">
              <span>Lab Batch</span>
              <span class="hint-text">Affects future unmarked days</span>
            </div>
            <div class="segmented segmented-4" id="set-batch-group">
              ${Data.BATCHES.map((b) => `<button type="button" class="seg-btn ${state.settings.batch === b ? 'active' : ''}" data-batch="${b}">${b}</button>`).join('')}
            </div>
          </div>

          <div class="settings-row">
            <div class="field">
              <label for="set-elective">Elective (Mon &amp; Fri 1:15 PM)</label>
              <select id="set-elective">
                ${Data.ELECTIVES.map((code) => `<option value="${code}" ${state.settings.elective === code ? 'selected' : ''}>${code} — ${escapeHtml(Data.getSubjectName(code))}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="settings-row">
            <div class="date-pair">
              <div class="field">
                <label for="set-start">Semester Start</label>
                <input id="set-start" type="date" value="${escapeHtml(state.settings.semesterStart)}" />
              </div>
              <div class="field">
                <label for="set-end">Semester End</label>
                <input id="set-end" type="date" value="${escapeHtml(state.settings.semesterEnd)}" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="settings-group">
        <h2 class="settings-group-title">Attendance Rules</h2>
        <div class="settings-card">
          <div class="settings-row">
            <div class="settings-inline-label">
              <label for="set-target-range">Target Attendance</label>
              <span class="target-readout" id="set-target-readout">${state.settings.targetPercent}%</span>
            </div>
            <input id="set-target-range" type="range" min="50" max="95" step="1" value="${Math.min(95, Math.max(50, state.settings.targetPercent))}" />
            <div class="preset-row" style="margin-top:8px;">
              ${[70, 75, 80, 85].map((p) => `<button type="button" class="chip-btn ${state.settings.targetPercent === p ? 'active' : ''}" data-target-preset="${p}">${p}%</button>`).join('')}
            </div>
          </div>

          <div class="settings-row">
            <div class="settings-inline-label">
              <span>2-Hour Lab Counts As</span>
            </div>
            <div class="segmented segmented-2" id="set-lab-weight">
              <button type="button" class="seg-btn ${state.settings.labWeight === 2 ? 'active' : ''}" data-weight="2">2 Lectures</button>
              <button type="button" class="seg-btn ${state.settings.labWeight === 1 ? 'active' : ''}" data-weight="1">1 Lecture</button>
            </div>
            <p class="s-desc" style="margin:8px 0 0;">Applies immediately to your dashboard percentages and can-miss count.</p>
          </div>
        </div>
      </div>

      <div class="settings-group">
        <h2 class="settings-group-title">Timetable</h2>
        <div class="settings-card">
          <button type="button" class="settings-row-btn" id="btn-open-tt-editor">
            <div>
              <div class="s-title">Edit Weekly Timetable</div>
              <div class="s-desc">Modify slots, rooms or batch labs · past records stay untouched</div>
            </div>
            <span class="s-chevron">${ICONS.chevronRight}</span>
          </button>
        </div>
      </div>

      <div class="settings-group">
        <h2 class="settings-group-title">Backup &amp; Device Data</h2>
        <div class="settings-card">
          <button type="button" class="settings-row-btn" id="btn-export-json">
            <div>
              <div class="s-title">Export JSON Backup</div>
              <div class="s-desc">${totalRecordedDays} saved days · ${totalMarked} marked classes</div>
            </div>
            <span class="s-chevron">${ICONS.download}</span>
          </button>
          <button type="button" class="settings-row-btn" id="btn-import-json">
            <div>
              <div class="s-title">Import JSON Backup</div>
              <div class="s-desc">Restore from a previously exported .json file</div>
            </div>
            <span class="s-chevron">${ICONS.upload}</span>
          </button>
          <div class="settings-row settings-row-flex">
            <div>
              <div class="s-title">Offline Status</div>
              <div class="s-desc">${isOnline ? 'Online · Cached for offline use' : 'Offline mode · Saving locally on device'}</div>
            </div>
            <span class="badge-pill ${isOnline ? 'green' : 'amber'}">${isOnline ? 'Online' : 'Offline'}</span>
          </div>
        </div>
      </div>

      <div class="settings-group">
        <h2 class="settings-group-title">Reset</h2>
        <div class="settings-card">
          <button type="button" class="settings-row-btn" id="btn-clear-records">
            <div>
              <div class="s-title danger">Clear Attendance Records</div>
              <div class="s-desc">Keeps your batch, elective, target &amp; timetable</div>
            </div>
          </button>
          <button type="button" class="settings-row-btn" id="btn-factory-reset">
            <div>
              <div class="s-title danger">Reset Entire App</div>
              <div class="s-desc">Wipes all data and returns to first-time setup</div>
            </div>
          </button>
        </div>
      </div>

      <p class="dash-footnote" style="line-height:1.6;">
        ${escapeHtml(Data.INSTITUTION.program)} · ${escapeHtml(Data.INSTITUTION.semester)}<br />
        ${escapeHtml(Data.INSTITUTION.name)}, ${escapeHtml(Data.INSTITUTION.university)}<br />
        ${escapeHtml(Data.INSTITUTION.academicYear)} · v${Data.APP_VERSION}
      </p>
    `;

    el.querySelectorAll('#set-batch-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.batch = btn.dataset.batch;
        saveState();
        showToast(`Batch set to ${state.settings.batch} (future unmarked days)`, 'green');
        renderCurrentAndHeader();
      });
    });

    el.querySelector('#set-elective').addEventListener('change', (e) => {
      state.settings.elective = e.target.value;
      saveState();
      showToast(`Elective set to ${state.settings.elective}`, 'green');
      renderCurrentAndHeader();
    });

    el.querySelector('#set-start').addEventListener('change', (e) => {
      if (!isValidDateKey(e.target.value)) return;
      if (e.target.value > state.settings.semesterEnd) {
        showToast('Start date cannot be after end date', 'red');
        e.target.value = state.settings.semesterStart;
        return;
      }
      state.settings.semesterStart = e.target.value;
      saveState();
      showToast('Semester start updated');
    });

    el.querySelector('#set-end').addEventListener('change', (e) => {
      if (!isValidDateKey(e.target.value)) return;
      if (e.target.value < state.settings.semesterStart) {
        showToast('End date cannot be before start date', 'red');
        e.target.value = state.settings.semesterEnd;
        return;
      }
      state.settings.semesterEnd = e.target.value;
      saveState();
      showToast('Semester end updated');
    });

    const targetRange = el.querySelector('#set-target-range');
    const targetReadout = el.querySelector('#set-target-readout');
    targetRange.addEventListener('input', () => {
      targetReadout.textContent = `${targetRange.value}%`;
    });
    targetRange.addEventListener('change', () => {
      state.settings.targetPercent = Number(targetRange.value);
      saveState();
      showToast(`Target set to ${state.settings.targetPercent}%`, 'green');
      renderCurrentAndHeader();
    });

    el.querySelectorAll('[data-target-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.targetPercent = Number(btn.dataset.targetPreset);
        saveState();
        showToast(`Target set to ${state.settings.targetPercent}%`, 'green');
        renderCurrentAndHeader();
      });
    });

    el.querySelectorAll('#set-lab-weight .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.labWeight = Number(btn.dataset.weight) === 1 ? 1 : 2;
        saveState();
        showToast(`2h lab now counts as ${state.settings.labWeight} lecture${state.settings.labWeight === 1 ? '' : 's'}`, 'green');
        renderCurrentAndHeader();
      });
    });

    el.querySelector('#btn-open-tt-editor').addEventListener('click', openTimetableEditor);
    el.querySelector('#btn-export-json').addEventListener('click', exportBackupJson);
    el.querySelector('#btn-import-json').addEventListener('click', () => {
      document.getElementById('import-file-input').click();
    });

    el.querySelector('#btn-clear-records').addEventListener('click', () => {
      confirmDialog({
        title: 'Clear All Attendance Records?',
        message: 'Every logged class, extra lecture, and holiday will be deleted. Your batch, elective, target, and timetable stay saved. Export a backup first if unsure.',
        confirmText: 'Clear Records',
        onConfirm: () => {
          state.days = {};
          saveState();
          showToast('Attendance records cleared');
          renderCurrentAndHeader();
        },
      });
    });

    el.querySelector('#btn-factory-reset').addEventListener('click', () => {
      confirmDialog({
        title: 'Reset Entire App?',
        message: 'This permanently deletes all saved attendance records, timetable edits, and settings on this device.',
        confirmText: 'Reset Everything',
        onConfirm: () => {
          localStorage.removeItem(Data.STORAGE_KEY);
          state = Data.createDefaultState();
          showOnboarding();
        },
      });
    });
  }

  // ==================== TIMETABLE EDITOR ====================
  function openTimetableEditor() {
    const day = ui.ttEditorDay;
    const slots = (state.timetable[day] || []).slice().sort((a, b) => Calc.compareTimes(a.startTime, b.startTime));

    const tabsHtml = [1, 2, 3, 4, 5]
      .map((d) => `<button type="button" class="tt-day-tab ${d === day ? 'active' : ''}" data-tt-day="${d}">${Data.DAY_SHORT[d]}</button>`)
      .join('');

    const slotsHtml = slots.length
      ? slots
          .map((slot) => {
            const title = slot.byBatch
              ? `Batch Lab (${Data.BATCHES.map((b) => `${b}:${slot.byBatch[b]?.subject || '—'}`).join(' · ')})`
              : slot.subject === 'ELECTIVE'
                ? `Elective (${state.settings.elective})`
                : `${slot.subject} ${slot.type === 'lab' ? 'Lab' : slot.type === 'tutorial' ? 'Tutorial' : ''}`.trim();
            const roomPart = slot.byBatch ? 'Room by batch' : slot.room ? slot.room : 'Room unset';
            return `
              <div class="tt-slot-card">
                <div style="min-width:0;flex:1;">
                  <div class="tt-slot-title">${escapeHtml(title)}</div>
                  <div class="tt-slot-meta">${escapeHtml(formatTimeRange(slot.startTime, slot.endTime))} · ${escapeHtml(slot.type)} · ${escapeHtml(roomPart)}</div>
                </div>
                <div class="tt-slot-actions">
                  <button type="button" class="mini-action-btn" data-tt-edit="${escapeHtml(slot.id)}" aria-label="Edit slot">${ICONS.edit}</button>
                  <button type="button" class="mini-action-btn" data-tt-del="${escapeHtml(slot.id)}" aria-label="Delete slot">${ICONS.trash}</button>
                </div>
              </div>
            `;
          })
          .join('')
      : '<p style="margin:8px 0;color:var(--text-3);text-align:center;font-size:13.5px;">No classes scheduled for this day.</p>';

    openModal(
      'Timetable Editor',
      `
        <div class="status-banner" style="margin-bottom:2px;">
          <span>Changes apply to future unmarked days only. Past records are never altered.</span>
        </div>
        <div class="tt-day-tabs">${tabsHtml}</div>
        <div style="display:flex;flex-direction:column;gap:8px;">${slotsHtml}</div>
        <div class="sheet-actions" style="margin-top:6px;">
          <button type="button" class="btn btn-secondary" data-tt-reset>Reset Default</button>
          <button type="button" class="btn btn-primary" data-tt-add>${ICONS.plus} Add Slot</button>
        </div>
      `,
      (body) => {
        body.querySelectorAll('[data-tt-day]').forEach((btn) => {
          btn.addEventListener('click', () => {
            ui.ttEditorDay = Number(btn.dataset.ttDay);
            openTimetableEditor();
          });
        });
        body.querySelectorAll('[data-tt-edit]').forEach((btn) => {
          btn.addEventListener('click', () => openTimetableSlotModal(day, btn.dataset.ttEdit));
        });
        body.querySelectorAll('[data-tt-del]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const slotId = btn.dataset.ttDel;
            state.timetable[day] = (state.timetable[day] || []).filter((s) => s.id !== slotId);
            saveState();
            showToast('Slot deleted from future timetable');
            openTimetableEditor();
          });
        });
        body.querySelector('[data-tt-add]').addEventListener('click', () => openTimetableSlotModal(day, null));
        body.querySelector('[data-tt-reset]').addEventListener('click', () => {
          confirmDialog({
            title: 'Reset Timetable?',
            message: 'Restores the default RGIT SE-B timetable. Past recorded days remain completely unchanged.',
            confirmText: 'Reset Timetable',
            onConfirm: () => {
              state.timetable = Data.createDefaultTimetable();
              saveState();
              showToast('Timetable reset to SE-B default', 'green');
              openTimetableEditor();
            },
          });
        });
      }
    );
  }

  function openTimetableSlotModal(day, slotId) {
    const existing = slotId ? (state.timetable[day] || []).find((s) => s.id === slotId) : null;
    const isBatchModeInit = Boolean(existing && existing.byBatch);

    const slot = existing
      ? JSON.parse(JSON.stringify(existing))
      : {
          id: makeId('slot'),
          startTime: '09:30',
          endTime: '10:30',
          type: 'theory',
          durationHours: 1,
          subject: 'CNND',
          room: 'B-63',
        };

    const byBatch = slot.byBatch || {
      B1: { subject: 'OS', room: 'A-62' },
      B2: { subject: 'CNND', room: 'C-61A' },
      B3: { subject: 'FTS', room: 'B-44' },
      B4: { subject: 'FTS', room: 'C-41' },
    };

    openModal(
      existing ? `Edit ${Data.DAY_NAMES[day]} Slot` : `Add ${Data.DAY_NAMES[day]} Slot`,
      `
        <div class="date-pair">
          <div class="field">
            <label for="slot-start">Start Time</label>
            <input id="slot-start" type="time" value="${escapeHtml(slot.startTime)}" />
          </div>
          <div class="field">
            <label for="slot-end">End Time</label>
            <input id="slot-end" type="time" value="${escapeHtml(slot.endTime)}" />
          </div>
        </div>
        <div class="date-pair">
          <div class="field">
            <label for="slot-type">Type</label>
            <select id="slot-type">
              <option value="theory" ${slot.type === 'theory' ? 'selected' : ''}>Theory</option>
              <option value="lab" ${slot.type === 'lab' ? 'selected' : ''}>Lab</option>
              <option value="tutorial" ${slot.type === 'tutorial' ? 'selected' : ''}>Tutorial</option>
            </select>
          </div>
          <div class="field">
            <label for="slot-duration">Duration (hrs)</label>
            <select id="slot-duration">
              <option value="1" ${Number(slot.durationHours) === 1 ? 'selected' : ''}>1 hour</option>
              <option value="2" ${Number(slot.durationHours) >= 2 ? 'selected' : ''}>2 hours</option>
            </select>
          </div>
        </div>
        <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600;padding:4px 0;cursor:pointer;">
          <input id="slot-by-batch-toggle" type="checkbox" ${isBatchModeInit ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--green);" />
          <span>Different subject/room per batch (B1–B4)</span>
        </label>

        <div id="slot-single-fields" class="${isBatchModeInit ? 'hidden' : ''}" style="display:flex;flex-direction:column;gap:10px;">
          <div class="field">
            <label for="slot-subject">Subject</label>
            <select id="slot-subject">${buildSubjectOptionsHtml(slot.subject || 'CNND', true)}</select>
          </div>
          <div class="field">
            <label for="slot-room">Room (optional)</label>
            <input id="slot-room" type="text" value="${escapeHtml(slot.room || '')}" placeholder="B-63" maxlength="20" />
          </div>
        </div>

        <div id="slot-batch-fields" class="batch-editor-grid ${isBatchModeInit ? '' : 'hidden'}">
          ${Data.BATCHES.map((b) => `
            <div class="batch-editor-row">
              <span class="batch-label">${b}</span>
              <select class="batch-subj" data-batch="${b}" style="min-height:38px;background:var(--card);border:1px solid var(--border-strong);border-radius:9px;padding:0 8px;">
                ${buildSubjectOptionsHtml(byBatch[b]?.subject || 'OS', false)}
              </select>
              <input class="batch-room" data-batch="${b}" type="text" value="${escapeHtml(byBatch[b]?.room || '')}" placeholder="Room" maxlength="16" style="min-height:38px;background:var(--card);border:1px solid var(--border-strong);border-radius:9px;padding:0 8px;" />
            </div>
          `).join('')}
        </div>

        <div class="sheet-actions">
          <button type="button" class="btn btn-secondary" data-action="back">Back</button>
          <button type="button" class="btn btn-primary" data-action="save">Save Slot</button>
        </div>
      `,
      (body) => {
        const toggle = body.querySelector('#slot-by-batch-toggle');
        const singleBox = body.querySelector('#slot-single-fields');
        const batchBox = body.querySelector('#slot-batch-fields');

        toggle.addEventListener('change', () => {
          singleBox.classList.toggle('hidden', toggle.checked);
          batchBox.classList.toggle('hidden', !toggle.checked);
        });

        body.querySelector('#slot-type').addEventListener('change', (e) => {
          body.querySelector('#slot-duration').value = e.target.value === 'lab' ? '2' : '1';
        });

        body.querySelector('[data-action="back"]').addEventListener('click', openTimetableEditor);
        body.querySelector('[data-action="save"]').addEventListener('click', () => {
          const startTime = body.querySelector('#slot-start').value;
          const endTime = body.querySelector('#slot-end').value;
          if (!startTime || !endTime || endTime <= startTime) {
            showToast('End time must be after start time', 'red');
            return;
          }

          const newSlot = {
            id: slot.id,
            startTime,
            endTime,
            type: body.querySelector('#slot-type').value,
            durationHours: Number(body.querySelector('#slot-duration').value) || 1,
          };

          if (toggle.checked) {
            newSlot.byBatch = {};
            Data.BATCHES.forEach((b) => {
              newSlot.byBatch[b] = {
                subject: body.querySelector(`.batch-subj[data-batch="${b}"]`).value,
                room: body.querySelector(`.batch-room[data-batch="${b}"]`).value.trim(),
              };
            });
          } else {
            newSlot.subject = body.querySelector('#slot-subject').value;
            newSlot.room = body.querySelector('#slot-room').value.trim();
          }

          if (!Array.isArray(state.timetable[day])) state.timetable[day] = [];
          const idx = state.timetable[day].findIndex((s) => s.id === slot.id);
          if (idx >= 0) state.timetable[day][idx] = newSlot;
          else state.timetable[day].push(newSlot);

          state.timetable[day].sort((a, b) => Calc.compareTimes(a.startTime, b.startTime));
          saveState();
          showToast('Timetable slot saved', 'green');
          openTimetableEditor();
        });
      }
    );
  }

  // ==================== BACKUP EXPORT / IMPORT ====================
  function exportBackupJson() {
    const payload = {
      app: 'rgit-se-b-attendance',
      appVersion: Data.APP_VERSION,
      exportedAt: new Date().toISOString(),
      data: state,
    };
    const json = JSON.stringify(payload, null, 2);
    const filename = `rgit-attendance-backup-${Calc.toDateKey(new Date())}.json`;

    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Backup exported as JSON', 'green');
    } catch (err) {
      showToast('Could not export backup', 'red');
    }
  }

  function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
        if (!candidate || typeof candidate !== 'object' || !candidate.settings || !candidate.days) {
          throw new Error('Invalid backup structure');
        }
        const normalized = normalizeState(candidate);
        normalized.setupComplete = true;

        const dayCount = Object.keys(normalized.days).length;
        const markedCount = Object.values(normalized.days).reduce((acc, day) => {
          if (!day || day.isHoliday || !Array.isArray(day.classes)) return acc;
          return acc + day.classes.filter((c) => Boolean(c.status)).length;
        }, 0);

        confirmDialog({
          title: 'Restore This Backup?',
          message: `Found Batch ${normalized.settings.batch}, Elective ${normalized.settings.elective}, ${dayCount} saved days (${markedCount} marked classes). Current device data will be replaced.`,
          confirmText: 'Restore Backup',
          confirmClass: 'btn-primary',
          onConfirm: () => {
            state = normalized;
            saveState();
            showToast('Backup restored successfully', 'green');
            showAppShell();
          },
        });
      } catch (err) {
        showToast('Invalid JSON backup file', 'red');
      }
    };
    reader.onerror = () => showToast('Failed to read file', 'red');
    reader.readAsText(file);
  }

  // ==================== ONBOARDING ====================
  function showOnboarding() {
    document.getElementById('app-shell').classList.add('hidden');
    const ob = document.getElementById('onboarding-screen');
    ob.classList.remove('hidden');

    let selectedBatch = state.settings.batch || 'B1';
    let selectedElective = state.settings.elective || 'FFB';
    const targetInput = document.getElementById('ob-target');
    const targetReadout = document.getElementById('ob-target-readout');
    const errEl = document.getElementById('ob-error');

    targetInput.value = String(state.settings.targetPercent || 75);
    targetReadout.textContent = `${targetInput.value}%`;

    const batchBtns = ob.querySelectorAll('#ob-batch-group .seg-btn');
    batchBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.batch === selectedBatch);
      btn.onclick = () => {
        selectedBatch = btn.dataset.batch;
        batchBtns.forEach((b) => b.classList.toggle('active', b === btn));
      };
    });

    const electiveBtns = ob.querySelectorAll('#ob-elective-group .elective-option');
    electiveBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.elective === selectedElective);
      btn.onclick = () => {
        selectedElective = btn.dataset.elective;
        electiveBtns.forEach((b) => b.classList.toggle('active', b === btn));
      };
    });

    const presetBtns = ob.querySelectorAll('[data-target]');
    function syncPresetHighlight(val) {
      presetBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.target) === Number(val)));
    }
    syncPresetHighlight(targetInput.value);

    targetInput.oninput = () => {
      targetReadout.textContent = `${targetInput.value}%`;
      syncPresetHighlight(targetInput.value);
    };

    presetBtns.forEach((btn) => {
      btn.onclick = () => {
        targetInput.value = btn.dataset.target;
        targetReadout.textContent = `${btn.dataset.target}%`;
        syncPresetHighlight(btn.dataset.target);
      };
    });

    document.getElementById('onboarding-form').onsubmit = (e) => {
      e.preventDefault();
      const start = document.getElementById('ob-start').value;
      const end = document.getElementById('ob-end').value;

      if (!isValidDateKey(start) || !isValidDateKey(end)) {
        errEl.textContent = 'Please select valid semester start and end dates.';
        errEl.classList.remove('hidden');
        return;
      }
      if (start > end) {
        errEl.textContent = 'Semester start date must be before the end date.';
        errEl.classList.remove('hidden');
        return;
      }

      errEl.classList.add('hidden');
      state.settings.batch = selectedBatch;
      state.settings.elective = selectedElective;
      state.settings.semesterStart = start;
      state.settings.semesterEnd = end;
      state.settings.targetPercent = Number(targetInput.value) || 75;
      state.setupComplete = true;
      saveState();

      showAppShell();
      showToast(`Welcome! Set up for Batch ${selectedBatch}`, 'green');
    };
  }

  function showAppShell() {
    document.getElementById('onboarding-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    renderCurrentAndHeader();
  }

  // ==================== NAVIGATION & RENDERING ====================
  function switchTab(tab) {
    ui.activeTab = tab;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-view').forEach((view) => {
      view.classList.toggle('active', view.id === `view-${tab}`);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderCurrentAndHeader();
  }

  function renderCurrentAndHeader() {
    const stats = getCurrentStats();
    renderHeader(stats);

    if (ui.activeTab === 'today') renderToday(stats);
    else if (ui.activeTab === 'calendar') renderCalendar(stats);
    else if (ui.activeTab === 'dashboard') renderDashboard(stats);
    else if (ui.activeTab === 'settings') renderSettings(stats);
  }

  // ==================== INIT & SERVICE WORKER ====================
  function init() {
    // Tab bar navigation
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Modal close events
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !document.getElementById('modal-backdrop').classList.contains('hidden')) {
        closeModal();
      }
    });

    // Backup file input
    document.getElementById('import-file-input').addEventListener('change', handleImportFile);

    // Online/offline live status update
    window.addEventListener('online', () => {
      if (ui.activeTab === 'settings' && state.setupComplete) renderCurrentAndHeader();
    });
    window.addEventListener('offline', () => {
      if (ui.activeTab === 'settings' && state.setupComplete) renderCurrentAndHeader();
    });

    // Register Service Worker for offline support
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
          console.warn('Service worker registration failed:', err);
        });
      });
    }

    if (state.setupComplete) {
      showAppShell();
    } else {
      showOnboarding();
    }
  }

  init();
})();
