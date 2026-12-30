(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AttendanceCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Compute lecture unit weight for a class occurrence.
   * A 2-hour lab counts as settings.labWeight (default 2, toggleable to 1).
   * Everything else counts as 1.
   */
  function getClassWeight(cls, labWeight) {
    const w = labWeight === 1 ? 1 : 2;
    if (cls && cls.type === 'lab' && Number(cls.durationHours) >= 2) {
      return w;
    }
    return 1;
  }

  /**
   * Resolve a timetable template slot into a concrete class snapshot object
   * for a specific batch and elective.
   */
  function resolveSlot(slot, batch, elective) {
    let subject = slot.subject;
    let room = slot.room || '';

    if (slot.byBatch && slot.byBatch[batch]) {
      subject = slot.byBatch[batch].subject;
      room = slot.byBatch[batch].room || '';
    } else if (subject === 'ELECTIVE') {
      subject = elective;
    }

    return {
      id: slot.id,
      sourceSlotId: slot.id,
      subject,
      type: slot.type || 'theory',
      startTime: slot.startTime,
      endTime: slot.endTime,
      durationHours: Number(slot.durationHours) || (slot.type === 'lab' ? 2 : 1),
      room,
      status: null,
      isExtra: false,
      substitutedFrom: null,
    };
  }

  /**
   * Build an array of resolved class occurrences for a day-of-week (0..6)
   * from a timetable template. Always sorted chronologically by startTime.
   */
  function buildDayClassesFromTimetable(timetable, dayOfWeek, batch, elective) {
    const slots = (timetable && timetable[dayOfWeek]) || [];
    return slots
      .map((slot) => resolveSlot(slot, batch, elective))
      .sort((a, b) => compareTimes(a.startTime, b.startTime));
  }

  function compareTimes(a, b) {
    return (a || '').localeCompare(b || '');
  }

  /**
   * Pure rational/integer math for attendance metrics.
   *
   * Rules:
   * - Percentage = attended / (attended + missed) * 100
   * - Cancelled, holiday, and unmarked classes are NOT counted.
   * - Uses integer scaling (base 10000) to avoid floating-point rounding bugs
   *   like floor(0.9999999999999999) === 0 or 74.99999999999999 < 75.
   *
   * Returns:
   * {
   *   attended,        // weighted lecture units attended
   *   missed,          // weighted lecture units missed
   *   cancelled,       // weighted lecture units cancelled (not in total)
   *   unmarked,        // weighted lecture units unmarked (not in total)
   *   total,           // attended + missed
   *   percent,         // null if total === 0, else 0..100 float
   *   meetsTarget,     // null if total === 0, else boolean
   *   canMiss,         // integer >= 0 when meetsTarget is true (Infinity if target <= 0)
   *   mustAttend,      // integer >= 1 when meetsTarget is false (Infinity if impossible at 100%)
   *   message,         // human-friendly status message
   *   state,           // 'empty' | 'safe' | 'tight' | 'danger' | 'impossible'
   * }
   */
  function computeMetrics(attended, missed, targetPercent, cancelled, unmarked) {
    const a = Number(attended) || 0;
    const m = Number(missed) || 0;
    const c = Number(cancelled) || 0;
    const u = Number(unmarked) || 0;
    const total = a + m;

    const clampedTarget = Math.min(100, Math.max(0, Number(targetPercent)));
    const scale = 100; // supports up to 2 decimal places accurately
    const base = 100 * scale; // 10000
    const t = Math.round(clampedTarget * scale);

    if (total === 0) {
      return {
        attended: a,
        missed: m,
        cancelled: c,
        unmarked: u,
        total: 0,
        percent: null,
        meetsTarget: null,
        canMiss: null,
        mustAttend: null,
        message: 'No classes yet',
        state: 'empty',
      };
    }

    const percent = (a / total) * 100;
    const meetsTarget = a * base >= t * total;

    if (meetsTarget) {
      if (t === 0) {
        return {
          attended: a,
          missed: m,
          cancelled: c,
          unmarked: u,
          total,
          percent,
          meetsTarget: true,
          canMiss: Infinity,
          mustAttend: 0,
          message: 'No minimum target',
          state: 'safe',
        };
      }
      // X = floor((base * a - t * total) / t)
      const canMiss = Math.max(0, Math.floor((base * a - t * total) / t));
      return {
        attended: a,
        missed: m,
        cancelled: c,
        unmarked: u,
        total,
        percent,
        meetsTarget: true,
        canMiss,
        mustAttend: 0,
        message: canMiss === 0 ? 'You can miss 0 more' : `You can miss ${canMiss} more`,
        state: canMiss === 0 ? 'tight' : 'safe',
      };
    }

    // Below target: need Y >= 1 such that (a + Y) / (total + Y) >= t / base
    // => Y * (base - t) >= t * total - base * a
    // => Y = ceil((t * total - base * a) / (base - t))
    if (t >= base) {
      return {
        attended: a,
        missed: m,
        cancelled: c,
        unmarked: u,
        total,
        percent,
        meetsTarget: false,
        canMiss: 0,
        mustAttend: Infinity,
        message: 'Cannot reach 100%',
        state: 'impossible',
      };
    }

    const num = t * total - base * a;
    const den = base - t;
    const mustAttend = Math.floor((num + den - 1) / den);

    return {
      attended: a,
      missed: m,
      cancelled: c,
      unmarked: u,
      total,
      percent,
      meetsTarget: false,
      canMiss: 0,
      mustAttend,
      message: `Attend the next ${mustAttend} in a row`,
      state: 'danger',
    };
  }

  function createEmptyBucket() {
    return { attended: 0, missed: 0, cancelled: 0, unmarked: 0 };
  }

  function addToBucket(bucket, status, weight) {
    if (status === 'attended') bucket.attended += weight;
    else if (status === 'missed') bucket.missed += weight;
    else if (status === 'cancelled') bucket.cancelled += weight;
    else bucket.unmarked += weight;
  }

  function finalizeBucket(bucket, targetPercent) {
    return computeMetrics(bucket.attended, bucket.missed, targetPercent, bucket.cancelled, bucket.unmarked);
  }

  /**
   * Aggregate attendance stats across all recorded days in state.days.
   *
   * Rules enforced:
   * - Holidays are completely skipped (not counted).
   * - Cancelled & unmarked classes are excluded from percentage denominator.
   * - Reads exclusively from snapshotted records in state.days (never from current timetable),
   *   so timetable edits never alter past records.
   */
  function computeStats(daysMap, settings, activeSubjects) {
    const targetPercent = settings.targetPercent;
    const labWeight = settings.labWeight === 1 ? 1 : 2;

    const overallBucket = createEmptyBucket();
    const overallByType = {
      theory: createEmptyBucket(),
      lab: createEmptyBucket(),
      tutorial: createEmptyBucket(),
    };

    const subjectBuckets = {};
    function ensureSubject(code) {
      if (!subjectBuckets[code]) {
        subjectBuckets[code] = {
          combined: createEmptyBucket(),
          byType: {
            theory: createEmptyBucket(),
            lab: createEmptyBucket(),
            tutorial: createEmptyBucket(),
          },
          sessions: [],
        };
      }
      return subjectBuckets[code];
    }

    if (Array.isArray(activeSubjects)) {
      activeSubjects.forEach((code) => ensureSubject(code));
    }

    let holidayCount = 0;
    const dateKeys = Object.keys(daysMap || {}).sort();

    for (const dateStr of dateKeys) {
      const day = daysMap[dateStr];
      if (!day) continue;
      if (day.isHoliday) {
        holidayCount += 1;
        continue;
      }

      const classes = Array.isArray(day.classes) ? day.classes : [];
      for (const cls of classes) {
        if (!cls || !cls.subject) continue;
        const type = cls.type === 'lab' || cls.type === 'tutorial' ? cls.type : 'theory';
        const weight = getClassWeight(cls, labWeight);
        const status = cls.status || null;

        addToBucket(overallBucket, status, weight);
        addToBucket(overallByType[type], status, weight);

        const subj = ensureSubject(cls.subject);
        addToBucket(subj.combined, status, weight);
        addToBucket(subj.byType[type], status, weight);

        if (status) {
          subj.sessions.push({
            date: dateStr,
            startTime: cls.startTime,
            endTime: cls.endTime,
            type,
            room: cls.room || '',
            status,
            weight,
            isExtra: Boolean(cls.isExtra),
            substitutedFrom: cls.substitutedFrom || null,
          });
        }
      }
    }

    const subjects = {};
    for (const code of Object.keys(subjectBuckets)) {
      const raw = subjectBuckets[code];
      subjects[code] = {
        code,
        combined: finalizeBucket(raw.combined, targetPercent),
        theory: finalizeBucket(raw.byType.theory, targetPercent),
        lab: finalizeBucket(raw.byType.lab, targetPercent),
        tutorial: finalizeBucket(raw.byType.tutorial, targetPercent),
        sessions: raw.sessions.slice().reverse(), // newest first
      };
    }

    return {
      overall: finalizeBucket(overallBucket, targetPercent),
      byType: {
        theory: finalizeBucket(overallByType.theory, targetPercent),
        lab: finalizeBucket(overallByType.lab, targetPercent),
        tutorial: finalizeBucket(overallByType.tutorial, targetPercent),
      },
      subjects,
      holidayCount,
      recordedDaysCount: dateKeys.filter((d) => daysMap[d] && !daysMap[d].isHoliday).length,
    };
  }

  /**
   * Format a percentage cleanly: integer if exact (e.g. 75%, 100%),
   * otherwise 1 decimal place (e.g. 71.4%). Returns '—' when null.
   */
  function formatPercent(percent) {
    if (percent === null || percent === undefined || Number.isNaN(percent)) {
      return '—';
    }
    const rounded1 = Math.round(percent * 10) / 10;
    if (Math.abs(rounded1 - Math.round(rounded1)) < 0.001) {
      return `${Math.round(rounded1)}%`;
    }
    return `${rounded1.toFixed(1)}%`;
  }

  /**
   * Format YYYY-MM-DD in LOCAL time (never UTC toISOString shift!).
   */
  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * Parse YYYY-MM-DD safely into a local Date at noon (avoids DST shifts).
   */
  function parseDateKey(dateStr) {
    const parts = String(dateStr).split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  /**
   * Add/subtract days on a YYYY-MM-DD key safely.
   */
  function addDays(dateStr, delta) {
    const dt = parseDateKey(dateStr);
    dt.setDate(dt.getDate() + delta);
    return toDateKey(dt);
  }

  /**
   * Determine summary dot state for a calendar date.
   * Returns: 'holiday' | 'all-attended' | 'has-missed' | 'mixed-partial' | 'cancelled' | 'unmarked' | 'none'
   */
  function getDaySummary(dateStr, state) {
    const recorded = state.days && state.days[dateStr];
    if (recorded && recorded.isHoliday) {
      return { kind: 'holiday', attended: 0, missed: 0, cancelled: 0, unmarked: 0, total: 0 };
    }

    const dt = parseDateKey(dateStr);
    let classes;
    if (recorded) {
      classes = Array.isArray(recorded.classes) ? recorded.classes : [];
    } else {
      const inRange =
        dateStr >= state.settings.semesterStart && dateStr <= state.settings.semesterEnd;
      if (!inRange) {
        return { kind: 'none', attended: 0, missed: 0, cancelled: 0, unmarked: 0, total: 0 };
      }
      classes = buildDayClassesFromTimetable(
        state.timetable,
        dt.getDay(),
        state.settings.batch,
        state.settings.elective
      );
    }

    if (classes.length === 0) {
      return { kind: 'none', attended: 0, missed: 0, cancelled: 0, unmarked: 0, total: 0 };
    }

    let attended = 0;
    let missed = 0;
    let cancelled = 0;
    let unmarked = 0;

    for (const cls of classes) {
      if (cls.status === 'attended') attended += 1;
      else if (cls.status === 'missed') missed += 1;
      else if (cls.status === 'cancelled') cancelled += 1;
      else unmarked += 1;
    }

    let kind = 'unmarked';
    if (attended > 0 && missed === 0 && unmarked === 0) {
      kind = 'all-attended';
    } else if (missed > 0 && attended === 0) {
      kind = 'has-missed';
    } else if (missed > 0 && attended > 0) {
      kind = 'mixed-partial';
    } else if (attended > 0 && unmarked > 0) {
      kind = 'mixed-partial';
    } else if (cancelled > 0 && attended === 0 && missed === 0 && unmarked === 0) {
      kind = 'cancelled';
    } else if (cancelled > 0 && unmarked > 0) {
      kind = 'unmarked';
    }

    return { kind, attended, missed, cancelled, unmarked, total: classes.length };
  }

  /**
   * Compare a snapshotted day's scheduled classes with current timetable template.
   * Returns true if snapshot differs (ignoring status, extra classes, and substitutions).
   */
  function isDaySnapshotDiverged(dateStr, recordedDay, timetable, batch, elective) {
    if (!recordedDay || recordedDay.isHoliday) return false;
    const dt = parseDateKey(dateStr);
    const fresh = buildDayClassesFromTimetable(timetable, dt.getDay(), batch, elective);
    const existingBase = (recordedDay.classes || []).filter((c) => !c.isExtra && !c.substitutedFrom);
    if (existingBase.length !== fresh.length) return true;
    const sig = (c) => `${c.startTime}|${c.endTime}|${c.subject}|${c.type}|${c.durationHours}|${c.room || ''}`;
    const a = existingBase.map(sig).sort();
    const b = fresh.map(sig).sort();
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) return true;
    }
    return false;
  }

  return {
    getClassWeight,
    resolveSlot,
    buildDayClassesFromTimetable,
    compareTimes,
    computeMetrics,
    computeStats,
    formatPercent,
    toDateKey,
    parseDateKey,
    addDays,
    getDaySummary,
    isDaySnapshotDiverged,
  };
});
