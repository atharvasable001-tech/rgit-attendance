(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AttendanceData = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const APP_VERSION = '1.0.0';
  const STORAGE_KEY = 'rgit_se_b_attendance_v1';

  const INSTITUTION = {
    name: 'Rajiv Gandhi Institute of Technology',
    university: 'Mumbai University',
    program: 'BE Information Technology',
    semester: 'Semester 4 (SE-B)',
    academicYear: '2026–27 · Even Semester',
  };

  const BATCHES = ['B1', 'B2', 'B3', 'B4'];

  const ELECTIVES = ['FFB', 'IBasicS', 'IBusS', 'MS'];

  const SUBJECTS = {
    'AMT-II': { code: 'AMT-II', name: 'Applied Mathematics and Thinking II', short: 'AMT-II', isElective: false },
    OS: { code: 'OS', name: 'Operating System', short: 'OS', isElective: false },
    CNND: { code: 'CNND', name: 'Computer Network and Network Design', short: 'CNND', isElective: false },
    FTS: { code: 'FTS', name: 'Foundation of Telecommunication System', short: 'FTS', isElective: false },
    MPPP: { code: 'MPPP', name: 'Mini Project: Programming and Paradigms', short: 'MPPP', isElective: false },
    BMD: { code: 'BMD', name: 'Business Model Design', short: 'BMD', isElective: false },
    DT: { code: 'DT', name: 'Design Thinking', short: 'DT', isElective: false },
    FFB: { code: 'FFB', name: 'Finance for Beginners', short: 'FFB', isElective: true },
    IBasicS: { code: 'IBasicS', name: 'Introduction to Basic Statistics-II', short: 'IBasicS', isElective: true },
    IBusS: { code: 'IBusS', name: 'Introduction to Business Statistics-II', short: 'IBusS', isElective: true },
    MS: { code: 'MS', name: 'Management Skills', short: 'MS', isElective: true },
  };

  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /**
   * Default SE-B timetable template (keys 1..5 for Mon..Fri; 0=Sun, 6=Sat).
   * Lectures are in room B-63 unless stated otherwise.
   * Break is 12:30–13:15.
   *
   * Slot shape:
   * - id: stable template ID
   * - startTime / endTime: 24-hour 'HH:MM'
   * - type: 'theory' | 'lab' | 'tutorial'
   * - durationHours: 1 or 2
   * - subject: subject code or 'ELECTIVE'
   * - room: string (may be '' for unstated lab room)
   * - byBatch: optional map { B1: { subject, room }, B2: ..., B3: ..., B4: ... }
   */
  function createDefaultTimetable() {
    return {
      1: [
        { id: 'mon-1', startTime: '09:30', endTime: '10:30', subject: 'CNND', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'mon-2', startTime: '10:30', endTime: '11:30', subject: 'DT', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'mon-3', startTime: '11:30', endTime: '12:30', subject: 'MPPP', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'mon-4', startTime: '13:15', endTime: '14:15', subject: 'ELECTIVE', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'mon-5', startTime: '14:15', endTime: '15:15', subject: 'FTS', type: 'theory', durationHours: 1, room: 'B-63' },
      ],
      2: [
        {
          id: 'tue-1',
          startTime: '08:30',
          endTime: '10:30',
          type: 'lab',
          durationHours: 2,
          byBatch: {
            B1: { subject: 'OS', room: 'A-62' },
            B2: { subject: 'CNND', room: 'C-61A' },
            B3: { subject: 'FTS', room: 'B-44' },
            B4: { subject: 'FTS', room: 'C-41' },
          },
        },
        { id: 'tue-2', startTime: '10:30', endTime: '11:30', subject: 'OS', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'tue-3', startTime: '11:30', endTime: '12:30', subject: 'AMT-II', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'tue-4', startTime: '13:15', endTime: '14:15', subject: 'AMT-II', type: 'tutorial', durationHours: 1, room: 'B-63' },
        { id: 'tue-5', startTime: '14:15', endTime: '16:15', subject: 'MPPP', type: 'lab', durationHours: 2, room: '' },
      ],
      3: [
        { id: 'wed-1', startTime: '08:30', endTime: '09:30', subject: 'BMD', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'wed-2', startTime: '09:30', endTime: '10:30', subject: 'DT', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'wed-3', startTime: '10:30', endTime: '11:30', subject: 'AMT-II', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'wed-4', startTime: '11:30', endTime: '12:30', subject: 'FTS', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'wed-5', startTime: '13:15', endTime: '14:15', subject: 'OS', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'wed-6', startTime: '14:15', endTime: '16:15', subject: 'BMD', type: 'lab', durationHours: 2, room: '' },
      ],
      4: [
        {
          id: 'thu-1',
          startTime: '08:30',
          endTime: '10:30',
          type: 'lab',
          durationHours: 2,
          byBatch: {
            B1: { subject: 'FTS', room: 'B-44' },
            B2: { subject: 'OS', room: 'A-62' },
            B3: { subject: 'OS', room: 'A-61A' },
            B4: { subject: 'CNND', room: 'C-61A' },
          },
        },
        { id: 'thu-2', startTime: '10:30', endTime: '11:30', subject: 'FTS', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'thu-3', startTime: '11:30', endTime: '12:30', subject: 'CNND', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'thu-4', startTime: '13:15', endTime: '14:15', subject: 'MPPP', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'thu-5', startTime: '14:15', endTime: '16:15', subject: 'DT', type: 'lab', durationHours: 2, room: '' },
      ],
      5: [
        { id: 'fri-1', startTime: '08:30', endTime: '09:30', subject: 'AMT-II', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'fri-2', startTime: '09:30', endTime: '10:30', subject: 'BMD', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'fri-3', startTime: '10:30', endTime: '11:30', subject: 'CNND', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'fri-4', startTime: '11:30', endTime: '12:30', subject: 'OS', type: 'theory', durationHours: 1, room: 'B-63' },
        { id: 'fri-5', startTime: '13:15', endTime: '14:15', subject: 'ELECTIVE', type: 'theory', durationHours: 1, room: 'B-63' },
        {
          id: 'fri-6',
          startTime: '14:15',
          endTime: '16:15',
          type: 'lab',
          durationHours: 2,
          byBatch: {
            B1: { subject: 'CNND', room: 'C-61A' },
            B2: { subject: 'FTS', room: 'B-44' },
            B3: { subject: 'CNND', room: 'C-61B' },
            B4: { subject: 'OS', room: 'A-62' },
          },
        },
      ],
      6: [],
      0: [],
    };
  }

  function createDefaultState() {
    return {
      schemaVersion: 1,
      setupComplete: false,
      settings: {
        batch: 'B1',
        elective: 'FFB',
        semesterStart: '2027-01-04',
        semesterEnd: '2027-05-07',
        targetPercent: 75,
        labWeight: 2, // 2-hour lab counts as 2 lectures by default (toggleable to 1)
      },
      timetable: createDefaultTimetable(),
      days: {},
    };
  }

  function getSubjectName(code) {
    if (code === 'ELECTIVE') return 'Elective';
    return (SUBJECTS[code] && SUBJECTS[code].name) || code;
  }

  function getCoreSubjectCodes() {
    return Object.keys(SUBJECTS).filter((code) => !SUBJECTS[code].isElective);
  }

  function getAllSubjectCodes() {
    return Object.keys(SUBJECTS);
  }

  return {
    APP_VERSION,
    STORAGE_KEY,
    INSTITUTION,
    BATCHES,
    ELECTIVES,
    SUBJECTS,
    DAY_NAMES,
    DAY_SHORT,
    MONTH_NAMES,
    MONTH_SHORT,
    createDefaultTimetable,
    createDefaultState,
    getSubjectName,
    getCoreSubjectCodes,
    getAllSubjectCodes,
  };
});
