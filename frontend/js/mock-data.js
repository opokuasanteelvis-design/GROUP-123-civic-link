/**
 * Sample in-browser data store (no database connection yet).
 * Persists demo state in localStorage so all 7 pages work together seamlessly.
 */
(function (window) {
  const STORAGE_KEY = 'civiclink_sample_state_v1';

  const DEFAULT_DATA = {
    currentUser: {
      name: 'Ama Mensah',
      email: 'ama.mensah@civiclink.edu',
      role: 'reporter',
    },
    assignees: [
      'Campus Facilities Unit',
      'Electrical Maintenance Team',
      'Sanitation & Grounds',
      'Community Works Liaison',
    ],
    reports: [
      {
        id: 1,
        referenceCode: 'CL-2026-0001',
        environment: 'Campus',
        category: 'Streetlight / Lighting',
        title: 'Faulty streetlight near Science Block walkway',
        description:
          'The streetlight beside the east walkway has been flickering and off for three nights, making the path dark for evening students.',
        location: 'Science Block East Walkway',
        status: 'Under Review',
        reporterName: 'Ama Mensah',
        reporterEmail: 'ama.mensah@civiclink.edu',
        assignedTo: 'Electrical Maintenance Team',
        createdAt: '2026-12-10 09:15',
        history: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            note: 'Report submitted by reporter.',
            changedBy: 'Ama Mensah',
            changedAt: '2026-12-10 09:15',
          },
          {
            oldStatus: 'Submitted',
            newStatus: 'Under Review',
            note: 'Queued for campus electrical inspection.',
            changedBy: 'Campus Admin',
            changedAt: '2026-12-10 14:20',
          },
        ],
      },
      {
        id: 2,
        referenceCode: 'CL-2026-0002',
        environment: 'Campus',
        category: 'Water / Leaking Pipe',
        title: 'Leaking water pipe outside Main Library',
        description:
          'Clean water is pooling along the pavement near the north bike rack outside the Main Library.',
        location: 'Main Library North Entrance',
        status: 'In Progress',
        reporterName: 'Ama Mensah',
        reporterEmail: 'ama.mensah@civiclink.edu',
        assignedTo: 'Campus Facilities Unit',
        createdAt: '2026-12-11 11:40',
        history: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            note: 'Report submitted by reporter.',
            changedBy: 'Ama Mensah',
            changedAt: '2026-12-11 11:40',
          },
          {
            oldStatus: 'Submitted',
            newStatus: 'Assigned',
            note: 'Assigned to Campus Facilities Unit.',
            changedBy: 'Campus Admin',
            changedAt: '2026-12-11 13:05',
          },
          {
            oldStatus: 'Assigned',
            newStatus: 'In Progress',
            note: 'Plumbing technician on site replacing valve.',
            changedBy: 'Campus Admin',
            changedAt: '2026-12-12 08:50',
          },
        ],
      },
      {
        id: 3,
        referenceCode: 'CL-2026-0003',
        environment: 'Community',
        category: 'Waste / Sanitation',
        title: 'Overflowing waste bin at Hostel Junction',
        description:
          'Public waste container at the bus stop junction is overflowing onto the sidewalk.',
        location: 'Hostel Junction Bus Stop',
        status: 'Resolved',
        reporterName: 'Ama Mensah',
        reporterEmail: 'ama.mensah@civiclink.edu',
        assignedTo: 'Sanitation & Grounds',
        createdAt: '2026-12-08 16:05',
        history: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            note: 'Report submitted by reporter.',
            changedBy: 'Ama Mensah',
            changedAt: '2026-12-08 16:05',
          },
          {
            oldStatus: 'Submitted',
            newStatus: 'Resolved',
            note: 'Container emptied and area cleared.',
            changedBy: 'Campus Admin',
            changedAt: '2026-12-09 07:30',
          },
        ],
      },
      {
        id: 4,
        referenceCode: 'CL-2026-0004',
        environment: 'Community',
        category: 'Road / Pothole',
        title: 'Deep pothole near University Main Gate',
        description:
          'A large pothole has formed in the inbound lane about 20 meters before the main security gate.',
        location: 'University Main Gate Road',
        status: 'Submitted',
        reporterName: 'Kofi Boateng',
        reporterEmail: 'kofi.boateng@civiclink.edu',
        assignedTo: '',
        createdAt: '2026-12-13 10:12',
        history: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            note: 'Report submitted by reporter.',
            changedBy: 'Kofi Boateng',
            changedAt: '2026-12-13 10:12',
          },
        ],
      },
    ],
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_DATA);
      return JSON.parse(raw);
    } catch {
      return structuredClone(DEFAULT_DATA);
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function formatNow() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function statusBadgeClass(status) {
    return `badge badge-${String(status || '').toLowerCase().replace(/\s+/g, '-')}`;
  }

  window.CivicLinkMock = {
    getState: loadState,
    saveState,
    resetState() {
      const fresh = structuredClone(DEFAULT_DATA);
      saveState(fresh);
      return fresh;
    },
    setCurrentUser(user) {
      const state = loadState();
      state.currentUser = user;
      saveState(state);
    },
    addReport({ environment, category, title, description, location, photoName }) {
      const state = loadState();
      const nextId = state.reports.reduce((max, r) => Math.max(max, r.id), 0) + 1;
      const code = `CL-2026-${String(nextId).padStart(4, '0')}`;
      const now = formatNow();
      const reporterName = state.currentUser?.name || 'Demo Reporter';
      const reporterEmail = state.currentUser?.email || 'ama.mensah@civiclink.edu';

      const newReport = {
        id: nextId,
        referenceCode: code,
        environment,
        category,
        title,
        description,
        location: location || 'Not specified',
        photoName: photoName || '',
        status: 'Submitted',
        reporterName,
        reporterEmail,
        assignedTo: '',
        createdAt: now,
        history: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            note: 'Report submitted by reporter.',
            changedBy: reporterName,
            changedAt: now,
          },
        ],
      };

      state.reports.unshift(newReport);
      saveState(state);
      return newReport;
    },
    updateReport(id, { status, assignedTo, note }) {
      const state = loadState();
      const report = state.reports.find((r) => r.id === Number(id));
      if (!report) return null;
      const oldStatus = report.status;
      report.status = status;
      report.assignedTo = assignedTo || '';
      report.history.push({
        oldStatus,
        newStatus: status,
        note: note || 'Status updated by administrator.',
        changedBy: state.currentUser?.name || 'Campus Admin',
        changedAt: formatNow(),
      });
      saveState(state);
      return report;
    },
    statusBadgeClass,
  };
})(window);
